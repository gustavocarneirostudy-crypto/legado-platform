ALTER TABLE "Evidence"
  ADD COLUMN "scanLeaseId" TEXT,
  ADD COLUMN "scanLeaseUntil" TIMESTAMP(3),
  ADD COLUMN "scanAttempts" INTEGER NOT NULL DEFAULT 0;

CREATE INDEX "Evidence_status_scanStatus_scanLeaseUntil_idx"
  ON "Evidence"("status", "scanStatus", "scanLeaseUntil");

COMMENT ON COLUMN "Evidence"."scanLeaseId" IS
  'Short-lived scanner worker lease. A callback must present the current lease ID.';
COMMENT ON COLUMN "Evidence"."scanAttempts" IS
  'Number of scanner leases issued. Automatic leasing stops after five attempts.';
