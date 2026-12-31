const test=require('node:test');
const assert=require('node:assert/strict');
const {summary,validTransition,paise,cleanPayout,attendance,ledgers,bankReady}=require('../src/services/vendorLedger');
const earned={status:'COMPLETED',amount:110.15};
test('money and bank format checks reject malformed or fractional paise',()=>{
  assert.equal(paise('120.05'),12005);
  for(const v of [0,-1,1.001,'1e4','invalid',true,Infinity])assert.throws(()=>paise(v));
  assert.ok(!bankReady({bankName:'Demo',ifscCode:'TEST0123456',accountNumber:'abc12345'}));
  assert.equal(cleanPayout({accountNumber:'123456789'}).accountNumber,undefined);
});
test('reservations reduce available balance once, rejection releases it, shortfalls are visible',()=>{
  for(const status of ['PAID','APPROVED','PENDING']){
    assert.equal(summary([earned],[{amount:100.1,status}]).availableBalance,10.05);
  }
  assert.equal(summary([earned],[{amount:100.1,status:'REJECTED'}]).availableBalance,110.15);
  assert.equal(summary([],[{amount:100,status:'PAID'}]).shortfall,100);
});
test('advance does not debit other earnings and is netted on invoice approval',()=>{
  const work={awardId:'x',amount:500,status:'IN_PROGRESS'},paid={awardId:'x',amount:200,status:'PAID'};
  assert.equal(summary([earned,work],[paid]).availableBalance,110.15);
  work.status='COMPLETED';
  assert.equal(summary([earned,work],[paid]).availableBalance,410.15);
});
test('no direct pending to paid, no editing final states',()=>{
  for(const from of ['PENDING','APPROVED','REJECTED','PAID'])for(const to of ['PENDING','APPROVED','REJECTED','PAID']){
    assert.equal(validTransition(from,to),['PENDING_APPROVED','PENDING_REJECTED','APPROVED_PAID','APPROVED_REJECTED'].includes(from+'_'+to));
  }
});
test('daily attendance excludes duplicates, future days and excessive headcounts',()=>{
  const row={date:'2024-06-01',count:2},check=rows=>attendance(rows,{numberOfWorkers:2,durationDays:3},new Date('2024-05-31'));
  assert.deepEqual(check([row]),[row]);
  for(const list of [[],[row,row],[{...row,count:3}],[{...row,date:'2999-01-01'}],[{...row,date:'2024-05-30'}]])assert.throws(()=>check(list));
});
test('ledger excludes parent BOQ, unverified service and holds unverified OTP',async()=>{
  const table=rows=>({findMany:async()=>rows});
  const job={vendorId:'v',status:'COMPLETED'},book={technicianId:'v',totalAmount:200,status:'COMPLETED',paymentStatus:'PAID'};
  const award={id:'a',vendorId:'v',status:'ACCEPTED',materialRequirement:{assignedVendorId:'v',assignedPrice:1000,requirementAnalysis:{lead:{originalRequestId:'r'}}},bills:[{status:'APPROVED',amountPaise:80000n}]};
  const db={vendor:table([{id:'v'}]),vendorPayout:table([]),rFQ:table([award]),
    directBooking:table([book,{...book,completionOtpVerifiedAt:new Date()}]),serviceRequest:table([{...job,id:'r',assignedQuotePrice:1000}]),
    vendorRequirementDispatch:table([{...job,id:'d',budgetAmount:300}]),vendorServiceCredit:table([])};
  const [g]=await ledgers(db,'v');
  assert.equal(g.summary.availableBalance,1000);
  assert.equal(g.jobs.length,4);
  assert.equal(g.jobs.find(j=>j.id==='dispatch-d').status,'ADMIN_REVIEW');
});
