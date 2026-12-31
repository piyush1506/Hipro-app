BEGIN;
ALTER TABLE "VendorPayout"
 ADD COLUMN IF NOT EXISTS "requestKey" TEXT,
 ADD COLUMN IF NOT EXISTS "awardId" TEXT REFERENCES "RFQ"(id) ON DELETE RESTRICT,
 ADD COLUMN IF NOT EXISTS "decisionNote" TEXT;
CREATE UNIQUE INDEX IF NOT EXISTS "VendorPayout_referenceNo_key" ON "VendorPayout"("referenceNo");
CREATE UNIQUE INDEX IF NOT EXISTS "VendorPayout_requestKey_key" ON "VendorPayout"("requestKey");
CREATE INDEX IF NOT EXISTS "VendorPayout_vendorId_status_idx" ON "VendorPayout"("vendorId",status);
CREATE TABLE IF NOT EXISTS "VendorBill" (
 id TEXT PRIMARY KEY, "awardId" TEXT NOT NULL REFERENCES "RFQ"(id) ON DELETE RESTRICT,
 "vendorId" TEXT NOT NULL REFERENCES "Vendor"(id) ON DELETE RESTRICT,
 reference TEXT NOT NULL, "amountPaise" BIGINT NOT NULL CHECK ("amountPaise">0), evidence TEXT NOT NULL,
 attendance JSONB NOT NULL, status TEXT NOT NULL, "reviewNote" TEXT,
 "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP, "updatedAt" TIMESTAMP(3) NOT NULL
);
CREATE INDEX IF NOT EXISTS "VendorBill_awardId_idx" ON "VendorBill"("awardId");
CREATE INDEX IF NOT EXISTS "VendorBill_vendorId_idx" ON "VendorBill"("vendorId");
CREATE UNIQUE INDEX IF NOT EXISTS "VendorBill_one_active" ON "VendorBill"("awardId") WHERE status <> 'REJECTED';
CREATE UNIQUE INDEX IF NOT EXISTS "VendorBill_invoice_once" ON "VendorBill"("vendorId",lower(reference)) WHERE status <> 'REJECTED';
CREATE TABLE IF NOT EXISTS "VendorPaymentEvent" (
 id TEXT PRIMARY KEY, "entityId" TEXT NOT NULL, kind TEXT NOT NULL, status TEXT NOT NULL,
 "actorId" TEXT NOT NULL, "actorRole" TEXT NOT NULL, note TEXT, "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE INDEX IF NOT EXISTS "VendorPaymentEvent_entityId_idx" ON "VendorPaymentEvent"("entityId");
CREATE TABLE IF NOT EXISTS "VendorServiceCredit" (
 "jobId" TEXT PRIMARY KEY, "vendorId" TEXT NOT NULL REFERENCES "Vendor"(id) ON DELETE RESTRICT,
 "amountPaise" BIGINT NOT NULL CHECK ("amountPaise">0), reference TEXT NOT NULL,
 name TEXT NOT NULL, "approvedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE INDEX IF NOT EXISTS "VendorServiceCredit_vendorId_idx" ON "VendorServiceCredit"("vendorId");
ALTER TABLE "VendorPayout" DROP CONSTRAINT IF EXISTS "VendorPayout_vendorId_fkey",
  ADD CONSTRAINT "VendorPayout_vendorId_fkey" FOREIGN KEY ("vendorId") REFERENCES "Vendor"(id) ON DELETE RESTRICT;
COMMIT;