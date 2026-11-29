export type InitialWorkspaceState = { hasHolder: boolean };

/**
 * The first authenticated destination is deterministic:
 * accounts without a holder profile must complete setup first.
 * Beneficiary and witness portals remain directly accessible from their own links.
 */
export function resolveInitialWorkspacePath(
  state: InitialWorkspaceState,
): "/" | "/setup" {
  return state.hasHolder ? "/" : "/setup";
}
