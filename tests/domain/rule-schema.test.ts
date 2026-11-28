import { describe, expect, it } from "vitest";
import { jurisdictionRulesSchema } from "@/lib/domain/rule-schema";

const base = {
  confirmations: 2,
  trustedWitnessPool: 3,
  contestationDays: 10,
  minorsRequireCustody: true,
  directAdultReceipt: true,
  nonResidentCustodian: false,
  analystReviewRequired: false,
};

describe("jurisdictionRulesSchema", () => {
  it("accepts a continuous, versionable rescue penalty schedule", () => {
    const result = jurisdictionRulesSchema.safeParse({
      ...base,
      rescuePenalty: {
        maturedRate: 0,
        tiers: [
          { minMonths: 0, maxMonthsExclusive: 12, rate: 0.03 },
          { minMonths: 12, maxMonthsExclusive: null, rate: 0 },
        ],
      },
    });
    expect(result.success).toBe(true);
  });

  it("rejects gaps between penalty tiers", () => {
    const result = jurisdictionRulesSchema.safeParse({
      ...base,
      rescuePenalty: {
        maturedRate: 0,
        tiers: [
          { minMonths: 0, maxMonthsExclusive: 12, rate: 0.03 },
          { minMonths: 13, maxMonthsExclusive: null, rate: 0 },
        ],
      },
    });
    expect(result.success).toBe(false);
  });

  it("rejects penalty rates above one hundred percent", () => {
    const result = jurisdictionRulesSchema.safeParse({
      ...base,
      rescuePenalty: {
        maturedRate: 0,
        tiers: [{ minMonths: 0, maxMonthsExclusive: null, rate: 1.2 }],
      },
    });
    expect(result.success).toBe(false);
  });
});
