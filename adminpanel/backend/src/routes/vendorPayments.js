const router = require('express').Router();
const prisma = require('../prisma');
const {authenticate,requireAdmin,requireVendor,requireApprovedVendor,isVendorApproved}=require('../middleware/auth');
const {runTransaction,fail}=require('../services/procurementTransaction');
const {admin,masked,paise,cents,bankReady,event,publicVendor,includeAward,lineOf,current,cleanPayout,ledgers,validTransition,attendance}=require('../services/vendorLedger');
const safe = handler => async (req,res)=>{
  try {
    const result = await handler(req);
    res.json({success:true,...result});
  } catch(error) {
    if(error.httpStatus) return res.status(error.httpStatus).json({success:false,message:error.message});
    if(error.code==='P2002') return res.status(409).json({success:false,message:'Duplicate reference or request. Refresh the list.'});
    console.error('Vendor payments',error.code || error.name);
    res.status(500).json({success:false,message:'Unable to confirm this operation. Refresh before retrying.'});
  }
};
router.use(authenticate,(req,res,next)=>{res.set('Cache-Control','private, no-store');next()});
const str=(s,max=300)=>typeof s==='string'?s.trim().slice(0,max):'';
function notify(req,id){
  const io=req.app.get('io');
  io?.to('vendor_'+id).emit('vendor_payment_changed');
  io?.to('admin_room').emit('vendor_payment_changed');
}
async function ledger(db,vendorId) {
  if(!vendorId)fail(400,'Vendor required.');
  const [g]=await ledgers(db,vendorId);
  if(!g)fail(404,'Vendor not found.');
  return g;
}
router.get('/me',requireVendor,safe(async req=>{
  const g=await ledger(prisma,req.vendorId);
  const v=g.vendor;
  return {summary:g.summary,earningsHistory:g.jobs,payouts:g.payouts.map(cleanPayout),
    payoutPolicy:{isPayoutWindowOpen:true,schedule:'ANYTIME'},
    bankAccount:{bankName:v.bankName,maskedAccount:masked(v.accountNumber),ifscCode:v.ifscCode,isComplete:bankReady(v)}};
}));
const IFSC_REGEX = /^[A-Z]{4}0[A-Z0-9]{6}$/;
async function lookupIfsc(rawCode) {
  const code = str(rawCode, 18).toUpperCase();
  if (!IFSC_REGEX.test(code)) fail(400, 'Enter a valid 11-character IFSC code (e.g. SBIN0001234).');
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 8000);
  try {
    const res = await fetch(`https://ifsc.razorpay.com/${encodeURIComponent(code)}`, { signal: controller.signal });
    if (res.status === 404) return { found: false, ifsc: code };
    if (!res.ok) return { found: null, ifsc: code };
    const d = await res.json();
    return {
      found: true,
      ifsc: d.IFSC || code,
      bank: d.BANK || '',
      branch: d.BRANCH || '',
      address: d.ADDRESS || '',
      city: d.CITY || '',
      district: d.DISTRICT || '',
      state: d.STATE || '',
      micr: d.MICR || null,
      neft: Boolean(d.NEFT),
      imps: Boolean(d.IMPS),
      rtgs: Boolean(d.RTGS),
      upi: Boolean(d.UPI),
    };
  } catch (err) {
    console.warn('IFSC lookup unavailable:', err?.message || err);
    return { found: null, ifsc: code };
  } finally {
    clearTimeout(timer);
  }
}

router.get('/ifsc/:code', safe(async req => {
  const info = await lookupIfsc(req.params.code);
  if (info.found === false) fail(404, 'IFSC code not found. Please check and try again.');
  if (info.found === null) fail(502, 'IFSC verification service is temporarily unavailable.');
  return { data: info };
}));

router.patch('/bank', requireVendor, safe(async req => {
  const ifscCode = str(req.body.ifscCode, 18).toUpperCase();
  const accountNumber = str(req.body.accountNumber, 40).replace(/\s/g, '');
  let bankName = str(req.body.bankName, 100);
  let ifscDetails = null;

  if (IFSC_REGEX.test(ifscCode)) {
    const looked = await lookupIfsc(ifscCode);
    if (looked.found === false) fail(400, 'Invalid IFSC code. Bank branch not found.');
    if (looked.found === true) {
      ifscDetails = looked;
      if (!bankName && looked.bank) bankName = str(looked.bank, 100);
    }
  }

  const bank = { bankName, accountNumber, ifscCode };
  if (!bankReady(bank)) fail(400, 'Enter the bank name, 8–22 digit account number and valid IFSC.');
  await runTransaction(async db => {
    if (await db.vendorPayout.count({ where: { vendorId: req.vendorId, status: { in: ['PENDING', 'APPROVED'] } } }))
      fail(409, 'Finish or cancel open payout requests before changing bank details.');
    await db.vendor.update({ where: { id: req.vendorId }, data: bank });
    await event(db, req.user, 'BANK', req.vendorId, 'UPDATED', masked(bank.accountNumber));
  });
  return { message: 'Bank details saved.', ifscDetails };
}));

