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

  it("aceita a soma exata em centésimos", () => {
    expect(validateDesignationAllocations([
      { beneficiaryId: "lia", percentage: 33.33 },
      { beneficiaryId: "beatriz", percentage: 33.33 },
      { beneficiaryId: "ana", percentage: 33.34 },
    ]).valid).toBe(true);
  });

  it("rejeita percentuais com mais de duas casas decimais", () => {
    const result = validateDesignationAllocations([
      { beneficiaryId: "lia", percentage: 33.333 },
      { beneficiaryId: "beatriz", percentage: 33.333 },
      { beneficiaryId: "ana", percentage: 33.334 },
    ]);
    expect(result.valid).toBe(false);
    expect(result.errors.join(" ")).toContain("duas casas decimais");
  });

  it("rejeita 99,99% mesmo quando a diferença seria aceita por tolerância", () => {
    const result = validateDesignationAllocations([
      { beneficiaryId: "lia", percentage: 99.99 },
    ]);
    expect(result.valid).toBe(false);
    expect(result.total).toBe(99.99);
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
