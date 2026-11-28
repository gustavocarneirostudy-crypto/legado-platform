export type EvidenceStatus = "QUARANTINED" | "PENDING_REVIEW" | "VERIFIED" | "REJECTED";
export type EvidenceScanStatus = "PENDING" | "CLEAN" | "INFECTED" | "ERROR";
export type EvidenceActor = "SYSTEM_SCANNER" | "ANALYST";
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
  actor: EvidenceActor,
): EvidenceLifecycleState {
  if (event.startsWith("MALWARE_SCAN_")) {
    if (actor !== "SYSTEM_SCANNER") {
      throw new Error("Only the trusted scanner service can report malware scan results.");
    }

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

    if (current.status !== "QUARANTINED" || current.scanStatus === "INFECTED") {
      throw new Error("Evidence cannot enter a scan error state.");
    }
    return { status: "QUARANTINED", scanStatus: "ERROR" };
  }

  if (actor !== "ANALYST" || !canReviewEvidence(actor, current.status, current.scanStatus)) {
    throw new Error("Only an analyst can review evidence after a clean malware scan.");
  }

  if (event === "HUMAN_REVIEW_APPROVED") {
    return { status: "VERIFIED", scanStatus: "CLEAN" };
  }

  return { status: "REJECTED", scanStatus: "CLEAN" };
}
