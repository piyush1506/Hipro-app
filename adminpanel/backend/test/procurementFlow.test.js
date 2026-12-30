const test = require('node:test');
const assert = require('node:assert/strict');

// No network, Postgres or push service. Only Prisma and the push transport are replaced.
const db = {};
for (const [name, value] of [
  ['../src/prisma', db],
  ['../src/services/vendorPush', { notifyVendor: async () => {} }]
]) {
  const id = require.resolve(name);
  require.cache[id] = { id, filename: id, loaded: true, exports: value };
}
const api = require('../src/controllers/rfq.controller');
const { createRequirementAnalysis } = require('../src/controllers/requirement.controller');
const live = {
  status: 'active',
  empanelmentStatus: 'APPROVED',
  vendorType: 'BOTH',
  category: 'Construction',
  laborCategories: ['Civil'],
  materialCategories: ['Cement']
};
const vendors = [
  { ...live, id: 'A' },
  { ...live, id: 'B' },
  { ...live, id: 'pending', empanelmentStatus: 'SUBMITTED' },
  { ...live, id: 'blocked', status: 'inactive' },
  { ...live, id: 'wrong', laborCategories: ['Mason'], materialCategories: ['Steel'] },
  { ...live, id: 'other', vendorType: 'MATERIAL' }
];
let state, events;
function lineModel(key) {
  return {
    findUnique: async ({ where }) => ({
      ...state[key],
      requirementAnalysis: { lead: state.lead },
      rfqs: state.rfqs.filter((r) => r[key + 'Id'] === where.id)
    }),
    update: async ({ data }) => Object.assign(state[key], data),
    delete: async () => {
      throw Error('Unexpected deletion');
    }
  };
}
test.beforeEach(() => {
  events = [];
  state = {
    lead: { id: 'lead', status: 'REQUIREMENTS_CREATED', originalRequestId: 'request' },
    request: { id: 'request', status: 'ESTIMATING' },
    materialRequirement: {
      id: 'm',
      materialName: 'Concrete',
      materialCategory: 'Cement',
      quantity: 1,
      unit: 'Bags',
      status: 'PENDING'
    },
    laborRequirement: { id: 'l', laborCategory: 'Civil', laborType: 'Mason', status: 'PENDING' },
    rfqs: []
  };
  Object.assign(db, {
    $transaction: async (fn, opts) => {
      assert.equal(opts.isolationLevel, 'Serializable');
      const before = structuredClone(state);
      try {
        return await fn(db);
      } catch (err) {
        state = before;
        throw err;
      }
    },
    lead: { findUnique: async () => state.lead, update: async ({ data }) => Object.assign(state.lead, data) },
    serviceRequest: {
      findUnique: async () => state.request,
      update: async ({ data }) => Object.assign(state.request, data),
      updateMany: async () => {}
    },
    staffMember: { findUnique: async () => ({ id: 'staff' }) },
    vendor: {
      findMany: async ({ where }) => vendors.filter((v) => !where.id || where.id.in.includes(v.id)),
      findUnique: async ({ where }) => vendors.find((v) => v.id === where.id)
    },
    materialRequirement: lineModel('materialRequirement'),
    laborRequirement: lineModel('laborRequirement'),
    requirementAnalysis: {
      findUnique: async () => {
        const row = (key) => ({
          ...state[key],
          _count: { rfqs: state.rfqs.filter((r) => r[key + 'Id'] === state[key].id).length }
        });
        return {
          id: 'analysis',
          updatedAt: new Date(0),
          materialRequirements: [row('materialRequirement')],
          laborRequirements: [row('laborRequirement')]
        };
      },
      update: async ({ data }) => data
    },
    rFQ: {
      create: async ({ data }) => {
        const r = { id: String(state.rfqs.length), ...data };
        state.rfqs.push(r);
        return r;
      },
      findUnique: async ({ where }) => {
        const r = state.rfqs[where.id];
        return { ...r, vendor: vendors.find((v) => v.id === r.vendorId) };
      },
      findMany: async ({ where }) =>
        state.rfqs.filter((r) => Object.keys(where).every((k) => r[k] === where[k])),
      update: async ({ where, data }) => Object.assign(state.rfqs[where.id], data),
      updateMany: async ({ where, data }) =>
        state.rfqs
          .filter(
            (r) =>
              r.id !== where.id.not &&
              where.status.in.includes(r.status) &&
              (where.materialRequirementId
                ? r.materialRequirementId === where.materialRequirementId
                : r.laborRequirementId === where.laborRequirementId)
          )
          .forEach((r) => Object.assign(r, data))
    }
  });
});
const call = (fn, body = {}, id = '0', vendorId) =>
  fn(
    {
      user: { id: vendorId || 'staff' },
      vendorId,
      body,
      query: body,
      params: { id },
      app: { get: () => ({ to: (room) => ({ emit: (event) => events.push([room, event]) }) }) }
    },
    {
      status(code) {
        this.code = code;
        return this;
      },
      json(data) {
        return { code: this.code || 200, ...data };
      }
    }
  );
