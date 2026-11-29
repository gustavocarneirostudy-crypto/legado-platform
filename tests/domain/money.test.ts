import { describe, expect, it } from "vitest";
import { calculateRescue, getPenaltyRate, getPenaltyRateFromSchedule, isCurrencyAmount } from "@/lib/domain/money";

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


describe("getPenaltyRateFromSchedule", () => {
  const schedule = {
    maturedRate: 0,
    tiers: [
      { minMonths: 0, maxMonthsExclusive: 6, rate: 0.08 },
      { minMonths: 6, maxMonthsExclusive: null, rate: 0.02 },
    ],
  };

  it("uses the versioned schedule rather than a hard-coded jurisdiction", () => {
    expect(getPenaltyRateFromSchedule(schedule, 5)).toBe(0.08);
    expect(getPenaltyRateFromSchedule(schedule, 6)).toBe(0.02);
  });

  it("uses the matured rate after maturity", () => {
    expect(getPenaltyRateFromSchedule(schedule, 1, true)).toBe(0);
  });

  it("rejects periods outside the configured schedule", () => {
    expect(() => getPenaltyRateFromSchedule({ maturedRate: 0, tiers: [] }, 1)).toThrow();
  });
});

describe("isCurrencyAmount", () => {
  it("accepts amounts with at most two decimal places", () => {
    expect(isCurrencyAmount(0)).toBe(true);
    expect(isCurrencyAmount(123.45)).toBe(true);
  });

  it("rejects amounts with more than two decimal places", () => {
    expect(isCurrencyAmount(123.456)).toBe(false);
    expect(isCurrencyAmount(Number.NaN)).toBe(false);
  });
});