async function createPayout(req,advance) {
  const vendorId=advance?str(req.body.vendorId,100):req.vendorId;
  const amount=paise(req.body.amount);
  const key=str(req.body.requestKey,80);
  if(!/^[\w-]{12,80}$/.test(key))fail(400,'Refresh and retry this request.');
  const note=str(req.body.note);
  const awardId=advance?str(req.body.awardId,100):null;
  if(advance && (!note || !awardId)) fail(400,'Select work and enter the advance reason.');
  const result=await runTransaction(async db=>{
    const requestKey=vendorId+':'+key;
    const prior=await db.vendorPayout.findUnique({where:{requestKey}});
    if(prior){
      if(cents(prior.amount)!==amount||prior.awardId!==awardId)fail(409,'Request changed. Refresh first.');
      return prior;
    }
    const g=await ledger(db,vendorId),v=g.vendor;
    if(!isVendorApproved(v)||!bankReady(v))fail(409,'An approved vendor with saved bank details is required.');
    if(advance){
      const job=g.jobs.find(j=>j.awardId===awardId);
      if(!job || job.bill || amount>cents(job.amount)-cents(job.advance))fail(409,'Advance exceeds the remaining unbilled award.');
      if(g.payouts.some(p=>p.awardId===awardId && ['PENDING','APPROVED'].includes(p.status)))fail(409,'An advance is already in progress.');
    } else {
      if(amount>cents(g.summary.availableBalance))fail(409,'Amount exceeds available balance.');
      if(g.payouts.some(p=>!p.awardId && p.status==='PENDING'))fail(409,'A withdrawal is already awaiting review.');
    }
    const row=await db.vendorPayout.create({data:{vendorId,amount:amount/100,note,requestKey,awardId,
      bankName:v.bankName,accountNumber:v.accountNumber,ifscCode:v.ifscCode}});
    await event(db,req.user,advance?'ADVANCE':'PAYOUT',row.id,'PENDING',note);
    return row;
  });
  notify(req,vendorId);
  return {payoutId:result.id,status:result.status};
}
router.post('/payout-request',requireVendor,requireApprovedVendor,safe(req=>createPayout(req,false)));
router.post('/service-credit',requireAdmin,safe(async req=>{
  const vendorId=str(req.body.vendorId,100),jobId=str(req.body.jobId,120);
  const amount=paise(req.body.amount),note=str(req.body.note);
  if(!note)fail(400,'Provide the verification reference.');
  await runTransaction(async db=>{
    const g=await ledger(db,vendorId);
    const j=g.jobs.find(x=>x.id===jobId && x.status==='ADMIN_REVIEW');
    if(!j || !isVendorApproved(g.vendor) || amount>cents(j.amount))fail(409,'Check the job status, vendor and agreed amount.');
    await db.vendorServiceCredit.create({data:{vendorId,jobId,amountPaise:BigInt(amount),name:j.serviceName||'Service',reference:j.requestNumber}});
    await event(db,req.user,'SERVICE',jobId,'APPROVED',note);
  });
  notify(req,vendorId);
  return {status:'APPROVED'};
}));
router.post('/advance',requireAdmin,safe(req=>createPayout(req,true)));
// Existing clients may omit paging. Scope all seven source queries to the selected vendor IDs.
function paging(query){
  if(query.page==null && query.limit==null)return {};
  const page=Number(query.page??1),take=Number(query.limit??25);
  if(!Number.isSafeInteger(page)||page<1||page>1000000||!Number.isInteger(take)||take<1||take>100)
    fail(400,'Invalid page or limit.');
  return {skip:(page-1)*take,take};
}

