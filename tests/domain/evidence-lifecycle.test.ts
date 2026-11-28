import { describe, expect, it } from "vitest";
import {
  canReviewEvidence,
  transitionEvidence,
  type EvidenceLifecycleState,
} from "@/lib/domain/evidence-lifecycle";

describe("evidence lifecycle", () => {
  const quarantined: EvidenceLifecycleState = {
    status: "QUARANTINED",
    scanStatus: "PENDING",
  };

  it("moves to human review only after the trusted scanner reports a clean result", () => {
    expect(transitionEvidence(quarantined, "MALWARE_SCAN_CLEAN", "SYSTEM_SCANNER")).toEqual({
      status: "PENDING_REVIEW",
      scanStatus: "CLEAN",
    });
  });

  it("does not allow a user or analyst to impersonate the malware scanner", () => {
    expect(() => transitionEvidence(quarantined, "MALWARE_SCAN_CLEAN", "ANALYST")).toThrow();
  });

  it("rejects infected evidence before it can reach human review", () => {
    expect(transitionEvidence(quarantined, "MALWARE_SCAN_INFECTED", "SYSTEM_SCANNER")).toEqual({
      status: "REJECTED",
      scanStatus: "INFECTED",
    });
    expect(() => transitionEvidence(
      { status: "REJECTED", scanStatus: "INFECTED" },
      "HUMAN_REVIEW_APPROVED",
      "ANALYST",
    )).toThrow();
  });

  it("keeps scanner failures quarantined and permits a later retry", () => {
    const failed = transitionEvidence(quarantined, "MALWARE_SCAN_FAILED", "SYSTEM_SCANNER");
    expect(failed).toEqual({ status: "QUARANTINED", scanStatus: "ERROR" });
    expect(transitionEvidence(failed, "MALWARE_SCAN_CLEAN", "SYSTEM_SCANNER")).toEqual({
      status: "PENDING_REVIEW",
      scanStatus: "CLEAN",
    });
  });

  it("allows only analysts to review clean evidence awaiting review", () => {
    expect(canReviewEvidence("ANALYST", "PENDING_REVIEW", "CLEAN")).toBe(true);
    expect(canReviewEvidence("HOLDER", "PENDING_REVIEW", "CLEAN")).toBe(false);
    expect(canReviewEvidence("AUDITOR", "PENDING_REVIEW", "CLEAN")).toBe(false);
    expect(canReviewEvidence("ANALYST", "QUARANTINED", "PENDING")).toBe(false);
    expect(canReviewEvidence("ANALYST", "PENDING_REVIEW", "ERROR")).toBe(false);
  });

  it("requires an analyst and a clean scan before approval or rejection", () => {
    const awaitingReview = { status: "PENDING_REVIEW", scanStatus: "CLEAN" } as const;
    expect(transitionEvidence(awaitingReview, "HUMAN_REVIEW_APPROVED", "ANALYST")).toEqual({
      status: "VERIFIED",
      scanStatus: "CLEAN",
    });
    expect(transitionEvidence(awaitingReview, "HUMAN_REVIEW_REJECTED", "ANALYST")).toEqual({
      status: "REJECTED",
      scanStatus: "CLEAN",
    });
    expect(() => transitionEvidence(
      awaitingReview,
      "HUMAN_REVIEW_APPROVED",
      "SYSTEM_SCANNER",
    )).toThrow();
    expect(() => transitionEvidence(
      { status: "QUARANTINED", scanStatus: "ERROR" },
      "HUMAN_REVIEW_APPROVED",
      "ANALYST",
    )).toThrow();
  });

  it("does not allow a second decision after a terminal review state", () => {
    expect(() => transitionEvidence(
      { status: "VERIFIED", scanStatus: "CLEAN" },
      "HUMAN_REVIEW_REJECTED",
      "ANALYST",
    )).toThrow();
    expect(() => transitionEvidence(
      { status: "REJECTED", scanStatus: "CLEAN" },
      "HUMAN_REVIEW_APPROVED",
      "ANALYST",
    )).toThrow();
  });
});
