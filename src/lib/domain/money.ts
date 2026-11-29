export type RescueCalculation = {
  grossAmount: number;
  penaltyRate: number;
  penaltyAmount: number;
  netAmount: number;
};

export type RescuePenaltySchedule = {
  maturedRate: number;
  tiers: Array<{
    minMonths: number;
    maxMonthsExclusive: number | null;
    rate: number;
  }>;
};

const DEFAULT_RESCUE_SCHEDULES: Record<"AURORA" | "BOREAL", RescuePenaltySchedule> = {
  AURORA: {
    maturedRate: 0,
    tiers: [
      { minMonths: 0, maxMonthsExclusive: 12, rate: 0.03 },
      { minMonths: 12, maxMonthsExclusive: null, rate: 0 },
    ],
  },
  BOREAL: {
    maturedRate: 0,
    tiers: [
      { minMonths: 0, maxMonthsExclusive: 18, rate: 0.05 },
      { minMonths: 18, maxMonthsExclusive: null, rate: 0.01 },
    ],
  },
};

export function getPenaltyRateFromSchedule(
  schedule: RescuePenaltySchedule,
  monthsHeld: number,
  matured = false,
): number {
  if (!Number.isInteger(monthsHeld) || monthsHeld < 0) {
    throw new Error("O período de permanência deve ser um número inteiro de meses não negativo.");
  }
  if (!Number.isFinite(schedule.maturedRate) || schedule.maturedRate < 0 || schedule.maturedRate > 1) {
    throw new Error("A taxa de vencimento da regra é inválida.");
  }
  if (matured) return schedule.maturedRate;

  const tier = schedule.tiers.find(
    (item) =>
      monthsHeld >= item.minMonths &&
      (item.maxMonthsExclusive === null || monthsHeld < item.maxMonthsExclusive),
  );
  if (!tier) {
    throw new Error("Nenhuma faixa de penalidade cobre o período informado.");
  }
  return tier.rate;
}

/** Wrapper de compatibilidade para exemplos e testes locais. A API usa a regra versionada do banco. */
export function getPenaltyRate(
  jurisdiction: "AURORA" | "BOREAL",
  monthsHeld: number,
  matured = false,
): number {
  return getPenaltyRateFromSchedule(DEFAULT_RESCUE_SCHEDULES[jurisdiction], monthsHeld, matured);
}

export function isCurrencyAmount(value: number): boolean {
  return Number.isFinite(value) && value >= 0 && Math.abs(value * 100 - Math.round(value * 100)) <= 1e-6;
}

export function calculateRescue(grossAmount: number, penaltyRate: number): RescueCalculation {
  if (!isCurrencyAmount(grossAmount)) {
    throw new Error("O valor bruto deve ser não negativo e ter no máximo duas casas decimais.");
  }
  if (!Number.isFinite(penaltyRate) || penaltyRate < 0 || penaltyRate > 1) {
    throw new Error("A taxa de penalidade deve estar entre 0 e 1.");
  }

  const grossCents = Math.round(grossAmount * 100);
  const penaltyCents = Math.round(grossCents * penaltyRate);
  return {
    grossAmount: grossCents / 100,
    penaltyRate,
    penaltyAmount: penaltyCents / 100,
    netAmount: (grossCents - penaltyCents) / 100,
  };
}
