export type ChallengeCategory =
  | "IDENTITY"
  | "RELATIONSHIP"
  | "LEGAL_REPRESENTATION"
  | "DOCUMENT"
  | "OTHER";

/**
 * A challenge is accepted only while the claim is in its contestation window
 * and the server-side deadline is still in the future.
 */
export function isContestationOpen(
  status: string,
  deadline: Date | null,
  now: Date = new Date(),
): boolean {
  if (status !== "CONTESTATION_WINDOW" || !deadline) return false;
  const deadlineTime = deadline.getTime();
  const nowTime = now.getTime();
  return Number.isFinite(deadlineTime) && Number.isFinite(nowTime) && deadlineTime > nowTime;
}
