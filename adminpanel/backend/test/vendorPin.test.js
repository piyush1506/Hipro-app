const test = require('node:test');
const assert = require('node:assert/strict');
const {listVendorJobs} = require('../src/services/vendorJobs');
const {vendorPrivacy,jobPin,hasPin} = require('../src/services/vendorPin');

const site = {id:'r1',vendorId:'v1',status:'ASSIGNED',shareVendorPin:true,latitude:0,longitude:74};
const pin = {lat:0,lng:74};
const query = rows => ({findMany: async ({where})=>rows.filter(row =>
  (!where.id || where.id.in.includes(row.id)) &&
  (!where.vendorId || row.vendorId === where.vendorId) &&
  (!where.technicianId || row.technicianId === where.technicianId) &&
  (!where.status || (where.status.in ? where.status.in.includes(row.status) :
   where.status.not ? where.status.not !== row.status : row.status === where.status)))});
function setup({requests=[],bookings=[],dispatches=[],rfqs=[]}) {
  return {serviceRequest:query(requests),directBooking:query(bookings),vendorRequirementDispatch:query(dispatches),rFQ:query(rfqs)};
}
test('booking pin requires the current technician, exact job and switch',async()=>{
  const booking = {...site,technicianId:'v1',id:'b1'};
  const db = setup({bookings:[booking,{...booking,id:'b2',shareVendorPin:false}]});
  const jobs = await listVendorJobs(db,'v1');
  assert.ok(jobs[0].sitePinAvailable);
  assert.equal(jobs[0].latitude,undefined);
  assert.equal(jobs[0].sitePin,undefined);
  assert.equal(jobs[1].sitePinAvailable,undefined);
  const get = async ()=> (await listVendorJobs(db,'v1','booking-b1')).find(x=>x.id==='booking-b1')?.sitePin;
  assert.deepEqual(await get(),pin);
  booking.shareVendorPin=false;
  assert.equal(await get(),undefined);
  booking.shareVendorPin=true;
  booking.status='COMPLETED';
  assert.equal(await get(),undefined);
  booking.status='ASSIGNED';
  booking.technicianId='other';
  assert.equal(await get(),undefined);
});
test('inspection respects assignment, linked dispatch and active awards only',async()=>{
  const request={...site};
  const award={id:'a',vendorId:'v2',status:'ACCEPTED',materialRequirement:{status:'VENDOR_ASSIGNED',assignedVendorId:'v2',requirementAnalysis:{lead:{originalRequestId:'r1'}}}};
  const db=setup({requests:[request],rfqs:[award],dispatches:[{id:'d',vendorId:'v3',serviceRequestId:'r1',status:'IN_PROGRESS'}]});
  const get=async(v,id)=>(await listVendorJobs(db,v,id))[0]?.sitePin;
  for(const [v,id] of [['v1','r1'],['v2','rfq-a'],['v3','dispatch-d']]) assert.deepEqual(await get(v,id),pin);
  assert.equal(await get('v4','r1'),undefined);
  request.shareVendorPin=false;
  assert.equal(await get('v2','rfq-a'),undefined);
  request.shareVendorPin=true;
  award.status='SENT';
  assert.equal(await get('v2','rfq-a'),undefined);
  award.status='ACCEPTED';
  award.materialRequirement.assignedVendorId='other';
  assert.equal(await get('v2','rfq-a'),undefined);
  request.status='CANCELLED';
  assert.equal(await get('v3','dispatch-d'),undefined);
});
test('missing or invalid pin is hidden and nested vendor payloads omit raw GPS',()=>{
  assert.equal(hasPin({...site,latitude:null}),false);
  assert.equal(hasPin({...site,longitude:181}),false);
  assert.deepEqual(jobPin({...site,shareVendorPin:undefined},'x','ASSIGNED','x'),{});
  for(const role of ['ADMIN','VENDOR','CUSTOMER']){
    const res={json:value=>value,set:()=>{}};
    vendorPrivacy({user:{role}},res,()=>{});
    const data=res.json({requests:[{linkedLead:site}]});
    assert.equal(data.requests[0].linkedLead.longitude,role==='VENDOR'?undefined:74);
  }
});
