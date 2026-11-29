export const CLAIM_VERIFICATION_TYPES = [
  "CIVIL_IDENTITY",
  "FAMILY_RELATIONSHIP",
  "LEGAL_REPRESENTATION",
] as const;

export const CLAIM_VERIFICATION_OUTCOMES = [
  "READY_FOR_SPECIALIST",
  "NEEDS_DOCUMENTS",
  "BLOCKED",
] as const;

export type ClaimVerificationType = (typeof CLAIM_VERIFICATION_TYPES)[number];
export type ClaimVerificationOutcome = (typeof CLAIM_VERIFICATION_OUTCOMES)[number];
export type ClaimVerificationStatus = "NOT_STARTED" | ClaimVerificationOutcome;
export type ClaimVerificationEvidenceType = "IDENTITY_DOCUMENT" | "RELATIONSHIP_PROOF" | "GUARDIAN_PROOF";

export const CLAIM_VERIFICATION_LABELS: Record<ClaimVerificationType, string> = {
  CIVIL_IDENTITY: "Identidade civil",
  FAMILY_RELATIONSHIP: "Vínculo familiar",
  LEGAL_REPRESENTATION: "Representação legal",
};

export const CLAIM_VERIFICATION_DESCRIPTIONS: Record<ClaimVerificationType, string> = {
  CIVIL_IDENTITY: "Organização do documento de identidade para avaliação por fornecedor ou profissional habilitado",
  FAMILY_RELATIONSHIP: "Organização da documentação de vínculo para análise especializada",
  LEGAL_REPRESENTATION: "Organização da documentação de tutela ou representação, quando aplicável",
};

export const CLAIM_VERIFICATION_EVIDENCE_TYPES: Record<ClaimVerificationType, ClaimVerificationEvidenceType> = {
  CIVIL_IDENTITY: "IDENTITY_DOCUMENT",
  FAMILY_RELATIONSHIP: "RELATIONSHIP_PROOF",
  LEGAL_REPRESENTATION: "GUARDIAN_PROOF",
};

export const CLAIM_VERIFICATION_STATUS_LABELS: Record<ClaimVerificationStatus, string> = {
  NOT_STARTED: "Aguardando pré-análise documental",
  READY_FOR_SPECIALIST: "Pacote pré-analisado — avaliação especializada pendente",
  NEEDS_DOCUMENTS: "Documentação adicional necessária",
  BLOCKED: "Pendência identificada — revisão especializada necessária",
};

const reviewCodes: Record<ClaimVerificationType, Record<ClaimVerificationOutcome, string>> = {
  CIVIL_IDENTITY: {
    READY_FOR_SPECIALIST: "IDENTITY_DOCUMENTS_READY_FOR_EXTERNAL_CHECK",
    NEEDS_DOCUMENTS: "IDENTITY_DOCUMENTS_MISSING_OR_INCOMPLETE",
    BLOCKED: "IDENTITY_DOCUMENTS_CONFLICT_REQUIRES_SPECIALIST",
  },
  FAMILY_RELATIONSHIP: {
    READY_FOR_SPECIALIST: "RELATIONSHIP_DOCUMENTS_READY_FOR_LEGAL_REVIEW",
    NEEDS_DOCUMENTS: "RELATIONSHIP_DOCUMENTS_MISSING_OR_INCOMPLETE",
    BLOCKED: "RELATIONSHIP_DOCUMENTS_CONFLICT_REQUIRES_SPECIALIST",
  },
  LEGAL_REPRESENTATION: {
    READY_FOR_SPECIALIST: "REPRESENTATION_DOCUMENTS_READY_FOR_SPECIALIST",
    NEEDS_DOCUMENTS: "REPRESENTATION_DOCUMENTS_MISSING_OR_INCOMPLETE",
    BLOCKED: "REPRESENTATION_DOCUMENTS_CONFLICT_REQUIRES_SPECIALIST",
  },
};

export function getRequiredEvidenceType(type: ClaimVerificationType): string {
  return CLAIM_VERIFICATION_EVIDENCE_TYPES[type];
}

export function getClaimVerificationReviewCode(
  type: ClaimVerificationType,
  outcome: ClaimVerificationOutcome,
): string {
  return reviewCodes[type][outcome];
}

export function canMarkReadyForSpecialist(
  type: ClaimVerificationType,
  acceptedEvidenceTypes: readonly string[],
  hasPendingEvidence = false,
): boolean {
  return !hasPendingEvidence && acceptedEvidenceTypes.includes(getRequiredEvidenceType(type));
}

export function isClaimVerificationClaimStatusAllowed(status: string): boolean {
  return [
    "CONTACT_PENDING",
    "DOCUMENTS_PENDING",
    "IDENTITY_REVIEW",
    "NEEDS_DOCUMENTS",
  ].includes(status);
}

export function getClaimVerificationStatusLabel(status: string): string {
  return CLAIM_VERIFICATION_STATUS_LABELS[status as ClaimVerificationStatus] ??
    CLAIM_VERIFICATION_STATUS_LABELS.NOT_STARTED;
}

export function getClaimVerificationTypeForEvidence(
  evidenceType: string,
): ClaimVerificationType | null {
  if (evidenceType === "IDENTITY_DOCUMENT") return "CIVIL_IDENTITY";
  if (evidenceType === "RELATIONSHIP_PROOF") return "FAMILY_RELATIONSHIP";
  if (evidenceType === "GUARDIAN_PROOF") return "LEGAL_REPRESENTATION";
  return null;
}
