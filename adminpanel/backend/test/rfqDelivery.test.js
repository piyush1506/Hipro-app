const test = require('node:test');
const assert = require('node:assert/strict');
const prisma = require('../src/prisma');
const {resendRFQ,receiveRFQs} = require('../src/controllers/rfq.controller');
const push = require('../src/services/vendorPush');
const res = () => ({status(n){this.code=n;return this},json(value){return {...value,code:this.code || 200}}});
const request = {params:{id:'demo'},body:{version:0,type:'MATERIAL'},app:{get:()=>null}};
test('resend updates one pending invitation, rejects retries, closed jobs and type mismatches',async t=>{
  const vendor = {vendorType:'MATERIAL',status:'active',empanelmentStatus:'APPROVED',materialCategories:['Cement']};
  const rfq={id:'demo',status:'SENT',vendor,vendorId:'v',type:'MATERIAL',resendCount:0,materialRequirementId:'m',receivedAt:new Date()};
  const line={id:'m',materialCategory:'Cement',status:'RFQ_SENT',rfqs:[rfq],requirementAnalysis:{lead:{}}};
  let sends=0;
  const db={rFQ:{findUnique:async()=>rfq,update:async({where,data})=>{
    assert.equal(where.id,rfq.id);
    Object.assign(rfq,{...data,resendCount:rfq.resendCount+data.resendCount.increment});
    return rfq;
  }},materialRequirement:{findUnique:async()=>line}};
  const original = prisma.$transaction;
  prisma.$transaction = async cb=>cb(db);
  t.after(()=>{prisma.$transaction=original});
  t.mock.method(push,'notifyVendor',async id=>{assert.equal(id,'v');sends++});
  const send=()=>resendRFQ(request,res());
  assert.equal((await resendRFQ({...request,body:{type:'LABOR',version:0}},res())).code,400);
  vendor.status='inactive';assert.equal((await send()).code,409);vendor.status='active';
  line.assignedVendorId='v';assert.equal((await send()).code,409);line.assignedVendorId=null;
  for (const status of ['QUOTED','ACCEPTED','REJECTED','EXPIRED']){
    rfq.status=status;assert.equal((await send()).code,409);
  }
  rfq.status='SENT';
  assert.equal((await send()).success,true);
  assert.equal(rfq.receivedAt,null);
  assert.equal(rfq.resendCount,1);
  assert.ok(rfq.lastResentAt);
  assert.equal((await send()).code,409);
  assert.equal(sends,1);
});
test('acknowledgments are scoped to the authenticated vendor, exact send and unconfirmed pending records',async t=>{
  let writes=0;
  const original=prisma.rFQ.updateMany;
  prisma.rFQ.updateMany=async ({where,data})=>{
    assert.equal(where.vendorId,'v');
    assert.equal(where.receivedAt,null);
    assert.deepEqual(where.AND[0].OR,[{id:'demo',resendCount:2}]);
    assert.deepEqual(where.status.in,['SENT','VIEWED']);
    assert.ok(data.receivedAt instanceof Date);
    writes++;
    return {count:1};
  };
  t.after(()=>{prisma.rFQ.updateMany=original});
  const ack=receipts=>receiveRFQs({...request,vendorId:'v',body:{receipts}},res());
  assert.equal((await ack([{id:'demo'}])).code,400);
  assert.equal((await ack([{id:'demo',version:2}])).count,1);
  assert.equal(writes,1);
});
