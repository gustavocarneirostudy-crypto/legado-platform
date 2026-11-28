CREATE TYPE "BeneficiaryAccountLinkStatus" AS ENUM ('EMAIL_CONFIRMED', 'IDENTITY_PENDING', 'IDENTITY_VERIFIED', 'REVOKED');

CREATE TABLE "BeneficiaryAccountLink" (
  "id" TEXT NOT NULL,
  "userId" TEXT NOT NULL,
  "beneficiaryId" TEXT NOT NULL,
  "status" "BeneficiaryAccountLinkStatus" NOT NULL DEFAULT 'EMAIL_CONFIRMED',
  "emailConfirmedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "identityVerifiedAt" TIMESTAMP(3),
  "revokedAt" TIMESTAMP(3),
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL,
  CONSTRAINT "BeneficiaryAccountLink_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "BeneficiaryAccountLink_userId_fkey"
    FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT "BeneficiaryAccountLink_beneficiaryId_fkey"
    FOREIGN KEY ("beneficiaryId") REFERENCES "Beneficiary"("id") ON DELETE RESTRICT ON UPDATE CASCADE
);

CREATE UNIQUE INDEX "BeneficiaryAccountLink_userId_beneficiaryId_key"
  ON "BeneficiaryAccountLink"("userId", "beneficiaryId");
CREATE INDEX "BeneficiaryAccountLink_userId_status_idx"
  ON "BeneficiaryAccountLink"("userId", "status");
CREATE INDEX "BeneficiaryAccountLink_beneficiaryId_status_idx"
  ON "BeneficiaryAccountLink"("beneficiaryId", "status");
