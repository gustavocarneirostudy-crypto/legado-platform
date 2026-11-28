import { describe, expect, it } from "vitest";
import { calculateRescue, getPenaltyRate } from "@/lib/domain/money";

describe("calculateRescue", () => {
  it("calcula resgate com penalidade de 5%", () => {
    expect(calculateRescue(120000, 0.05)).toEqual({
      grossAmount: 120000,
      penaltyRate: 0.05,
      penaltyAmount: 6000,
      netAmount: 114000,
    });
  });
  it("não permite valor negativo", () => {
    expect(() => calculateRescue(-10, 0.05)).toThrow();
  });
  it("não permite taxa acima de 100%", () => {
    expect(() => calculateRescue(100, 1.2)).toThrow();
  });
});

describe("getPenaltyRate", () => {
  it("aplica 3% em Aurora antes de 12 meses", () => {
    expect(getPenaltyRate("AURORA", 11)).toBe(0.03);
  });
  it("não aplica penalidade Aurora a partir de 12 meses", () => {
    expect(getPenaltyRate("AURORA", 12)).toBe(0);
  });
  it("aplica 5% em Boreal antes de 18 meses", () => {
    expect(getPenaltyRate("BOREAL", 17)).toBe(0.05);
  });
  it("aplica 1% em Boreal após 18 meses e antes do vencimento", () => {
    expect(getPenaltyRate("BOREAL", 18)).toBe(0.01);
  });
  it("zera a penalidade no vencimento", () => {
    expect(getPenaltyRate("BOREAL", 18, true)).toBe(0);
  });
});
