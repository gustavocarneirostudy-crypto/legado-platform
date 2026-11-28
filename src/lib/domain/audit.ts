import { createHash } from "node:crypto";

export type AuditEntry = {
  id: string;
  actor: string;
  action: string;
  occurredAt: string;
  previousHash: string | null;
  caseId: string | null;
  previousState: string | null;
  newState: string | null;
  ruleVersion: string | null;
  payload: unknown;
  hash: string;
};

export type HashableAuditEntry = Omit<AuditEntry, "hash">;

function stableSerialize(value: unknown): string {
  if (value === null || value === undefined) return "null";
  if (typeof value === "string" || typeof value === "number" || typeof value === "boolean") {
    return JSON.stringify(value) ?? "null";
  }
  if (Array.isArray(value)) {
    return "[" + value.map(stableSerialize).join(",") + "]";
  }
  if (typeof value === "object") {
    const record = value as Record<string, unknown>;
    const keys = Object.keys(record).sort();
    return "{" + keys.map((key) => JSON.stringify(key) + ":" + stableSerialize(record[key])).join(",") + "}";
  }
  return "null";
}

export function hashAuditEntry(entry: HashableAuditEntry): AuditEntry {
  const normalized: HashableAuditEntry = {
    id: entry.id,
    actor: entry.actor,
    action: entry.action,
    occurredAt: entry.occurredAt,
    previousHash: entry.previousHash ?? null,
    caseId: entry.caseId ?? null,
    previousState: entry.previousState ?? null,
    newState: entry.newState ?? null,
    ruleVersion: entry.ruleVersion ?? null,
    payload: entry.payload ?? null,
  };

  const canonical = stableSerialize(normalized);
  return {
    ...normalized,
    hash: createHash("sha256").update(canonical).digest("hex"),
  };
}
