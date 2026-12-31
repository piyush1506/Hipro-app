const { test } = require('node:test');
const assert = require('node:assert/strict');
const { listVendorJobs } = require('../src/services/vendorJobs');

function db(requests, orders, awards) {
  const model = rows => ({ findMany: async ({where}) => {
    assert.equal(where.vendorId, 'v1');
    return rows.filter(r => r.vendorId === where.vendorId &&
      (!where.status || (where.status.in ? where.status.in.includes(r.status) : r.status === where.status)));
  }});
  return { serviceRequest: model(requests), vendorRequirementDispatch: model(orders), rFQ: model(awards) };
}

test('direct work appears without a customer request, excluding quotes and other vendors', async () => {
  const jobs = await listVendorJobs(db([], [
    {id:'a', vendorId:'v1', status:'ASSIGNED', title:'Wiring', budgetAmount:300},
    {id:'b', vendorId:'v2', status:'ASSIGNED'},
    {id:'c', vendorId:'v1', status:'QUOTE_REQUESTED'},
    {id:'d', vendorId:'v1', status:'CANCELLED'},
  ], []), 'v1');
  assert.equal(jobs.length,1);
  assert.equal(jobs[0].serviceName,'Wiring');
  assert.equal(jobs[0].quotePrice,300);
});

test('linked work appears once with assigned price and customer contact', async () => {
  const jobs = await listVendorJobs(db([
    {id:'r', vendorId:'v1', assignedQuotePrice:200, user:{name:'Customer',phoneNumber:'123'}},
  ], [{id:'d', vendorId:'v1', status:'IN_PROGRESS', serviceRequestId:'r', budgetAmount:500}], []),'v1');
  assert.equal(jobs.length,1);
  assert.equal(jobs[0].quotePrice,200);
  assert.equal(jobs[0].customerPhone,'123');
  assert.equal(jobs[0].status,'IN_PROGRESS');
});

test('only current RFQ awards appear alongside standalone customer jobs', async () => {
  const jobs = await listVendorJobs(db([{id:'r',vendorId:'v1',service:{name:'Painting'}}],[],[
    {id:'a',vendorId:'v1',status:'ACCEPTED',laborRequirement:{assignedVendorId:'v1',laborType:'Mason'}},
    {id:'b',vendorId:'v1',status:'ACCEPTED',materialRequirement:{assignedVendorId:'v2'}},
    {id:'c',vendorId:'v1',status:'ACCEPTED',materialRequirement:{assignedVendorId:'v1',materialName:'Cement'}},
  ]),'v1');
  assert.deepEqual(jobs.map(j=>j.serviceName).sort(),['Cement','Mason','Painting']);
  await assert.rejects(listVendorJobs({},null));
});

test('each awarded item keeps its own material quantity or crew size and duration', async () => {
  const award = {vendorId:'v1',status:'ACCEPTED'};
  const items = [
    {...award,id:'1',materialRequirement:{assignedVendorId:'v1',materialName:'Cement',quantity:40,unit:'Bags'}},
    {...award,id:'2',materialRequirement:{assignedVendorId:'v1',materialName:'Plywood',quantity:25.5,unit:'Sq Ft'}},
    {...award,id:'3',laborRequirement:{assignedVendorId:'v1',laborType:'Mason',numberOfWorkers:2,durationDays:7}}
  ];
  const jobs = await listVendorJobs(db([],[],items),'v1');
  const [cement,wood,mason] = items.map(a=>jobs.find(j=>j.awardId===a.id));
  assert.deepEqual([cement.quantity,cement.unit],[40,'Bags']);
  assert.deepEqual([wood.quantity,wood.unit],[25.5,'Sq Ft']);
  assert.deepEqual([mason.numberOfWorkers,mason.durationDays],[2,7]);
  assert.equal(mason.quantity,undefined);
  assert.equal(cement.numberOfWorkers,undefined);
});
