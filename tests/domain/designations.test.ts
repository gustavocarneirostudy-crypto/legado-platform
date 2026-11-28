import { describe, expect, it } from "vitest";
import { validateDesignationAllocations } from "@/lib/domain/designations";

describe("validateDesignationAllocations", () => {
  it("aceita percentuais que somam 100%", () => {
    expect(validateDesignationAllocations([
      { beneficiaryId: "lia", percentage: 70 },
      { beneficiaryId: "beatriz", percentage: 30 },
    ]).valid).toBe(true);
  });

  it("rejeita soma diferente de 100%", () => {
    const result = validateDesignationAllocations([
      { beneficiaryId: "lia", percentage: 70 },
      { beneficiaryId: "beatriz", percentage: 20 },
    ]);
    expect(result.valid).toBe(false);
    expect(result.total).toBe(90);
  });

  it("rejeita beneficiário duplicado", () => {
    const result = validateDesignationAllocations([
      { beneficiaryId: "lia", percentage: 50 },
      { beneficiaryId: "lia", percentage: 50 },
    ]);
    expect(result.errors.join(" ")).toContain("duplicados");
  });

  it("rejeita percentual zero ou negativo", () => {
    expect(validateDesignationAllocations([{ beneficiaryId: "lia", percentage: 0 }]).valid).toBe(false);
  });
});
