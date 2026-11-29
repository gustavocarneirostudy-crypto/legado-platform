CREATE TYPE "ClaimVerificationType" AS ENUM (
  'CIVIL_IDENTITY',
  'FAMILY_RELATIONSHIP',
  'LEGAL_REPRESENTATION'
);

CREATE TYPE "ClaimVerificationStatus" AS ENUM (
  'NOT_STARTED',
  'READY_FOR_SPECIALIST',
  'NEEDS_DOCUMENTS',
  'BLOCKED'
);

CREATE TABLE "ClaimVerification" (
  "id" TEXT NOT NULL,
  "claimId" TEXT NOT NULL,
  "type" "ClaimVerificationType" NOT NULL,
  "status" "ClaimVerificationStatus" NOT NULL DEFAULT 'NOT_STARTED',
  "reviewCode" TEXT,
  "reviewedByUserId" TEXT,
  "evidenceIds" TEXT[] NOT NULL DEFAULT ARRAY[]::TEXT[],
  "reviewedAt" TIMESTAMP(3),
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL,
  CONSTRAINT "ClaimVerification_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX "ClaimVerification_claimId_type_key"
  ON "ClaimVerification"("claimId", "type");
CREATE INDEX "ClaimVerification_status_type_updatedAt_idx"
  ON "ClaimVerification"("status", "type", "updatedAt");

ALTER TABLE "ClaimVerification"
  ADD CONSTRAINT "ClaimVerification_claimId_fkey"
  FOREIGN KEY ("claimId") REFERENCES "BeneficiaryClaim"("id")
  ON DELETE RESTRICT ON UPDATE CASCADE;

ALTER TABLE "ClaimVerification"
  ADD CONSTRAINT "ClaimVerification_reviewedByUserId_fkey"
  FOREIGN KEY ("reviewedByUserId") REFERENCES "User"("id")
  ON DELETE SET NULL ON UPDATE CASCADE;

COMMENT ON TABLE "ClaimVerification" IS
  'Analyst precheck of document package readiness only; it does not verify civil identity, kinship, legal representation or succession rights.';
