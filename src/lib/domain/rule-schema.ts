import { z } from "zod";

const penaltyTierSchema = z.object({
  minMonths: z.number().int().min(0),
  maxMonthsExclusive: z.number().int().positive().nullable(),
  rate: z.number().finite().min(0).max(1),
});

const rescuePenaltySchema = z.object({
  maturedRate: z.number().finite().min(0).max(1).default(0),
  tiers: z.array(penaltyTierSchema).min(1),
}).superRefine((schedule, context) => {
  const tiers = [...schedule.tiers].sort((a, b) => a.minMonths - b.minMonths);
  if (tiers[0].minMonths !== 0) {
    context.addIssue({ code: "custom", path: ["tiers"], message: "A primeira faixa deve começar no mês zero." });
  }
  for (let index = 0; index < tiers.length - 1; index += 1) {
    const current = tiers[index];
    const next = tiers[index + 1];
    if (current.maxMonthsExclusive === null || current.maxMonthsExclusive !== next.minMonths) {
      context.addIssue({ code: "custom", path: ["tiers"], message: "As faixas devem ser contínuas e sem sobreposição." });
    }
  }
  if (tiers.at(-1)?.maxMonthsExclusive !== null) {
    context.addIssue({ code: "custom", path: ["tiers"], message: "A última faixa deve ser aberta." });
  }
});

export const jurisdictionRulesSchema = z.object({
  confirmations: z.number().int().min(1).max(10).default(2),
  trustedWitnessPool: z.number().int().min(1).max(100).default(3),
  contestationDays: z.number().int().min(0).max(365).default(10),
  minorsRequireCustody: z.boolean().default(true),
  directAdultReceipt: z.boolean().default(true),
  nonResidentCustodian: z.boolean().default(false),
  analystReviewRequired: z.boolean().default(false),
  rescuePenalty: rescuePenaltySchema.optional(),
}).strict();

export type JurisdictionRules = z.infer<typeof jurisdictionRulesSchema>;
