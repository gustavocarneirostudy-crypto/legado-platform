CREATE TABLE "EvidenceScanEvent" (
  "id" TEXT NOT NULL,
  "evidenceId" TEXT NOT NULL,
  "providerEventId" TEXT NOT NULL,
  "leaseId" TEXT NOT NULL,
  "scanner" TEXT NOT NULL,
  "result" "EvidenceScanStatus" NOT NULL,
  "sha256" TEXT NOT NULL,
  "scannedAt" TIMESTAMP(3) NOT NULL,
  "receivedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "EvidenceScanEvent_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX "EvidenceScanEvent_providerEventId_key"
  ON "EvidenceScanEvent"("providerEventId");
CREATE INDEX "EvidenceScanEvent_evidenceId_receivedAt_idx"
  ON "EvidenceScanEvent"("evidenceId", "receivedAt");

ALTER TABLE "EvidenceScanEvent"
  ADD CONSTRAINT "EvidenceScanEvent_evidenceId_fkey"
  FOREIGN KEY ("evidenceId") REFERENCES "Evidence"("id")
  ON DELETE RESTRICT ON UPDATE CASCADE;

COMMENT ON TABLE "EvidenceScanEvent" IS
  'Append-only application event history for signed malware scanner callbacks; not a WORM store.';
COMMENT ON COLUMN "EvidenceScanEvent"."providerEventId" IS
  'Unique provider event ID used to make signed scanner callbacks idempotent.';
