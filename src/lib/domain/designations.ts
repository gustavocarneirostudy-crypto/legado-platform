export type AllocationInput = { beneficiaryId: string; percentage: number };
export type DesignationValidation = { valid: boolean; total: number; errors: string[] };

/** Valida percentuais em centésimos, com a mesma precisão do DECIMAL(5,2) do banco. */
export function validateDesignationAllocations(allocations: AllocationInput[]): DesignationValidation {
  const errors: string[] = [];
  if (allocations.length === 0) errors.push("Cadastre ao menos um beneficiário.");

  const ids = allocations.map((item) => item.beneficiaryId.trim());
  if (ids.some((id) => !id)) errors.push("Todo beneficiário precisa de um identificador.");
  if (new Set(ids).size !== ids.length) errors.push("Há beneficiários duplicados.");

  const percentagesInCents = allocations.map((item) => {
    const value = item.percentage;
    if (!Number.isFinite(value) || value <= 0 || value > 100) {
      errors.push(`Percentual inválido para ${item.beneficiaryId || "beneficiário sem identificação"}.`);
      return 0;
    }

    const scaled = value * 100;
    const cents = Math.round(scaled);
    if (Math.abs(scaled - cents) > 1e-6) {
      errors.push(`O percentual de ${item.beneficiaryId || "um beneficiário"} deve ter no máximo duas casas decimais.`);
    }
    return cents;
  });

  const totalCents = percentagesInCents.reduce((sum, cents) => sum + cents, 0);
  const total = totalCents / 100;
  if (totalCents !== 10_000) {
    errors.push(`A soma dos percentuais deve ser exatamente 100,00%; total atual: ${total.toFixed(2)}%.`);
  }

  return { valid: errors.length === 0, total, errors };
}
