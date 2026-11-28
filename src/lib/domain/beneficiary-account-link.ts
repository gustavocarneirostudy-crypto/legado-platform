import { normalizeBeneficiaryEmail } from "./beneficiary-identity";

export type BeneficiaryAccountLinkEligibility = {
  accountEmail?: string | null;
  designatedEmail?: string | null;
  emailVerified: boolean;
  claimStatus: string;
  caseStatus: string;
};

/**
 * Email confirmation may associate an account with a beneficiary record.
 * It is deliberately not treated as civil identity or relationship proof.
 */
export function canAssociateBeneficiaryAccount(
  input: BeneficiaryAccountLinkEligibility,
): boolean {
  const accountEmail = normalizeBeneficiaryEmail(input.accountEmail);
  const designatedEmail = normalizeBeneficiaryEmail(input.designatedEmail);

  return (
    input.emailVerified &&
    Boolean(accountEmail) &&
    Boolean(designatedEmail) &&
    accountEmail === designatedEmail &&
    input.claimStatus !== "CLOSED" &&
    input.caseStatus !== "CLOSED"
  );
}


export function isBeneficiaryAccountLinkActive(status: string | null | undefined): boolean {
  return Boolean(status && status !== "REVOKED");
}

export function canCreateBeneficiaryAccountLink(existingStatus: string | null | undefined): boolean {
  return existingStatus == null;
}