const mat = { type: 'MATERIAL', requirementId: 'm', vendorIds: ['A', 'B'] };
const lab = { type: 'LABOR', requirementId: 'l', vendorIds: ['B'] };
test('picker and dispatch require approval, active status, type and category', async () => {
  const match = await call(api.matchingVendors, lab);
  assert.deepEqual(
    match.vendors.map((v) => v.id),
    ['A', 'B']
  );
  const sent = await call(api.sendRFQ, {
    ...lab,
    vendorIds: ['A', 'A', 'wrong', 'blocked', 'pending', 'other']
  });
  assert.equal(sent.skipped, 5);
  assert.equal(sent.rfqs.length, 1);
  assert.equal((await call(api.sendRFQ, { ...lab, vendorIds: ['A'] })).code, 409);
  assert.deepEqual(
    events.filter((e) => e[1] === 'new_rfq'),
    [['vendor_A', 'new_rfq']]
  );
});
test('only current quotes can win and replies cannot reopen an award', async () => {
  await call(api.sendRFQ, mat);
  assert.equal((await call(api.assignVendorRFQ)).code, 409);
  assert.equal((await call(api.respondToRFQ, { quotedPrice: -1 }, '0', 'A')).code, 400);
  await call(api.respondToRFQ, { quotedPrice: 55 }, '0', 'A');
  assert.equal(state.rfqs[0].status, 'QUOTED');
  assert.ok(events.some(([room, event]) => room === 'procurement' && event === 'rfq_quoted'));
  assert.equal((await call(api.assignVendorRFQ)).success, true);
  assert.deepEqual(
    state.rfqs.map((r) => r.status),
    ['ACCEPTED', 'REJECTED']
  );
  assert.equal((await call(api.respondToRFQ, { quotedPrice: 12 }, '1', 'B')).code, 409);
  assert.equal((await call(api.sendRFQ, mat)).code, 409);
  assert.equal(state.request.status, 'ESTIMATING');
});
test('mixed awards retain both suppliers and aggregate only when complete', async () => {
  await call(api.sendRFQ, mat);
  await call(api.sendRFQ, lab);
  await call(api.respondToRFQ, { quotedPrice: 15 }, '0', 'A');
  await call(api.respondToRFQ, { quotedPrice: 25 }, '2', 'B');
  await call(api.assignVendorRFQ);
  assert.equal(state.request.vendorId, undefined);
  await call(api.assignVendorRFQ, {}, '2');
  assert.equal(state.materialRequirement.assignedVendorId, 'A');
  assert.equal(state.laborRequirement.assignedVendorId, 'B');
  assert.equal(state.request.assignedQuotePrice, 40);
  assert.equal(state.request.vendorId, null);
  assert.equal(state.request.status, 'ASSIGNED');
  assert.equal(state.lead.status, 'VENDORS_ASSIGNED');
});
test('BOQ note edits retain quote IDs and stage, destructive edits conflict', async () => {
  await call(api.sendRFQ, mat);
  await call(api.respondToRFQ, { quotedPrice: 15 }, '0', 'A');
  const body = { leadId: 'lead', siteNotes: 'Entry from east', materials: [state.materialRequirement] };
  assert.equal((await call(createRequirementAnalysis, body)).success, true);
  assert.equal(state.lead.status, 'PROCUREMENT_IN_PROGRESS');
  assert.equal((await call(createRequirementAnalysis, { ...body, materials: [] })).code, 409);
  assert.equal(
    (
      await call(createRequirementAnalysis, {
        ...body,
        materials: [{ ...state.materialRequirement, quantity: 9 }]
      })
    ).code,
    409
  );
  assert.equal((await call(createRequirementAnalysis, { ...body, analysisVersion: null })).code, 409);
  assert.equal(state.rfqs[0].quotedPrice, 15);
});
test('serialization conflicts retry without duplicate notifications', async () => {
  const create = db.rFQ.create;
  let attempt = 0;
  db.rFQ.create = async (args) => {
    const row = await create(args);
    if (++attempt === 1) throw Object.assign(Error('retry'), { code: 'P2034' });
    return row;
  };
  assert.equal((await call(api.sendRFQ, lab)).success, true);
  assert.equal(state.rfqs.length, 1);
  assert.equal(events.filter((e) => e[1] === 'new_rfq').length, 1);
});

