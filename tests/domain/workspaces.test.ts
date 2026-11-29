import { describe, expect, it } from "vitest";
import { getWorkspaceOptions, shouldShowAccessSelector } from "@/lib/domain/workspaces";

describe("LEGADO workspace access", () => {
  it("offers holder onboarding when the account has no holder structure", () => {
    const options = getWorkspaceOptions({
      hasHolder: false,
      hasBeneficiaryClaims: false,
      hasWitnessAssignments: false,
    });

    expect(options).toHaveLength(1);
    expect(options[0]).toMatchObject({
      key: "holder",
      href: "/setup",
      title: "Cadastrar estrutura como titular",
    });
    expect(shouldShowAccessSelector({
      hasHolder: false,
      hasBeneficiaryClaims: false,
      hasWitnessAssignments: false,
    })).toBe(false);
  });

  it("keeps beneficiary access and holder onboarding available together", () => {
    const access = {
      hasHolder: false,
      hasBeneficiaryClaims: true,
      hasWitnessAssignments: false,
    };
    const options = getWorkspaceOptions(access);

    expect(options.map((option) => option.key)).toEqual(["holder", "beneficiary"]);
    expect(options[0].href).toBe("/setup");
    expect(options[1].href).toBe("/beneficiary");
    expect(shouldShowAccessSelector(access)).toBe(true);
  });

  it("offers all verified contexts without merging their permissions", () => {
    const options = getWorkspaceOptions({
      hasHolder: true,
      hasBeneficiaryClaims: true,
      hasWitnessAssignments: true,
    });

    expect(options.map((option) => option.key)).toEqual(["holder", "beneficiary", "witness"]);
    expect(options.map((option) => option.href)).toEqual(["/", "/beneficiary", "/witness"]);
  });

  it("does not expose beneficiary or witness portals without matching assignments", () => {
    const options = getWorkspaceOptions({
      hasHolder: true,
      hasBeneficiaryClaims: false,
      hasWitnessAssignments: false,
    });

    expect(options.map((option) => option.key)).toEqual(["holder"]);
    expect(shouldShowAccessSelector({
      hasHolder: true,
      hasBeneficiaryClaims: false,
      hasWitnessAssignments: false,
    })).toBe(false);
  });
});
