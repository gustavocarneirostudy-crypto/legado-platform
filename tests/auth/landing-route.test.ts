import { describe, expect, it } from "vitest";
import { resolveInitialWorkspacePath } from "@/lib/auth/landing-route";

describe("resolveInitialWorkspacePath", () => {
  it("always sends an account without a holder profile to structure setup", () => {
    expect(resolveInitialWorkspacePath({ hasHolder: false })).toBe("/setup");
  });

  it("keeps an existing holder in the holder workspace", () => {
    expect(resolveInitialWorkspacePath({ hasHolder: true })).toBe("/");
  });
});
