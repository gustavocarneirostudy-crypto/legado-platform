import { randomUUID } from "node:crypto";
import type { Prisma } from "@prisma/client";
import { hashAuditEntry } from "@/lib/domain/audit";

type AppendAuditEventInput = {
  actorId: string;
  action: string;
  payload: Prisma.InputJsonValue;
  caseId?: string | null;
  previousState?: string | null;
  newState?: string | null;
  ruleVersion?: string | null;
};

export async function appendAuditEvent(
  tx: Prisma.TransactionClient,
  input: AppendAuditEventInput,
) {
  // Serialize writes from the same actor so two concurrent requests cannot fork the hash chain.
  // Keep the void-returning lock inside a subquery so Prisma only deserializes an integer.
  await tx.$queryRaw`SELECT 1 AS locked FROM (SELECT pg_advisory_xact_lock(hashtext(${input.actorId}))) AS advisory_lock`;

  const previous = await tx.auditEvent.findFirst({
    where: { actorId: input.actorId },
    orderBy: [{ createdAt: "desc" }, { id: "desc" }],
    select: { hash: true, createdAt: true },
  });

  // Keep each actor's chain strictly ordered even when two writes happen in the same millisecond.
  const createdAt = new Date(Math.max(Date.now(), (previous?.createdAt.getTime() ?? 0) + 1));
  const entry = hashAuditEntry({
    id: randomUUID(),
    actor: input.actorId,
    action: input.action,
    occurredAt: createdAt.toISOString(),
    previousHash: previous?.hash ?? null,
    caseId: input.caseId ?? null,
    previousState: input.previousState ?? null,
    newState: input.newState ?? null,
    ruleVersion: input.ruleVersion ?? null,
    payload: input.payload,
  });

  return tx.auditEvent.create({
    data: {
      id: entry.id,
      caseId: input.caseId ?? null,
      actorId: input.actorId,
      action: input.action,
      previousState: input.previousState ?? null,
      newState: input.newState ?? null,
      ruleVersion: input.ruleVersion ?? null,
      payload: input.payload,
      previousHash: entry.previousHash,
      hash: entry.hash,
      createdAt,
    },
  });
}
