import { describe, expect, it } from "vitest";
import { hashAuditEntry } from "@/lib/domain/audit";

const base = {
  id: "evt-1",
  actor: "analyst-1",
  action: "APPROVED",
  occurredAt: "2026-11-28T12:00:00.000Z",
  previousHash: null,
  caseId: null,
  previousState: "REVIEW",
  newState: "APPROVED",
  ruleVersion: "AURORA-2026.1",
  payload: { holderId: "holder-1", allocation: { beneficiaryId: "b-1", percentage: "100.00" } },
};

describe("hashAuditEntry", () => {
  it("gera hash determinístico para o mesmo evento", () => {
    expect(hashAuditEntry(base).hash).toBe(hashAuditEntry(base).hash);
  });

  it("vincula o hash ao evento anterior", () => {
    expect(hashAuditEntry({ ...base, previousHash: "abc" }).hash)
      .not.toBe(hashAuditEntry(base).hash);
  });

  it("detecta alteração de payload", () => {
    expect(hashAuditEntry({ ...base, payload: { ...base.payload, holderId: "holder-2" } }).hash)
      .not.toBe(hashAuditEntry(base).hash);
  });

  it("serializa objetos JSON sem depender da ordem das chaves", () => {
    expect(hashAuditEntry({ ...base, payload: { b: 2, a: 1 } }).hash)
      .toBe(hashAuditEntry({ ...base, payload: { a: 1, b: 2 } }).hash);
  });
});
