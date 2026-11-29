import { describe, expect, it } from "vitest";
import { hashAuditEntry, verifyAuditChain } from "@/lib/domain/audit";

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

describe("verifyAuditChain", () => {
  const first = hashAuditEntry({
    ...base,
    id: "evt-chain-1",
    actor: "user-chain-1",
    occurredAt: "2026-11-28T12:00:00.000Z",
    previousHash: null,
  });
  const second = hashAuditEntry({
    ...base,
    id: "evt-chain-2",
    actor: "user-chain-1",
    occurredAt: "2026-11-28T12:00:01.000Z",
    previousHash: first.hash,
  });
  const stored = [first, second].map((event) => ({
    id: event.id,
    actorId: event.actor,
    action: event.action,
    createdAt: new Date(event.occurredAt),
    previousHash: event.previousHash,
    caseId: event.caseId,
    previousState: event.previousState,
    newState: event.newState,
    ruleVersion: event.ruleVersion,
    payload: event.payload,
    hash: event.hash,
  }));

  it("verifies the full chain even when events arrive out of order", () => {
    expect(verifyAuditChain([...stored].reverse())).toBe(true);
  });

  it("rejects a broken previous-hash link", () => {
    expect(verifyAuditChain([
      stored[0],
      { ...stored[1], previousHash: "tampered" },
    ])).toBe(false);
  });

  it("fails closed when an event no longer has an attributable actor", () => {
    expect(verifyAuditChain([
      { ...stored[0], actorId: null },
      stored[1],
    ])).toBe(false);
  });
});
