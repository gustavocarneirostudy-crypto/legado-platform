export function canStartHumanReview(
  role: string,
  claimStatus: string,
  hasOpenChallenge: boolean,
  hasActiveReview: boolean,
): boolean {
  return role === "ANALYST" &&
    claimStatus === "SUSPENDED" &&
    hasOpenChallenge &&
    !hasActiveReview;
}

export function canCompleteHumanReview(
  role: string,
  claimStatus: string,
  assignedToCurrentAnalyst: boolean,
  hasOpenChallenge: boolean,
): boolean {
  return role === "ANALYST" &&
    claimStatus === "HUMAN_REVIEW" &&
    assignedToCurrentAnalyst &&
    hasOpenChallenge;
}
