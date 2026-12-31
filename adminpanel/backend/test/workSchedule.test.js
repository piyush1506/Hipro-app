const test = require('node:test');
const assert = require('node:assert/strict');
const {validDeadline, startAward} = require('../src/services/workSchedule');
const {listVendorJobs} = require('../src/services/vendorJobs');

test('completion deadline is an Indian calendar date', () => {
  const now = new Date('2027-02-27T19:00:00Z');
  for (const date of [null, '', '2027-02-28', '2028-02-29']) assert.ok(validDeadline(date,now));
  for (const date of ['2027-02-27','2027-02-29','2027-13-05','bad',23]) assert.equal(validDeadline(date,now),false);
});
test('work start is restricted to an unstarted current award for this vendor', async () => {
  const db = {rFQ:{updateMany: async ({where,data}) => {
    assert.equal(where.status,'ACCEPTED');
    assert.equal(where.workStartedAt,null);
    assert.equal(where.vendorId,'vendor');
    assert.equal(where.id,'award');
    assert.ok(data.workStartedAt instanceof Date);
    for (const item of where.OR) assert.deepEqual(Object.values(item)[0].is,{assignedVendorId:'vendor',status:'VENDOR_ASSIGNED'});
    return {count:1};
  }}};
  assert.equal(await startAward(db,null,'award'),false);
  assert.ok(await startAward(db,'vendor','award'));
  db.rFQ.updateMany = async () => ({count:0});
  assert.equal(await startAward(db,'vendor','award'),false);
});
test('awarded jobs show buyer, deadline and actual start independently',async () => {
  const empty = {findMany:async()=>[]};
  const buyer = {name:'Buyer',phone:'123',isActive:true,role:{name:'PURCHASE_PERSON'}};
  const award = {id:'a',sentBy:buyer,workDueDate:'2027-04-01',materialRequirement:{assignedVendorId:'v',status:'VENDOR_ASSIGNED',assignedAt:new Date()}};
  const db={serviceRequest:empty,vendorRequirementDispatch:empty,rFQ:{findMany:async()=>[award]}};
  const [job]=await listVendorJobs(db,'v');
  assert.equal(job.purchaserPhone,'123');
  assert.equal(job.workDueDate,award.workDueDate);
  assert.ok(!job.workStartedAt);
  award.workStartedAt=new Date();
  award.purchaser={...buyer,name:'Awarding buyer'};
  const [started]=await listVendorJobs(db,'v');
  assert.equal(started.purchaserName,'Awarding buyer');
  assert.equal(started.status,'IN_PROGRESS');
  assert.equal(started.workStartedAt,award.workStartedAt);
  award.purchaser.isActive=false;
  assert.equal((await listVendorJobs(db,'v'))[0].purchaserPhone,null);
});
