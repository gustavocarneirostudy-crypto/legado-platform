import { describe, expect, it } from "vitest";
import {
  detectEvidenceMimeType,
  MAX_EVIDENCE_PER_CLAIM,
  MAX_EVIDENCE_SCAN_ATTEMPTS,
  evidenceExtension,
  isEvidenceReviewCodeAllowed,
  isEvidenceUploadClaimStatusAllowed,
  isEvidenceUploadPathname,
} from "@/lib/domain/evidence-upload";

describe("evidence upload validation", () => {
  it("caps each claim at ten evidence files and scanner retries at five", () => {
    expect(MAX_EVIDENCE_PER_CLAIM).toBe(10);
    expect(MAX_EVIDENCE_SCAN_ATTEMPTS).toBe(5);
  });

  const uuid = "b8e5d5f4-2e7a-4b88-8a1f-2c4b8c8f9a10";

  it("maps only the supported MIME types to safe extensions", () => {
    expect(evidenceExtension("application/pdf")).toBe("pdf");
    expect(evidenceExtension("image/jpeg")).toBe("jpg");
    expect(evidenceExtension("image/png")).toBe("png");
    expect(evidenceExtension("image/svg+xml")).toBeNull();
  });

  it("accepts only UUID filenames inside the authorized claim folder", () => {
    expect(isEvidenceUploadPathname("evidence/claim_123/" + uuid + ".pdf", "claim_123", "application/pdf")).toBe(true);
    expect(isEvidenceUploadPathname("evidence/other/" + uuid + ".pdf", "claim_123", "application/pdf")).toBe(false);
    expect(isEvidenceUploadPathname("evidence/claim_123/../../secret.pdf", "claim_123", "application/pdf")).toBe(false);
    expect(isEvidenceUploadPathname("evidence/claim_123/not-a-uuid.pdf", "claim_123", "application/pdf")).toBe(false);
    expect(isEvidenceUploadPathname("evidence/claim_123/" + uuid + ".png", "claim_123", "application/pdf")).toBe(false);
  });

  it("detects actual PDF, JPEG and PNG file signatures", () => {
    expect(detectEvidenceMimeType(Buffer.from("%PDF-1.7"))).toBe("application/pdf");
    expect(detectEvidenceMimeType(Buffer.from([0xff, 0xd8, 0xff, 0xe0]))).toBe("image/jpeg");
    expect(detectEvidenceMimeType(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]))).toBe("image/png");
    expect(detectEvidenceMimeType(Buffer.from("not a document"))).toBeNull();
  });

  it("allows uploads only after the claim enters the document/contact stages", () => {
    expect(isEvidenceUploadClaimStatusAllowed("CONTACT_PENDING")).toBe(true);
    expect(isEvidenceUploadClaimStatusAllowed("DOCUMENTS_PENDING")).toBe(true);
    expect(isEvidenceUploadClaimStatusAllowed("IDENTITY_REVIEW")).toBe(true);
    expect(isEvidenceUploadClaimStatusAllowed("NEEDS_DOCUMENTS")).toBe(true);
    expect(isEvidenceUploadClaimStatusAllowed("REPORTED")).toBe(false);
    expect(isEvidenceUploadClaimStatusAllowed("CLOSED")).toBe(false);
  });

  it("does not let a rejected document use the acceptance review code", () => {
    expect(isEvidenceReviewCodeAllowed("APPROVE", "ACCEPTED_FOR_IDENTITY_REVIEW")).toBe(true);
    expect(isEvidenceReviewCodeAllowed("APPROVE", "UNREADABLE")).toBe(false);
    expect(isEvidenceReviewCodeAllowed("REJECT", "UNREADABLE")).toBe(true);
    expect(isEvidenceReviewCodeAllowed("REJECT", "ACCEPTED_FOR_IDENTITY_REVIEW")).toBe(false);
  });
});
