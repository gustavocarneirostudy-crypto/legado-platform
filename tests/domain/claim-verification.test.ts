import { describe, expect, it } from "vitest";
import {
  canMarkReadyForSpecialist,
  getClaimVerificationReviewCode,
  getClaimVerificationTypeForEvidence,
  getRequiredEvidenceType,
  isClaimVerificationClaimStatusAllowed,
} from "@/lib/domain/claim-verification";

describe("claim document precheck", () => {
  it("requires an accepted identity document before marking civil identity package ready", () => {
    expect(canMarkReadyForSpecialist("CIVIL_IDENTITY", ["IDENTITY_DOCUMENT"])).toBe(true);
    expect(canMarkReadyForSpecialist("CIVIL_IDENTITY", ["RELATIONSHIP_PROOF"])).toBe(false);
    expect(canMarkReadyForSpecialist("CIVIL_IDENTITY", [])).toBe(false);
    expect(canMarkReadyForSpecialist("CIVIL_IDENTITY", ["IDENTITY_DOCUMENT"], true)).toBe(false);
  });

  it("keeps relationship evidence separate from identity and representation evidence", () => {
    expect(getRequiredEvidenceType("FAMILY_RELATIONSHIP")).toBe("RELATIONSHIP_PROOF");
    expect(canMarkReadyForSpecialist("FAMILY_RELATIONSHIP", ["IDENTITY_DOCUMENT"])).toBe(false);
    expect(canMarkReadyForSpecialist("FAMILY_RELATIONSHIP", ["RELATIONSHIP_PROOF"])).toBe(true);
    expect(canMarkReadyForSpecialist("FAMILY_RELATIONSHIP", ["RELATIONSHIP_PROOF"], true)).toBe(false);
  });

  it("requires a guardian or representation document for the representation package", () => {
    expect(getRequiredEvidenceType("LEGAL_REPRESENTATION")).toBe("GUARDIAN_PROOF");
    expect(canMarkReadyForSpecialist("LEGAL_REPRESENTATION", [])).toBe(false);
    expect(canMarkReadyForSpecialist("LEGAL_REPRESENTATION", ["GUARDIAN_PROOF"])).toBe(true);
  });

  it("uses closed review codes for each category and outcome", () => {
    expect(getClaimVerificationReviewCode("CIVIL_IDENTITY", "READY_FOR_SPECIALIST"))
      .toBe("IDENTITY_DOCUMENTS_READY_FOR_EXTERNAL_CHECK");
    expect(getClaimVerificationReviewCode("FAMILY_RELATIONSHIP", "NEEDS_DOCUMENTS"))
      .toBe("RELATIONSHIP_DOCUMENTS_MISSING_OR_INCOMPLETE");
    expect(getClaimVerificationReviewCode("LEGAL_REPRESENTATION", "BLOCKED"))
      .toBe("REPRESENTATION_DOCUMENTS_CONFLICT_REQUIRES_SPECIALIST");
  });

  it("allows only active document-stage claims and blocks closed, contested or later claims", () => {
    expect(isClaimVerificationClaimStatusAllowed("CONTACT_PENDING")).toBe(true);
    expect(isClaimVerificationClaimStatusAllowed("DOCUMENTS_PENDING")).toBe(true);
    expect(isClaimVerificationClaimStatusAllowed("IDENTITY_REVIEW")).toBe(true);
    expect(isClaimVerificationClaimStatusAllowed("NEEDS_DOCUMENTS")).toBe(true);
    expect(isClaimVerificationClaimStatusAllowed("SUSPENDED")).toBe(false);
    expect(isClaimVerificationClaimStatusAllowed("APPROVED")).toBe(false);
    expect(isClaimVerificationClaimStatusAllowed("CLOSED")).toBe(false);
  });
});

describe("evidence-to-precheck invalidation mapping", () => {
  it("maps only the three specialist evidence categories", () => {
    expect(getClaimVerificationTypeForEvidence("IDENTITY_DOCUMENT")).toBe("CIVIL_IDENTITY");
    expect(getClaimVerificationTypeForEvidence("RELATIONSHIP_PROOF")).toBe("FAMILY_RELATIONSHIP");
    expect(getClaimVerificationTypeForEvidence("GUARDIAN_PROOF")).toBe("LEGAL_REPRESENTATION");
    expect(getClaimVerificationTypeForEvidence("DEATH_CERTIFICATE")).toBeNull();
    expect(getClaimVerificationTypeForEvidence("OTHER")).toBeNull();
  });
});
