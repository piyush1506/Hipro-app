const test=require('node:test');
const assert=require('node:assert/strict');
const db=require('../src/prisma');
const router=require('../src/routes/vendorPayments');
const admin={id:'admin',role:'ADMIN'};
const user={id:'testVendor',vendorId:'testVendor',role:'VENDOR'};
const api=async(path,body,person=user,id)=>{
  const route=router.stack.find(r=>r.route?.path===path).route;
  let code=200,reply;
  await route.stack.at(-1).handle({body,user:person,params:{id},vendorId:person.vendorId,app:{get:()=>null}},
    {status(n){code=n;return this},json(v){reply=v}});
  return {...reply,code};
};
const fixture=t=>{
  const original=db.$transaction;
  const payments=[],events=[],bills=[];
  const model=rows=>({findMany:async()=>rows,create:async({data})=>{
    const row={...data,id:'item'+rows.length,status:data.status || 'PENDING'};
    rows.push(row);return row;
  },findUnique:async({where})=>rows.find(x=>Object.entries(where).every(([k,v])=>v===x[k])),
  update:async({where,data})=>Object.assign(rows.find(r=>r.id===where.id),data)});
  const vendor={id:user.id,status:'active',documentsVerified:true,bankName:'Example',accountNumber:'1234567890',ifscCode:'TEST0123456'};
  const job={id:'m',assignedVendorId:user.id,status:'VENDOR_ASSIGNED',assignedPrice:600,quantity:4,numberOfWorkers:2,
    durationDays:2,requirementAnalysis:{engineerId:'eng',lead:{}}};
  const award={id:'award',status:'ACCEPTED',workStartedAt:new Date('2024-01-01'),vendorId:user.id,purchaserId:'buyer',type:'MATERIAL',materialRequirement:job,bills};
  const tx={vendor:model([vendor]),rFQ:model([award]),vendorPayout:model(payments),vendorPaymentEvent:model(events),
    materialRequirement:model([job]),laborRequirement:model([job]),vendorServiceCredit:model([]),vendorBill:model(bills),
    serviceRequest:model([]),vendorRequirementDispatch:model([]),directBooking:model([{id:'booking',technicianId:user.id,totalAmount:500,status:'COMPLETED',completionOtpVerifiedAt:new Date(),paymentStatus:'PAID'}])};
  db.$transaction=async cb=>cb(tx);
  t.after(()=>{db.$transaction=original});
  return {payments,events,bills,award,job,vendor};
};
test('withdrawal retries, bank verification, confirmation, terminal payment and available balance',async t=>{
  const {payments,events,vendor}=fixture(t);
  const body={amount:300,requestKey:'test-request-1234'};
  const payout=await api('/payout-request',body);
  assert.equal(payout.code,200);
  assert.equal((await api('/payout-request',body)).payoutId,payout.payoutId);
  assert.equal(payments.length,1);
  const decide=b=>api('/admin/:id',b,admin,payout.payoutId);
  assert.equal((await decide({status:'PAID',confirmed:true,referenceNo:'TEST001'})).code,409);
  assert.equal((await decide({status:'APPROVED'})).code,200);
  assert.equal((await decide({status:'PAID'})).code,400);
  vendor.bankName='other';
  assert.equal((await decide({status:'PAID',confirmed:true,referenceNo:'TEST001'})).code,409);
  vendor.bankName='Example';
  assert.equal((await decide({status:'PAID',confirmed:true,referenceNo:'TEST001'})).code,200);
  assert.equal((await decide({status:'REJECTED',note:'wrong'})).code,409);
  assert.equal((await api('/payout-request',{...body,requestKey:'test-request-2222'})).code,409);
  assert.deepEqual(events.map(e=>e.status),['PENDING','APPROVED','PAID']);
});
const buyer={staffId:'buyer',role:'PURCHASE_PERSON'};
const bill={awardId:'award',amount:500,quantity:4,reference:'TEMP1',evidence:'Sample challan'};
test('material delivery must match the award before the assigned purchaser can approve',async t=>{
  const {job}=fixture(t);
  assert.equal((await api('/bills',{...bill,quantity:3})).code,400);
  const invoice=await api('/bills',bill);
  assert.equal(invoice.code,200);
  assert.equal((await api('/bills',bill)).code,409);
  const approve=u=>api('/bills/:id',{expected:'PURCHASER_REVIEW',action:'APPROVE',note:'Checked'},u,invoice.id);
  assert.equal((await approve({...buyer,staffId:'other'})).code,403);
  assert.equal((await approve(buyer)).code,200);
  assert.equal(job.status,'DELIVERED');
  assert.equal((await approve(buyer)).code,409);
});
test('labor attendance needs its own engineer before purchaser approval',async t=>{
  const {award,job}=fixture(t);
  Object.assign(award,{materialRequirement:null,laborRequirement:job,type:'LABOR'});
  const invoice=await api('/bills',{...bill,attendance:[{date:'2024-01-03',count:2}]});
  assert.equal(invoice.code,200);
  const verify=u=>api('/bills/:id',{action:'VERIFY',expected:'ENGINEER_REVIEW',note:'Test'},u,invoice.id);
  assert.equal((await verify(buyer)).code,403);
  assert.equal((await verify({role:'CIVIL_ENGINEER',staffId:'eng'})).code,200);
  assert.equal((await api('/bills/:id',{expected:'PURCHASER_REVIEW',action:'APPROVE',note:'Checked'},buyer,invoice.id)).code,200);
  assert.equal(job.status,'COMPLETED');
});
