import { describe, expect, it } from "vitest";
import type { ClaimStatus } from "@prisma/client";
import { getBeneficiaryClaimPresentation } from "@/lib/domain/beneficiary-portal";

const statuses: ClaimStatus[] = [
  "REPORTED",
  "CONTACT_PENDING",
  "DOCUMENTS_PENDING",
  "IDENTITY_REVIEW",
  "CONFIRMATION_PENDING",
  "CONTESTATION_WINDOW",
  "SUSPENDED",
  "HUMAN_REVIEW",
  "COMPLIANCE_REVIEW",
  "NEEDS_DOCUMENTS",
  "APPROVED",
  "REJECTED",
  "AWAITING_CHOICE",
  "EXECUTION_PENDING",
  "EXECUTED",
  "CLOSED",
];

describe("beneficiary portal status guidance", () => {
  it("provides a clear label and next step for every claim state", () => {
    for (const status of statuses) {
      const presentation = getBeneficiaryClaimPresentation(status);
      expect(presentation.label.length).toBeGreaterThan(0);
      expect(presentation.nextStep.length).toBeGreaterThan(20);
    }
  });

  it("does not present a reported event as proof of death or authorization to transfer", () => {
    const presentation = getBeneficiaryClaimPresentation("REPORTED");
    expect(presentation.nextStep).toContain("não comprova o falecimento");
    expect(presentation.nextStep).toContain("não autoriza");
  });

  it("keeps portability and rescue behind additional validation", () => {
    const presentation = getBeneficiaryClaimPresentation("AWAITING_CHOICE");
    expect(presentation.nextStep).toContain("só deve ser habilitada após validação");
  });
});
