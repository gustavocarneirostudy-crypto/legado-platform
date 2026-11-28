import { describe, expect, it } from "vitest";
import { isContestationOpen } from "@/lib/domain/contestation";

describe("beneficiary contestation eligibility", () => {
  const now = new Date("2026-11-28T18:00:00.000Z");

  it("allows a challenge before the contestation deadline", () => {
    expect(isContestationOpen(
      "CONTESTATION_WINDOW",
      new Date("2026-11-29T18:00:00.000Z"),
      now,
    )).toBe(true);
  });

  it("rejects a challenge at the exact deadline", () => {
    expect(isContestationOpen("CONTESTATION_WINDOW", now, now)).toBe(false);
  });

  it("rejects a challenge after the deadline", () => {
    expect(isContestationOpen(
      "CONTESTATION_WINDOW",
      new Date("2026-11-27T18:00:00.000Z"),
      now,
    )).toBe(false);
  });

  it("rejects a challenge when the claim is not in the contestation window", () => {
    expect(isContestationOpen(
      "COMPLIANCE_REVIEW",
      new Date("2026-11-29T18:00:00.000Z"),
      now,
    )).toBe(false);
  });

  it("rejects a missing or invalid deadline", () => {
    expect(isContestationOpen("CONTESTATION_WINDOW", null, now)).toBe(false);
    expect(isContestationOpen("CONTESTATION_WINDOW", new Date("invalid"), now)).toBe(false);
  });
});