// Real-world weekly/direct payout: Admin records a bank transfer (NEFT/IMPS/UPI) directly
// without requiring the vendor to raise a manual withdrawal request first.
router.post('/admin/record-payout', requireAdmin, safe(async req => {
  const vendorId = str(req.body.vendorId, 100);
  const amount = paise(req.body.amount);
  const referenceNo = str(req.body.referenceNo, 121).toUpperCase();
  const note = str(req.body.note) || 'Direct bank settlement';
  const key = str(req.body.requestKey, 80) || `direct-${Date.now()}-${Math.random().toString(36).slice(2, 10)}`;

  if (!vendorId) fail(400, 'Select a vendor.');
  if (!/^[A-Z0-9-]{6,60}$/.test(referenceNo)) {
    fail(400, 'Enter a valid bank UTR / Reference number (6–60 letters/digits).');
  }

  const row = await runTransaction(async db => {
    const requestKey = vendorId + ':' + key;
    const prior = await db.vendorPayout.findUnique({ where: { requestKey } });
    if (prior) {
      if (cents(prior.amount) !== amount) fail(409, 'Request changed. Refresh first.');
      return prior;
    }

    const g = await ledger(db, vendorId);
    const v = g.vendor;
    if (!isVendorApproved(v) || !bankReady(v)) {
      fail(409, 'Approved vendor with saved bank details is required.');
    }
    if (amount > cents(g.summary.availableBalance)) {
      fail(409, `Amount exceeds available balance (₹${g.summary.availableBalance}).`);
    }

    const created = await db.vendorPayout.create({
      data: {
        vendorId,
        amount: amount / 100,
        status: 'PAID',
        referenceNo,
        note,
        requestKey,
        processedAt: new Date(),
        bankName: v.bankName,
        accountNumber: v.accountNumber,
        ifscCode: v.ifscCode,
      },
    });
    await event(db, req.user, 'PAYOUT', created.id, 'PAID', `Direct settlement ref ${referenceNo}`);
    return created;
  });

  notify(req, vendorId);
  return { message: 'Direct payout recorded as PAID.', payout: cleanPayout(row) };
}));

router.post('/booking-rate',requireAdmin,safe(async req=>{
  const {bookingId,vendorId}=req.body;
  const amountPaise=BigInt(paise(req.body.amount));
  if(!bookingId||!vendorId||!str(req.body.note))fail(400,'Booking, vendor and agreement reference required.');
  await runTransaction(async db=>{
    const b=await db.directBooking.findUnique({where:{id:bookingId},include:{agreement:true}});
    if(!b||b.technicianId!==vendorId||b.status==='CANCELLED'||b.agreement)fail(409,'Check assignment or existing agreement.');
    await db.bookingAgreement.create({data:{bookingId,vendorId,amountPaise,recordedBy:req.user.staffId||req.user.id}});
    await event(db,req.user,'SERVICE','booking-'+bookingId,'RATE_CONFIRMED',str(req.body.note));
  });
  notify(req,vendorId);
  return {status:'RATE_CONFIRMED'};
}));
router.get('/vendor-statement/:id',requireAdmin,safe(async req=>{
  const g=await ledger(prisma,req.params.id);
  return {vendor:{...publicVendor(g.vendor),...g.summary,jobs:g.jobs}};
}));
router.get('/admin',requireAdmin,safe(async req=>{
  if(req.query.view)return require('../services/ledgerOverview').overview(prisma,req.query,paging({page:1,...req.query}));
  const page=paging(req.query);
  const ids=page.take ? await prisma.vendor.findMany({...page,select:{id:true},orderBy:{id:'asc'}}) : null;
  const groups=await ledgers(prisma,ids?{in:ids.map(v=>v.id)}:undefined);
  const vendors=groups.map(g=>({...publicVendor(g.vendor),...g.summary,jobs:g.jobs}));
  const data=groups.flatMap(g=>g.payouts.map(p=>({...cleanPayout(p),vendorName:g.vendor.businessName || g.vendor.name,vendorPhone:g.vendor.phone})))
    .filter(p=>!req.query.status || p.status===req.query.status).sort((a,b)=>b.requestedAt-a.requestedAt);
  return {vendors,data,total:data.length,...(ids?{vendorCount:await prisma.vendor.count(),pageSize:page.take}:{})};
}));
router.get('/admin/:id/details',requireAdmin,safe(async req=>{
  const p=await prisma.vendorPayout.findUnique({where:{id:req.params.id}});
  if(!p)fail(404,'Payout not found.');
  const history=await prisma.vendorPaymentEvent.findMany({where:{entityId:p.id},orderBy:{createdAt:'asc'}});
  const staff=await prisma.staffMember.findMany({where:{id:{in:history.filter(h=>h.actorRole!=='VENDOR').map(h=>h.actorId)}},select:{id:true,name:true}});
  return {history:history.map(h=>({...h,actor:staff.find(s=>s.id===h.actorId)?.name || h.actorRole})),
    accountNumber:p.status==='APPROVED'?p.accountNumber:null};
}));
router.patch('/admin/:id',requireAdmin,safe(async req=>{
  const status=str(req.body.status,20),referenceNo=str(req.body.referenceNo,121).toUpperCase();
  const decisionNote=str(req.body.note);
  if(status==='PAID' && (!/^[A-Z0-9-]{6,60}$/.test(referenceNo) || req.body.confirmed!==true))
    fail(400,'Confirm the completed transfer and enter its unique bank reference.');
  if(status==='REJECTED' && !decisionNote)fail(400,'Enter the rejection reason.');
  const row=await runTransaction(async db=>{
    const p=await db.vendorPayout.findUnique({where:{id:req.params.id}});
    if(!p)fail(404,'Payout not found.');
    if(!validTransition(p.status,status))fail(409,'This action is no longer available. Refresh the list.');
    if(status!=='REJECTED'){
      const g=await ledger(db,p.vendorId),v=g.vendor;
      if(!isVendorApproved(v)||!bankReady(v)||v.accountNumber!==p.accountNumber||v.ifscCode!==p.ifscCode||v.bankName!==p.bankName)
        fail(409,'Vendor approval or bank details changed. Review the request.');
      if(g.summary.shortfall>0)fail(409,'Reserved payouts exceed verified earnings.');
      if(p.awardId){
        const job=g.jobs.find(j=>j.awardId===p.awardId);
        if(!job || cents(job.advance)>cents(job.amount))fail(409,'Recheck the advance against the award.');
      }
    }
    await db.vendorPayout.update({where:{id:p.id},data:{status,decisionNote:decisionNote||null,
      referenceNo:status==='PAID'?referenceNo:null,processedAt:status==='APPROVED'?null:new Date()}});
    await event(db,req.user,p.awardId?'ADVANCE':'PAYOUT',p.id,status,decisionNote || referenceNo);
    return p;
  });
  notify(req,row.vendorId);
  return {status,id:row.id};
}));

