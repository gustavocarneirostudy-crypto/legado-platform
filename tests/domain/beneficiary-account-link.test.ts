import { describe, expect, it } from "vitest";
import { canAssociateBeneficiaryAccount } from "@/lib/domain/beneficiary-account-link";

const eligible = {
  accountEmail: "beneficiario@example.test",
  designatedEmail: "beneficiario@example.test",
  emailVerified: true,
  claimStatus: "CONTACT_PENDING",
  caseStatus: "OPEN",
};

describe("beneficiary account association", () => {
  it("allows an active claim when the verified account email matches the designation snapshot", () => {
    expect(canAssociateBeneficiaryAccount(eligible)).toBe(true);
  });

  it("normalizes whitespace and email casing before matching", () => {
    expect(canAssociateBeneficiaryAccount({
      ...eligible,
      accountEmail: "  BENEFICIARIO@EXAMPLE.TEST ",
      designatedEmail: "beneficiario@example.test",
    })).toBe(true);
  });

  it("does not associate an account whose email has not been verified", () => {
    expect(canAssociateBeneficiaryAccount({ ...eligible, emailVerified: false })).toBe(false);
  });

  it("does not associate an account when the designated email is different", () => {
    expect(canAssociateBeneficiaryAccount({
      ...eligible,
      accountEmail: "outra-pessoa@example.test",
    })).toBe(false);
  });

  it("does not associate a record when either email is missing", () => {
    expect(canAssociateBeneficiaryAccount({ ...eligible, designatedEmail: null })).toBe(false);
    expect(canAssociateBeneficiaryAccount({ ...eligible, accountEmail: "" })).toBe(false);
  });

  it("does not associate a closed claim or closed case", () => {
    expect(canAssociateBeneficiaryAccount({ ...eligible, claimStatus: "CLOSED" })).toBe(false);
    expect(canAssociateBeneficiaryAccount({ ...eligible, caseStatus: "CLOSED" })).toBe(false);
  });
});


describe("beneficiary account link lifecycle", () => {
  it("treats only non-revoked persisted links as active", async () => {
    const { isBeneficiaryAccountLinkActive } = await import("@/lib/domain/beneficiary-account-link");
    expect(isBeneficiaryAccountLinkActive("EMAIL_CONFIRMED")).toBe(true);
    expect(isBeneficiaryAccountLinkActive("IDENTITY_PENDING")).toBe(true);
    expect(isBeneficiaryAccountLinkActive("REVOKED")).toBe(false);
    expect(isBeneficiaryAccountLinkActive(null)).toBe(false);
  });

  it("allows self-service creation only when no previous link exists", async () => {
    const { canCreateBeneficiaryAccountLink } = await import("@/lib/domain/beneficiary-account-link");
    expect(canCreateBeneficiaryAccountLink(null)).toBe(true);
    expect(canCreateBeneficiaryAccountLink("EMAIL_CONFIRMED")).toBe(false);
    expect(canCreateBeneficiaryAccountLink("REVOKED")).toBe(false);
  });
});
