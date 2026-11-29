import { describe, expect, it } from "vitest";
import { resolveInitialWorkspacePath } from "@/lib/auth/landing-route";

describe("resolveInitialWorkspacePath", () => {
  it("sends a new account without links to create its succession structure", () => {
    expect(resolveInitialWorkspacePath({
      hasActiveWitnessAssignment: false,
      hasBeneficiaryClaim: false,
    })).toBe("/setup");
  });

  it("opens the witness portal only when an active assignment exists", () => {
    expect(resolveInitialWorkspacePath({
      hasActiveWitnessAssignment: true,
      hasBeneficiaryClaim: false,
    })).toBe("/witness");
  });

  it("opens the beneficiary portal only when a matching claim exists", () => {
    expect(resolveInitialWorkspacePath({
      hasActiveWitnessAssignment: false,
      hasBeneficiaryClaim: true,
    })).toBe("/beneficiary");
  });
});