test('a pre-existing main contractor is not replaced by the suppliers', async () => {
  state.request.vendorId = 'contractor';
  state.request.assignedVendorName = 'Main contractor';
  await call(api.sendRFQ, mat);
  await call(api.sendRFQ, lab);
  await call(api.respondToRFQ, { quotedPrice: 12.5 }, '0', 'A');
  await call(api.respondToRFQ, { quotedPrice: 1.25 }, '2', 'B');
  await call(api.assignVendorRFQ, {}, '2');
  await call(api.assignVendorRFQ);
  assert.equal(state.request.assignedQuotePrice, 13.75);
  assert.equal(state.request.vendorId, 'contractor');
  assert.equal(state.request.assignedVendorName, 'Main contractor');
});
test('an expired invitation cannot receive a late quote or an award', async () => {
  await call(api.sendRFQ, mat);
  await call(api.respondToRFQ, { quotedPrice: 12 }, '0', 'A');
  state.rfqs[0].expiresAt = new Date(0);
  assert.equal((await call(api.assignVendorRFQ)).code, 409);
  assert.equal((await call(api.respondToRFQ, { quotedPrice: 48 }, '0', 'A')).code, 409);
  assert.equal(state.rfqs[0].quotedPrice, 12);
});

test('inspection BOQ dispatch reaches only the selected vendor inbox and returns a receipt', async () => {
  vendors.push({...live, id:'civil', laborCategories:['Civil Construction']},
    {...live,id:'supply',vendorType:'MATERIAL', materialCategories:['Material Supply']});
  try {
    state.materialRequirement.materialCategory='Cement & Concrete';
    for(const [line,vendor] of [[lab,'civil'],[mat,'supply']]){
      const available=await call(api.matchingVendors,line);
      assert.ok(available.vendors.some(v=>v.id===vendor && v.matchLabel));
      const sent=await call(api.sendRFQ,{...line,vendorIds:[vendor]});
      assert.equal(sent.code,201);
      const inbox=await call(api.getVendorRFQs,{},'0',vendor);
      assert.equal(inbox.count,1);
      assert.equal(inbox.rfqs[0].rfqNumber,sent.rfqs[0].rfqNumber);
      assert.equal(inbox.rfqs[0].status,'SENT');
      assert.equal((await call(api.getVendorRFQs,{},'0','B')).count,0);
      assert.equal((await call(api.getVendorRFQs,{vendorId:vendor},'0','B')).code,403);
      assert.ok(events.some(([room,event])=>room==='vendor_'+vendor && event==='new_rfq'));
    }
  } finally {
    vendors.splice(-2);
  }
});

test('carpentry accepts an explicit trade skill but not a generic civil contractor', async () => {
  vendors.push({...live, id:'joiner', skillsDetails:'Carpentry, installation'});
  try {
    state.laborRequirement.laborCategory='Carpentry';
    const match=await call(api.matchingVendors,lab);
    assert.deepEqual(match.vendors.map(v=>v.id),['joiner']);
    assert.equal(match.vendors[0].skillsDetails,undefined);
    const sent=await call(api.sendRFQ,{...lab,vendorIds:['joiner','A']});
    assert.equal(sent.skipped,1);
    assert.equal(sent.rfqs[0].vendorId,'joiner');
  } finally { vendors.pop(); }
});
