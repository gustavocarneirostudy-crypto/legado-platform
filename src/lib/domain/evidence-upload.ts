export const EVIDENCE_UPLOAD_TYPES = [
  "DEATH_CERTIFICATE",
  "IDENTITY_DOCUMENT",
  "RELATIONSHIP_PROOF",
  "GUARDIAN_PROOF",
  "OTHER",
] as const;

export const EVIDENCE_CONTENT_TYPES = [
  "application/pdf",
  "image/jpeg",
  "image/png",
] as const;

export const EVIDENCE_REVIEW_CODES = [
  "ACCEPTED_FOR_IDENTITY_REVIEW",
  "UNREADABLE",
  "WRONG_DOCUMENT_TYPE",
  "INCOMPLETE",
  "OTHER_REJECTION",
] as const;

export type EvidenceUploadType = (typeof EVIDENCE_UPLOAD_TYPES)[number];
export type EvidenceContentType = (typeof EVIDENCE_CONTENT_TYPES)[number];
export type EvidenceReviewCode = (typeof EVIDENCE_REVIEW_CODES)[number];
export type EvidenceReviewOutcome = "APPROVE" | "REJECT";

export const MAX_EVIDENCE_SIZE_BYTES = 10 * 1024 * 1024;
export const MAX_EVIDENCE_PER_CLAIM = 10;
export const MAX_EVIDENCE_SCAN_ATTEMPTS = 5;

export function evidenceExtension(contentType: string): string | null {
  if (contentType === "application/pdf") return "pdf";
  if (contentType === "image/jpeg") return "jpg";
  if (contentType === "image/png") return "png";
  return null;
}

export function isEvidenceUploadPathname(
  pathname: string,
  claimId: string,
  contentType: EvidenceContentType,
): boolean {
  if (!/^[A-Za-z0-9_-]{1,64}$/.test(claimId)) return false;
  const extension = evidenceExtension(contentType);
  if (!extension) return false;

  const prefix = "evidence/" + claimId + "/";
  if (!pathname.startsWith(prefix)) return false;

  const filename = pathname.slice(prefix.length);
  const uuidPattern = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
  const dot = filename.lastIndexOf(".");
  if (dot < 0) return false;

  return filename.slice(dot + 1).toLowerCase() === extension &&
    uuidPattern.test(filename.slice(0, dot));
}

export function detectEvidenceMimeType(header: Uint8Array): EvidenceContentType | null {
  if (
    header.length >= 5 &&
    header[0] === 0x25 &&
    header[1] === 0x50 &&
    header[2] === 0x44 &&
    header[3] === 0x46 &&
    header[4] === 0x2d
  ) {
    return "application/pdf";
  }

  if (
    header.length >= 3 &&
    header[0] === 0xff &&
    header[1] === 0xd8 &&
    header[2] === 0xff
  ) {
    return "image/jpeg";
  }

  const pngSignature = [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a];
  if (
    header.length >= pngSignature.length &&
    pngSignature.every((value, index) => header[index] === value)
  ) {
    return "image/png";
  }

  return null;
}

export function isEvidenceUploadClaimStatusAllowed(status: string): boolean {
  return [
    "CONTACT_PENDING",
    "DOCUMENTS_PENDING",
    "IDENTITY_REVIEW",
    "NEEDS_DOCUMENTS",
  ].includes(status);
}

export function isEvidenceReviewCodeAllowed(
  outcome: EvidenceReviewOutcome,
  reviewCode: EvidenceReviewCode,
): boolean {
  return outcome === "APPROVE"
    ? reviewCode === "ACCEPTED_FOR_IDENTITY_REVIEW"
    : reviewCode !== "ACCEPTED_FOR_IDENTITY_REVIEW";
}