function reviewer(r,user) {
  if(admin(user))return true;
  if(!user.staffId)return false;
  if(user.role==='CIVIL_ENGINEER')return r.type==='LABOR' && lineOf(r)?.requirementAnalysis.engineerId===user.staffId;
  return user.role==='PURCHASE_PERSON' && (r.purchaserId || r.sentById)===user.staffId;
}
router.post('/bills',requireVendor,requireApprovedVendor,safe(async req=>{
  const reference=str(req.body.reference,80),evidence=str(req.body.evidence,800);
  if(!reference||!evidence)fail(400,'Enter the invoice reference and delivery or work details.');
  const result=await runTransaction(async db=>{
    const r=await db.rFQ.findUnique({where:{id:str(req.body.awardId,100)},include:includeAward});
    if(!current(r)||r.vendorId!==req.vendorId)fail(403,'An assigned job is required.');
    const l=lineOf(r);
    if(!['VENDOR_ASSIGNED','ACTIVE'].includes(l.status)||!r.workStartedAt)fail(409,'Mark work started before submitting a bill.');
    if(r.bills.some(b=>b.status!=='REJECTED'))fail(409,'A bill already exists for this job.');
    const amount=paise(req.body.amount);
    if(amount>cents(l.assignedPrice??r.quotedPrice))fail(400,'Invoice exceeds the agreed amount.');
    const advances=await db.vendorPayout.findMany({where:{awardId:r.id,status:{not:'REJECTED'}}});
    if(advances.reduce((n,p)=>n+cents(p.amount),0)>amount)fail(409,'Invoice cannot be lower than existing advances.');
    const labor=r.type==='LABOR';
    const rows=labor?attendance(req.body.attendance,l,r.workStartedAt):[];
    if(!labor && Number(req.body.quantity)!==l.quantity)fail(400,'Confirm the full delivered quantity.');
    const bill=await db.vendorBill.create({data:{awardId:r.id,vendorId:r.vendorId,reference,evidence,amountPaise:BigInt(amount),
      attendance:rows,status:labor?'ENGINEER_REVIEW':'PURCHASER_REVIEW'}});
    await event(db,req.user,'BILL',bill.id,bill.status,reference);
    return bill.id;
  });
  notify(req,req.vendorId);
  return {id:result};
}));
router.get('/bills',safe(async req=>{
  if(!admin(req.user)&&!['CIVIL_ENGINEER','PURCHASE_PERSON'].includes(req.user.role))fail(403,'Staff approval access required.');
  const {staffId,role}=req.user;
  if(!admin(req.user)&&!staffId)fail(403,'Staff identity required.');
  const where=admin(req.user)?{}:{award:role==='CIVIL_ENGINEER'?
    {type:'LABOR',laborRequirement:{requirementAnalysis:{engineerId:staffId}}}:
    {OR:[{purchaserId:staffId},{purchaserId:null,sentById:staffId}]}};
  if(req.query.open==='1')where.status={in:admin(req.user)?['ENGINEER_REVIEW','PURCHASER_REVIEW']:
    [role==='CIVIL_ENGINEER'?'ENGINEER_REVIEW':'PURCHASER_REVIEW']};
  const rows=await prisma.vendorBill.findMany({where,...paging(req.query),orderBy:[{createdAt:'desc'},{id:'desc'}],include:{award:{include:{
    materialRequirement:includeAward.materialRequirement,laborRequirement:includeAward.laborRequirement,
    vendor:{select:{name:true,businessName:true}}
  }}}});
  const visible=rows.filter(b=>reviewer(b.award,req.user));
  const events=await prisma.vendorPaymentEvent.findMany({
    where:{kind:'BILL',entityId:{in:visible.map(b=>b.id)}},
    select:{id:true,entityId:true,actorRole:true,status:true,createdAt:true,note:true},orderBy:{createdAt:'asc'}
  });
  const histories=new Map();
  for(const e of events){
    if(!histories.has(e.entityId)) histories.set(e.entityId,[]);
    histories.get(e.entityId).push(e);
  }
  const bills=visible.map(b=>{
    const r=b.award,l=lineOf(r);
    return {id:b.id,history:histories.get(b.id)||[],reference:b.reference,amount:Number(b.amountPaise)/100,evidence:b.evidence,
      status:b.status,date:b.createdAt,reviewNote:b.reviewNote,attendance:b.attendance,
      type:r.type,vendor:r.vendor.businessName||r.vendor.name,number:r.rfqNumber,lead:l.requirementAnalysis.lead.leadNumber,
      name:l.materialName||l.laborType,quantity:l.quantity,unit:l.unit,workers:l.numberOfWorkers,days:l.durationDays,agreed:l.assignedPrice,
      canReview:current(r)&&((b.status==='ENGINEER_REVIEW' && (admin(req.user)||req.user.role==='CIVIL_ENGINEER'))||
        (b.status==='PURCHASER_REVIEW' && (admin(req.user)||req.user.role==='PURCHASE_PERSON')))};
  });
  return {bills,hasMore:rows.length===paging(req.query).take};
}));
router.patch('/bills/:id',safe(async req=>{
  const note=str(req.body.note), action=req.body.action;
  if(!['VERIFY','APPROVE','REJECT'].includes(action)||!note)fail(400,'Enter a review note and decision.');
  const row=await runTransaction(async db=>{
    const bill=await db.vendorBill.findUnique({where:{id:req.params.id}});
    if(!bill)fail(404,'Bill not found.');
    const r=await db.rFQ.findUnique({where:{id:bill.awardId},include:includeAward});
    if(!current(r)||r.vendorId!==bill.vendorId||!reviewer(r,req.user))fail(403,'Not your assignment.');
    const engineer=bill.status==='ENGINEER_REVIEW';
    if(!engineer && bill.status!=='PURCHASER_REVIEW')fail(409,'This decision is final.');
    if(req.body.expected!==bill.status)fail(409,'Bill changed. Refresh before reviewing.');
    if(!admin(req.user)&&req.user.role!==(engineer?'CIVIL_ENGINEER':'PURCHASE_PERSON'))fail(403,'Incorrect review role.');
    if(action!=='REJECT' && action!==(engineer?'VERIFY':'APPROVE'))fail(409,'Invalid review stage.');
    const status=action==='REJECT'?'REJECTED':engineer?'PURCHASER_REVIEW':'APPROVED';
    if(status==='APPROVED'){
      const l=lineOf(r);
      if(!['VENDOR_ASSIGNED','ACTIVE'].includes(l.status)||Number(bill.amountPaise)>cents(l.assignedPrice??r.quotedPrice))
        fail(409,'The assignment or agreed price has changed.');
      const material=r.type==='MATERIAL';
      await (material?db.materialRequirement:db.laborRequirement).update({where:{id:l.id},data:{status:material?'DELIVERED':'COMPLETED'}});
    }
    await db.vendorBill.update({where:{id:bill.id},data:{status,reviewNote:note}});
    await event(db,req.user,'BILL',bill.id,status,note);
    return {status,vendorId:bill.vendorId};
  });
  notify(req,row.vendorId);
  return {status:row.status};
}));
module.exports=router;
