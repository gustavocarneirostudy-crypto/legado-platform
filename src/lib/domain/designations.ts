export type AllocationInput = { beneficiaryId: string; percentage: number };
export type DesignationValidation = { valid: boolean; total: number; errors: string[] };

/** Valida percentuais e duplicidade antes de ativar uma nova versão de designação. */
export function validateDesignationAllocations(allocations: AllocationInput[]): DesignationValidation {
  const errors: string[] = [];
  if (allocations.length === 0) errors.push("Cadastre ao menos um beneficiário.");

  const ids = allocations.map((item) => item.beneficiaryId.trim());
  if (ids.some((id) => !id)) errors.push("Todo beneficiário precisa de um identificador.");
  if (new Set(ids).size !== ids.length) errors.push("Há beneficiários duplicados.");

  for (const item of allocations) {
    if (!Number.isFinite(item.percentage) || item.percentage <= 0 || item.percentage > 100) {
      errors.push(`Percentual inválido para ${item.beneficiaryId || "beneficiário sem identificação"}.`);
    }
  }

  const total = Math.round(allocations.reduce((sum, item) => sum + (Number.isFinite(item.percentage) ? item.percentage : 0), 0) * 100) / 100;
  if (Math.abs(total - 100) > 0.01) errors.push(`A soma dos percentuais deve ser 100%; total atual: ${total}%.`);

  return { valid: errors.length === 0, total, errors };
}
