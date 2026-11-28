export type RescueCalculation = {
  grossAmount: number;
  penaltyRate: number;
  penaltyAmount: number;
  netAmount: number;
};

export function getPenaltyRate(
  jurisdiction: "AURORA" | "BOREAL",
  monthsHeld: number,
  matured = false,
): number {
  if (!Number.isInteger(monthsHeld) || monthsHeld < 0) {
    throw new Error("O período de permanência deve ser um número inteiro de meses não negativo.");
  }
  if (matured) return 0;
  if (jurisdiction === "AURORA") return monthsHeld < 12 ? 0.03 : 0;
  return monthsHeld < 18 ? 0.05 : 0.01;
}

export function calculateRescue(grossAmount: number, penaltyRate: number): RescueCalculation {
  if (!Number.isFinite(grossAmount) || grossAmount < 0) {
    throw new Error("O valor bruto deve ser um número não negativo.");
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
