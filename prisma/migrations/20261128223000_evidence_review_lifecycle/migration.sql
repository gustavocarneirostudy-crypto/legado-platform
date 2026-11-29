CREATE TYPE "EvidenceStatus" AS ENUM ('QUARANTINED', 'PENDING_REVIEW', 'VERIFIED', 'REJECTED');
CREATE TYPE "EvidenceScanStatus" AS ENUM ('PENDING', 'CLEAN', 'INFECTED', 'ERROR');
CREATE TYPE "EvidenceStorageProvider" AS ENUM ('NEON_OBJECT_STORAGE', 'VERCEL_BLOB', 'S3_COMPATIBLE');

ALTER TABLE "Evidence"
  ADD COLUMN "storageProvider" "EvidenceStorageProvider",
  ADD COLUMN "contentType" TEXT,
  ADD COLUMN "sizeBytes" INTEGER,
  ADD COLUMN "status" "EvidenceStatus" NOT NULL DEFAULT 'QUARANTINED',
  ADD COLUMN "scanStatus" "EvidenceScanStatus" NOT NULL DEFAULT 'PENDING',
  ADD COLUMN "scanCompletedAt" TIMESTAMP(3),
  ADD COLUMN "uploadedByUserId" TEXT,
  ADD COLUMN "reviewedByUserId" TEXT,
  ADD COLUMN "reviewedAt" TIMESTAMP(3),
  ADD COLUMN "reviewCode" TEXT;

ALTER TABLE "Evidence"
  ADD CONSTRAINT "Evidence_uploadedByUserId_fkey"
    FOREIGN KEY ("uploadedByUserId") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE,
  ADD CONSTRAINT "Evidence_reviewedByUserId_fkey"
    FOREIGN KEY ("reviewedByUserId") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;

CREATE INDEX "Evidence_claimId_status_idx" ON "Evidence"("claimId", "status");
CREATE INDEX "Evidence_status_scanStatus_idx" ON "Evidence"("status", "scanStatus");

COMMENT ON COLUMN "Evidence"."storageRef" IS 'Opaque private object key only; never a public or presigned URL.';
COMMENT ON COLUMN "Evidence"."status" IS 'Authoritative evidence workflow state; legacy verified flag is not used for decisions.';
COMMENT ON COLUMN "Evidence"."verified" IS 'Deprecated compatibility field; use status=VERIFIED only after clean malware scan and human review.';
