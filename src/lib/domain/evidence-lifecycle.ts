export type EvidenceStatus = "QUARANTINED" | "PENDING_REVIEW" | "VERIFIED" | "REJECTED";
export type EvidenceScanStatus = "PENDING" | "CLEAN" | "INFECTED" | "ERROR";
export type EvidenceEvent =
  | "MALWARE_SCAN_CLEAN"
  | "MALWARE_SCAN_INFECTED"
  | "MALWARE_SCAN_FAILED"
  | "HUMAN_REVIEW_APPROVED"
  | "HUMAN_REVIEW_REJECTED";

export type EvidenceLifecycleState = {
  status: EvidenceStatus;
  scanStatus: EvidenceScanStatus;
};

export function canReviewEvidence(
  role: string,
  status: EvidenceStatus,
  scanStatus: EvidenceScanStatus,
): boolean {
  return role === "ANALYST" && status === "PENDING_REVIEW" && scanStatus === "CLEAN";
}

export function transitionEvidence(
  current: EvidenceLifecycleState,
  event: EvidenceEvent,
): EvidenceLifecycleState {
  if (event === "MALWARE_SCAN_CLEAN") {
    if (current.status !== "QUARANTINED" || !["PENDING", "ERROR"].includes(current.scanStatus)) {
      throw new Error("Evidence is not eligible for a clean scan result.");
    }
    return { status: "PENDING_REVIEW", scanStatus: "CLEAN" };
  }

  if (event === "MALWARE_SCAN_INFECTED") {
    if (current.status !== "QUARANTINED" || !["PENDING", "ERROR"].includes(current.scanStatus)) {
      throw new Error("Evidence is not eligible for an infected scan result.");
    }
    return { status: "REJECTED", scanStatus: "INFECTED" };
  }

  if (event === "MALWARE_SCAN_FAILED") {
    if (current.status !== "QUARANTINED" || current.scanStatus === "INFECTED") {
      throw new Error("Evidence cannot enter a scan error state.");
    }
    return { status: "QUARANTINED", scanStatus: "ERROR" };
  }

  if (!canReviewEvidence("ANALYST", current.status, current.scanStatus)) {
    throw new Error("Evidence must pass malware scanning before human review.");
  }

  if (event === "HUMAN_REVIEW_APPROVED") {
    return { status: "VERIFIED", scanStatus: "CLEAN" };
  }

  return { status: "REJECTED", scanStatus: "CLEAN" };
}
