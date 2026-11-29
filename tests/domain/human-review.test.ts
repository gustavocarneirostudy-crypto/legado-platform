import { describe, expect, it } from "vitest";
import { canCompleteHumanReview, canStartHumanReview } from "@/lib/domain/human-review";

describe("human review authorization", () => {
  it("allows only an analyst to start an unassigned suspended claim with an open challenge", () => {
    expect(canStartHumanReview("ANALYST", "SUSPENDED", true, false)).toBe(true);
    expect(canStartHumanReview("HOLDER", "SUSPENDED", true, false)).toBe(false);
    expect(canStartHumanReview("AUDITOR", "SUSPENDED", true, false)).toBe(false);
    expect(canStartHumanReview("ANALYST", "SUSPENDED", false, false)).toBe(false);
    expect(canStartHumanReview("ANALYST", "SUSPENDED", true, true)).toBe(false);
    expect(canStartHumanReview("ANALYST", "COMPLIANCE_REVIEW", true, false)).toBe(false);
  });

  it("allows only the assigned analyst to complete a human review with an open challenge", () => {
    expect(canCompleteHumanReview("ANALYST", "HUMAN_REVIEW", true, true)).toBe(true);
    expect(canCompleteHumanReview("ANALYST", "HUMAN_REVIEW", false, true)).toBe(false);
    expect(canCompleteHumanReview("AUDITOR", "HUMAN_REVIEW", true, true)).toBe(false);
    expect(canCompleteHumanReview("ANALYST", "HUMAN_REVIEW", true, false)).toBe(false);
    expect(canCompleteHumanReview("ANALYST", "SUSPENDED", true, true)).toBe(false);
  });
});
