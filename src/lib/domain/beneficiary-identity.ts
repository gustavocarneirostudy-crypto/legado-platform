export type BeneficiaryJurisdiction = "AURORA" | "BOREAL";

export type BeneficiaryIdentityInput = {
  fullName: string;
  email?: string | null;
  phone?: string | null;
  jurisdiction: BeneficiaryJurisdiction;
  dateOfBirth?: string | null;
  relationship?: string | null;
};

export type BeneficiaryIdentityCandidate = {
  id: string;
  fullName: string;
  email: string | null;
  jurisdiction: BeneficiaryJurisdiction;
  dateOfBirth: Date | null;
};

export type BeneficiaryIdentityMatch =
  | { status: "matched"; beneficiaryId: string }
  | { status: "new" }
  | { status: "ambiguous" };

export type BeneficiarySnapshot = {
  fullName: string;
  email: string | null;
  phone: string | null;
  jurisdiction: BeneficiaryJurisdiction;
  dateOfBirth: string | null;
  relationship: string | null;
};

function normalizeName(value: string): string {
  return value
    .normalize("NFKD")
    .replace(/[\u0300-\u036f]/g, "")
    .trim()
    .toLocaleLowerCase("pt-BR")
    .replace(/\s+/g, " ");
}

export function normalizeBeneficiaryEmail(value?: string | null): string | null {
  const normalized = value?.trim().toLocaleLowerCase("en-US");
  return normalized || null;
}

function dateOnly(value: Date): string {
  return value.toISOString().slice(0, 10);
}

/**
 * Reuses a beneficiary identity only when the match is sufficiently unambiguous.
 * Email is the strongest key; name + jurisdiction is a fallback, checked against
 * date of birth whenever the holder supplied it.
 */
export function matchExistingBeneficiary(
  input: BeneficiaryIdentityInput,
  candidates: BeneficiaryIdentityCandidate[],
): BeneficiaryIdentityMatch {
  const email = normalizeBeneficiaryEmail(input.email);
  const normalizedName = normalizeName(input.fullName);
  const nameMatches = candidates.filter(
    (candidate) =>
      normalizeName(candidate.fullName) === normalizedName &&
      candidate.jurisdiction === input.jurisdiction,
  );

  const emailMatches = email
    ? candidates.filter((candidate) => normalizeBeneficiaryEmail(candidate.email) === email)
    : [];

  if (emailMatches.length > 1) return { status: "ambiguous" };

  if (emailMatches.length === 1) {
    const match = emailMatches[0];
    if (
      input.dateOfBirth &&
      match.dateOfBirth &&
      dateOnly(match.dateOfBirth) !== input.dateOfBirth
    ) {
      return { status: "ambiguous" };
    }

    const conflictingIdentity = nameMatches.some(
      (candidate) =>
        candidate.id !== match.id &&
        input.dateOfBirth &&
        candidate.dateOfBirth &&
        dateOnly(candidate.dateOfBirth) === input.dateOfBirth,
    );
    if (conflictingIdentity) return { status: "ambiguous" };

    return { status: "matched", beneficiaryId: match.id };
  }

  if (input.dateOfBirth) {
    const exactBirthMatches = nameMatches.filter(
      (candidate) =>
        candidate.dateOfBirth && dateOnly(candidate.dateOfBirth) === input.dateOfBirth,
    );
    if (exactBirthMatches.length === 1) {
      return { status: "matched", beneficiaryId: exactBirthMatches[0].id };
    }
    if (exactBirthMatches.length > 1) return { status: "ambiguous" };

    const missingBirthMatches = nameMatches.filter((candidate) => !candidate.dateOfBirth);
    if (missingBirthMatches.length === 1 && nameMatches.length === 1) {
      return { status: "matched", beneficiaryId: missingBirthMatches[0].id };
    }
    if (nameMatches.length > 0) return { status: "ambiguous" };
    return { status: "new" };
  }

  if (nameMatches.length === 1) {
    return { status: "matched", beneficiaryId: nameMatches[0].id };
  }
  if (nameMatches.length > 1) return { status: "ambiguous" };

  return { status: "new" };
}

export function createBeneficiaryInstructions(input: BeneficiaryIdentityInput) {
  return {
    relationship: input.relationship?.trim() || null,
    identitySnapshot: {
      fullName: input.fullName.trim(),
      email: normalizeBeneficiaryEmail(input.email),
      phone: input.phone?.trim() || null,
      jurisdiction: input.jurisdiction,
      dateOfBirth: input.dateOfBirth || null,
    },
  };
}

export function readBeneficiarySnapshot(
  instructions: unknown,
  fallback: BeneficiarySnapshot,
): BeneficiarySnapshot {
  if (!instructions || typeof instructions !== "object" || Array.isArray(instructions)) {
    return fallback;
  }

  const record = instructions as Record<string, unknown>;
  const identity =
    record.identitySnapshot &&
    typeof record.identitySnapshot === "object" &&
    !Array.isArray(record.identitySnapshot)
      ? (record.identitySnapshot as Record<string, unknown>)
      : null;

  if (!identity) {
    return {
      ...fallback,
      relationship: typeof record.relationship === "string" ? record.relationship : null,
    };
  }

  const jurisdiction =
    identity.jurisdiction === "AURORA" || identity.jurisdiction === "BOREAL"
      ? identity.jurisdiction
      : fallback.jurisdiction;

  return {
    fullName: typeof identity.fullName === "string" ? identity.fullName : fallback.fullName,
    email: typeof identity.email === "string" ? identity.email : null,
    phone: typeof identity.phone === "string" ? identity.phone : null,
    jurisdiction,
    dateOfBirth:
      typeof identity.dateOfBirth === "string" ? identity.dateOfBirth : null,
    relationship: typeof record.relationship === "string" ? record.relationship : null,
  };
}
