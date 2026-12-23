const { test } = require('node:test');
const assert = require('node:assert/strict');

// Exercise the actual controller and sync service without opening a DB connection.
let row;
const db = {
  vendor: {
    findFirst: async () => ({ ...row }),
    updateMany: async ({ where, data }) => {
      if (Object.entries(where).every(([k, value]) => row[k] === value)) Object.assign(row, data);
    },
    update: async ({ where, data }) => {
      assert.equal(where.id, row.id);
      return { ...Object.assign(row, data) };
    },
  },
  $transaction: async fn => fn(db),
};
require.cache[require.resolve('../src/prisma')] = { exports: db };
require.cache[require.resolve('../src/utils/city')] = { exports: { resolveCity: async () => ({ exists: false }) } };
const { toggleVendorKYC } = require('../src/controllers/vendor.controller');
const { upsertSyncedVendor } = require('../src/services/empanelmentSync.service');
const { isVendorApproved } = require('../src/middleware/auth');
const sync = status => upsertSyncedVendor({ phone: '9999999999', status, companyName: 'Sample' });
const decide = empanelmentStatus => toggleVendorKYC(
  { params: { id: row.id }, body: { empanelmentStatus } },
  { json: result => assert.equal(result.success, true) },
);

test('local approval survives login and list sync, and revocation survives a remote approval', async () => {
  row = { id: 'v1', status: 'active', verificationManagedByAdmin: false };
  await sync('DOCS_REQUESTED');
  assert.equal(isVendorApproved(row), false);
  await decide('APPROVED');
  await sync('DOCS_REQUESTED');
  assert.equal(row.empanelmentStatus, 'APPROVED');
  assert.equal(row.documentsVerified, true);
  assert.equal(isVendorApproved(row), true);
  await decide('UNDER_VERIFICATION');
  await sync('APPROVED');
  assert.equal(row.documentsVerified, false);
  assert.equal(isVendorApproved(row), false);
});

test('unmanaged vendors still sync and external restrictions take priority', async () => {
  row = { id: 'v2', status: 'active', verificationManagedByAdmin: false };
  await sync('APPROVED');
  assert.equal(isVendorApproved(row), true);
  await decide('APPROVED');
  await sync('BLACKLISTED');
  assert.equal(row.documentsVerified, false);
  await sync('APPROVED');
  assert.equal(isVendorApproved(row), false);
});

test('portal and API agree on legacy, restricted, and conflicting states', async () => {
  const { canAccessVendorWork } = await import('../../frontend/src/vendorVerification.js');
  for (const [profile, expected] of [
    [{ documentsVerified: true }, true],
    [{ empanelmentStatus: 'APPROVED', documentsVerified: false }, true],
    [{ empanelmentStatus: 'DOCS_REQUESTED', documentsVerified: true }, false],
    [{ empanelmentStatus: 'REJECTED', documentsVerified: true }, false],
    [{ empanelmentStatus: 'APPROVED', status: 'suspended' }, false],
  ]) {
    assert.equal(isVendorApproved(profile), expected);
    assert.equal(canAccessVendorWork(profile), expected);
  }
});
