export type InitialWorkspaceSignals = {
  hasActiveWitnessAssignment: boolean;
  hasBeneficiaryClaim: boolean;
};

/** Sends a new account to its first actionable workspace. */
export function resolveInitialWorkspacePath(
  signals: InitialWorkspaceSignals,
): "/witness" | "/beneficiary" | "/setup" {
  if (signals.hasActiveWitnessAssignment) return "/witness";
  if (signals.hasBeneficiaryClaim) return "/beneficiary";
  return "/setup";
}
