const {fail} = require('./procurementTransaction');
const {isVendorApproved} = require('../middleware/auth');

const admin = user => ['ADMIN','SUPER_ADMIN'].includes(user?.role);
const masked = number => number ? '•••• ' + String(number).slice(-4) : '';
function paise(amount) {
  if (!['number','string'].includes(typeof amount) || !/^\d{1,11}(\.\d{1,2})?$/.test(String(amount)) || !(Number(amount)>0))
    fail(400,'Enter a positive amount with at most two decimal places.');
  return Math.round(Number(amount)*100);
}
const cents = amount => Math.round(Number(amount || 0)*100);
function bankReady(v) {
  return !!(v?.bankName?.trim() && /^\d{8,22}$/.test(v.accountNumber) && /^[A-Z]{4}0[A-Z0-9]{6}$/.test(v.ifscCode));
}
function event(db,user,kind,entityId,status,note) {
  return db.vendorPaymentEvent.create({data:{
    actorId:user.staffId || user.vendorId || user.id, actorRole:user.role, kind, entityId, status, note:note || null
  }});
}
const selectVendor={id:true,businessName:true,name:true,phone:true,status:true,documentsVerified:true,empanelmentStatus:true,
  bankName:true,accountNumber:true,ifscCode:true};
function publicVendor(v) {
  return {id:v.id,name:v.businessName || v.name,phone:v.phone,active:isVendorApproved(v),bankReady:bankReady(v),maskedAccount:masked(v.accountNumber)};
}
const source = {include:{requirementAnalysis:{select:{engineerId:true,lead:{select:{leadNumber:true,originalRequestId:true}}}}}};
const includeAward={materialRequirement:source,laborRequirement:source,bills:{orderBy:{createdAt:'desc'}}};
const lineOf = r => r.materialRequirement || r.laborRequirement;
function current(r) {
  const l = r && lineOf(r);
  return r?.status==='ACCEPTED' && l && l.assignedVendorId===r.vendorId && l.status!=='CANCELLED';
}
function summary(jobs,payouts) {
  const completed=jobs.filter(j=>j.status==='COMPLETED');
  const sum=arr=>arr.reduce((n,j)=>n+cents(j.amount),0);
  const paid=payouts.filter(p=>p.status==='PAID');
  const reserved=payouts.filter(p=>['PENDING','APPROVED'].includes(p.status));
  const earned=sum(completed);
  const open=new Set(jobs.filter(j=>j.status!=='COMPLETED').map(j=>j.awardId).filter(Boolean));
  const openAdvances=sum([...paid,...reserved].filter(p=>p.awardId && open.has(p.awardId)));
  const net=earned-sum(paid)-sum(reserved)+openAdvances;
  return {totalEarnings:earned/100,totalPaidOut:sum(paid)/100,pendingPayoutAmount:sum(reserved)/100,
    availableBalance:Math.max(net,0)/100,settledBalance:Math.max(net,0)/100,
    shortfall:Math.max(-net,0)/100,advanceOutstanding:openAdvances/100,
    pendingJobsAmount:sum(jobs.filter(j=>j.status!=='COMPLETED'))/100,
    completedJobsCount:completed.length,totalJobsCount:jobs.length};
}
function cleanPayout(p) {
  const {accountNumber,requestKey,...rest}=p;
  return {...rest,maskedAccount:masked(accountNumber)};
}

