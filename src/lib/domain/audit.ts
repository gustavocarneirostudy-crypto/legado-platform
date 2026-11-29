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

export type StoredAuditEvent = {
  id: string;
  actorId: string | null;
  action: string;
  createdAt: Date;
  previousHash: string | null;
  caseId: string | null;
  previousState: string | null;
  newState: string | null;
  ruleVersion: string | null;
  payload: unknown;
  hash: string;
};

/** Verifica a cadeia completa por ator; eventos sem ator nunca são considerados íntegros. */
export function verifyAuditChain(events: readonly StoredAuditEvent[]): boolean {
  const ordered = [...events].sort((left, right) =>
    (left.actorId ?? "").localeCompare(right.actorId ?? "") ||
    left.createdAt.getTime() - right.createdAt.getTime() ||
    left.id.localeCompare(right.id),
  );
  const previousByActor = new Map<string, string | null>();

  for (const event of ordered) {
    if (!event.actorId) return false;

    const previousHash = previousByActor.get(event.actorId) ?? null;
    if (event.previousHash !== previousHash) return false;

    const expected = hashAuditEntry({
      id: event.id,
      actor: event.actorId,
      action: event.action,
      occurredAt: event.createdAt.toISOString(),
      previousHash: event.previousHash,
      caseId: event.caseId,
      previousState: event.previousState,
      newState: event.newState,
      ruleVersion: event.ruleVersion,
      payload: event.payload,
    });
    if (expected.hash !== event.hash) return false;

    previousByActor.set(event.actorId, event.hash);
  }

  return true;
}
