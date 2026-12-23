-- City links + schema parity DDL.
-- Status: APPLIED to the shared Aiven Postgres on 2026-12-17.
-- `prisma migrate diff --from-schema-datasource --to-schema-datamodel` now returns
-- an empty migration, so prisma/schema.prisma and the live database are in sync.
-- Do not re-run: the statements are not idempotent.

-- AlterTable
ALTER TABLE "DirectBooking" ADD COLUMN     "cityId" TEXT;

-- AlterTable
ALTER TABLE "Offer" ALTER COLUMN "updatedAt" DROP DEFAULT;

-- AlterTable
ALTER TABLE "StaffMember" ALTER COLUMN "email" DROP NOT NULL;

-- AlterTable
ALTER TABLE "Vendor" ADD COLUMN     "accountNumber" TEXT,
ADD COLUMN     "address" TEXT,
ADD COLUMN     "bankName" TEXT,
ADD COLUMN     "district" TEXT,
ADD COLUMN     "eligibilityScore" INTEGER,
ADD COLUMN     "empanelmentSource" TEXT NOT NULL DEFAULT 'LOCAL',
ADD COLUMN     "empanelmentStatus" TEXT,
ADD COLUMN     "empanelmentTier" TEXT,
ADD COLUMN     "empanelmentTrackingId" TEXT,
ADD COLUMN     "gstCertificateUrl" TEXT,
ADD COLUMN     "hiproWebApplicationId" TEXT,
ADD COLUMN     "ifscCode" TEXT,
ADD COLUMN     "isGstVerified" BOOLEAN NOT NULL DEFAULT false,
ADD COLUMN     "msmeUdyamNo" TEXT,
ADD COLUMN     "pincode" TEXT,
ADD COLUMN     "primaryRole" TEXT,
ADD COLUMN     "skillsDetails" TEXT,
ADD COLUMN     "syncedAt" TIMESTAMP(3),
ADD COLUMN     "teamSize" TEXT;

-- CreateTable
CREATE TABLE "BusinessIntegration" (
    "id" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "connectorKey" TEXT NOT NULL,
    "baseUrl" TEXT NOT NULL,
    "apiKey" TEXT,
    "authType" TEXT NOT NULL DEFAULT 'NONE',
    "isActive" BOOLEAN NOT NULL DEFAULT true,
    "description" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "BusinessIntegration_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "CategoryApiMapping" (
    "id" TEXT NOT NULL,
    "categorySlug" TEXT NOT NULL,
    "integrationId" TEXT NOT NULL,
    "moduleType" TEXT NOT NULL,
    "resourceKey" TEXT NOT NULL,
    "endpointPath" TEXT NOT NULL,
    "httpMethod" TEXT NOT NULL DEFAULT 'GET',
    "config" JSONB,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "CategoryApiMapping_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "VendorRequirementDispatch" (
    "id" TEXT NOT NULL,
    "dispatchNumber" TEXT NOT NULL,
    "vendorId" TEXT NOT NULL,
    "serviceRequestId" TEXT,
    "title" TEXT NOT NULL,
    "projectName" TEXT,
    "category" TEXT,
    "scopeOfWork" TEXT NOT NULL,
    "city" TEXT,
    "location" TEXT,
    "budgetAmount" DOUBLE PRECISION,
    "targetDate" TIMESTAMP(3),
    "priority" TEXT NOT NULL DEFAULT 'NORMAL',
    "status" TEXT NOT NULL DEFAULT 'ASSIGNED',
    "assignedBy" TEXT DEFAULT 'Super Admin',
    "notes" TEXT,
    "hiproWebWorkOrderNo" TEXT,
    "hiproWebWorkOrderId" TEXT,
    "syncedToHiproWeb" BOOLEAN NOT NULL DEFAULT false,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "VendorRequirementDispatch_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "BusinessIntegration_connectorKey_key" ON "BusinessIntegration"("connectorKey");

-- CreateIndex
CREATE INDEX "CategoryApiMapping_categorySlug_idx" ON "CategoryApiMapping"("categorySlug");

-- CreateIndex
CREATE INDEX "CategoryApiMapping_integrationId_idx" ON "CategoryApiMapping"("integrationId");

-- CreateIndex
CREATE UNIQUE INDEX "CategoryApiMapping_categorySlug_resourceKey_key" ON "CategoryApiMapping"("categorySlug", "resourceKey");

-- CreateIndex
CREATE UNIQUE INDEX "VendorRequirementDispatch_dispatchNumber_key" ON "VendorRequirementDispatch"("dispatchNumber");

-- CreateIndex
CREATE INDEX "VendorRequirementDispatch_vendorId_idx" ON "VendorRequirementDispatch"("vendorId");

-- CreateIndex
CREATE INDEX "VendorRequirementDispatch_serviceRequestId_idx" ON "VendorRequirementDispatch"("serviceRequestId");

-- CreateIndex
CREATE INDEX "VendorRequirementDispatch_status_idx" ON "VendorRequirementDispatch"("status");

-- CreateIndex
CREATE INDEX "StaffMember_phone_idx" ON "StaffMember"("phone");

-- CreateIndex
CREATE UNIQUE INDEX "Vendor_empanelmentTrackingId_key" ON "Vendor"("empanelmentTrackingId");

-- CreateIndex
CREATE INDEX "Vendor_empanelmentSource_idx" ON "Vendor"("empanelmentSource");

-- CreateIndex
CREATE INDEX "Vendor_empanelmentStatus_idx" ON "Vendor"("empanelmentStatus");

-- AddForeignKey
ALTER TABLE "ServiceRequest" ADD CONSTRAINT "ServiceRequest_cityId_fkey" FOREIGN KEY ("cityId") REFERENCES "City"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "DirectBooking" ADD CONSTRAINT "DirectBooking_cityId_fkey" FOREIGN KEY ("cityId") REFERENCES "City"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Vendor" ADD CONSTRAINT "Vendor_cityId_fkey" FOREIGN KEY ("cityId") REFERENCES "City"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "CategoryApiMapping" ADD CONSTRAINT "CategoryApiMapping_integrationId_fkey" FOREIGN KEY ("integrationId") REFERENCES "BusinessIntegration"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "VendorRequirementDispatch" ADD CONSTRAINT "VendorRequirementDispatch_vendorId_fkey" FOREIGN KEY ("vendorId") REFERENCES "Vendor"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "VendorRequirementDispatch" ADD CONSTRAINT "VendorRequirementDispatch_serviceRequestId_fkey" FOREIGN KEY ("serviceRequestId") REFERENCES "ServiceRequest"("id") ON DELETE SET NULL ON UPDATE CASCADE;

