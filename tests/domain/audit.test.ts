import { describe, expect, it } from "vitest";
import { hashAuditEntry } from "@/lib/domain/audit";

describe("hashAuditEntry", () => {
  it("gera hash determinístico para o mesmo evento", () => {
    const event = { id: "evt-1", actor: "analyst-1", action: "APPROVED", occurredAt: "2026-11-28T12:00:00Z", previousHash: null };
    expect(hashAuditEntry(event).hash).toBe(hashAuditEntry(event).hash);
  });

  it("vincula o hash ao evento anterior", () => {
    const base = { id: "evt-2", actor: "analyst-1", action: "APPROVED", occurredAt: "2026-11-28T12:00:00Z" };
    expect(hashAuditEntry({ ...base, previousHash: "abc" }).hash).not.toBe(hashAuditEntry({ ...base, previousHash: null }).hash);
  });
});