// Query each source once. A BOQ parent and its dispatch must never pay the same item twice.
async function ledgers(db,id) {
  const where=id?{vendorId:id}:{};
  const [vendors,payouts,awards,bookings,requests,dispatches,credits]=await Promise.all([
    db.vendor.findMany({where:id?{id}:{},select:selectVendor}),
    db.vendorPayout.findMany({where,orderBy:{requestedAt:'desc'}}),
    db.rFQ.findMany({where:{...where,status:'ACCEPTED'},include:includeAward}),
    db.directBooking.findMany({where:{technicianId:id || {not:null},status:{not:'CANCELLED'}},
      select:{id:true,technicianId:true,bookingNumber:true,totalAmount:true,serviceName:true,subServiceName:true,
        completionOtpVerifiedAt:true,status:true,paymentStatus:true,updated_at:true}}),
    db.serviceRequest.findMany({where:{vendorId:id || {not:null},status:{not:'CANCELLED'}},
      select:{id:true,vendorId:true,requestNumber:true,status:true,assignedQuotePrice:true,servicecode:true,updated_at:true}}),
    db.vendorRequirementDispatch.findMany({where:{...where,status:{in:['ASSIGNED','ACCEPTED','IN_PROGRESS','COMPLETED']}},
      select:{id:true,dispatchNumber:true,serviceRequestId:true,vendorId:true,budgetAmount:true,status:true,title:true,updatedAt:true}}),
    db.vendorServiceCredit.findMany({where})
  ]);
  const groups=new Map(vendors.map(v=>[v.id,{vendor:v,jobs:[],payouts:[]}]));
  for(const p of payouts) groups.get(p.vendorId)?.payouts.push(p);
  const add=(vendorId,j)=>groups.get(vendorId)?.jobs.push(j);
  const posted=new Set(credits.map(c=>c.jobId));
  for(const c of credits)add(c.vendorId,{id:c.jobId,type:'SERVICE',serviceName:c.name,requestNumber:c.reference,
    date:c.approvedAt,status:'COMPLETED',amount:Number(c.amountPaise)/100});
  const parents=new Set();
  for(const r of awards.filter(current)){
    const l=lineOf(r), sourceId=l.requirementAnalysis.lead.originalRequestId;
    if(sourceId) parents.add(r.vendorId+'/'+sourceId);
    const bill=r.bills[0];
    const price=l.assignedPrice ?? r.quotedPrice;
    const advances=groups.get(r.vendorId)?.payouts.filter(p=>p.awardId===r.id && p.status!=='REJECTED') || [];
    add(r.vendorId,{id:'rfq-'+r.id,awardId:r.id,type:r.type,requestNumber:r.rfqNumber,serviceName:l.materialName || l.laborType,
      quantity:l.quantity,unit:l.unit,numberOfWorkers:l.numberOfWorkers,durationDays:l.durationDays,
      started:r.workStartedAt,amount:bill?.status==='APPROVED'?Number(bill.amountPaise)/100:price,
      advance:advances.reduce((s,p)=>s+cents(p.amount),0)/100,
      status:bill?.status==='APPROVED'?'COMPLETED':bill?.status || (r.workStartedAt?'IN_PROGRESS':'ASSIGNED'),
      bill:bill?{id:bill.id,reference:bill.reference,status:bill.status,reviewNote:bill.reviewNote}:null,
      date:bill?.updatedAt || l.assignedAt || r.updatedAt});
  }
  for(const b of bookings){
    const complete=b.status==='COMPLETED' && b.completionOtpVerifiedAt && b.paymentStatus==='PAID';
    add(b.technicianId,{id:'booking-'+b.id,type:'SERVICE',requestNumber:b.bookingNumber,serviceName:b.subServiceName || b.serviceName,
      amount:b.totalAmount,status:complete?'COMPLETED':b.status==='COMPLETED'?'ON_HOLD':b.status,date:b.updated_at});
  }
  for(const r of requests){
    if(posted.has(r.id)||parents.has(r.vendorId+'/'+r.id))continue;
    add(r.vendorId,{id:r.id,type:'SERVICE',requestNumber:r.requestNumber,serviceName:r.servicecode,
      amount:r.assignedQuotePrice || 0,status:r.status==='COMPLETED'?'ADMIN_REVIEW':r.status,date:r.updated_at});
  }
  for(const d of dispatches){
    if(posted.has('dispatch-'+d.id))continue;
    if(d.serviceRequestId && (parents.has(d.vendorId+'/'+d.serviceRequestId) ||
      requests.some(r=>r.id===d.serviceRequestId && r.vendorId===d.vendorId))) continue;
    add(d.vendorId,{id:'dispatch-'+d.id,type:'DISPATCH',requestNumber:d.dispatchNumber,serviceName:d.title,
      amount:d.budgetAmount || 0,status:d.status==='COMPLETED'?'ADMIN_REVIEW':d.status,date:d.updatedAt});
  }
  return [...groups.values()].map(g=>({...g,summary:summary(g.jobs,g.payouts)}));
}
function validTransition(from,to) {
  return (from==='PENDING' && ['APPROVED','REJECTED'].includes(to)) ||
    (from==='APPROVED' && ['PAID','REJECTED'].includes(to));
}
function attendance(rows,line,started) {
  const day=d=>new Intl.DateTimeFormat('sv-SE',{timeZone:'Asia/Kolkata'}).format(d);
  if (!started || !Array.isArray(rows) || !rows.length || rows.length>(line.durationDays || 366))
    fail(400,'Enter attendance for each day worked.');
  const seen=new Set();
  return rows.map(row=>{
    const date=row?.date,count=Number(row?.count);
    if(typeof date!=='string'||!/^\d{4}-\d{2}-\d{2}$/.test(date)||!Number.isFinite(Date.parse(date)) ||
       new Date(date).toISOString().slice(0,10)!==date || date<day(started)||date>day(new Date())||seen.has(date)||
       !Number.isInteger(count)||count<1||count>line.numberOfWorkers)fail(400,'Check attendance dates and headcounts.');
    seen.add(date);
    return {date,count};
  });
}
module.exports={admin,masked,paise,cents,bankReady,event,publicVendor,selectVendor,includeAward,lineOf,current,summary,cleanPayout,ledgers,validTransition,attendance};
