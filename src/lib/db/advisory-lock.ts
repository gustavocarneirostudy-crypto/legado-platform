import type { Prisma } from "@prisma/client";

type AdvisoryLockScope = "actor" | "holder";

/** Acquires a transaction-scoped, namespaced lock with a Prisma-readable result. */
export async function acquireAdvisoryTransactionLock(
  tx: Prisma.TransactionClient,
  scope: AdvisoryLockScope,
  key: string,
): Promise<void> {
  const normalizedKey = key.trim();
  if (!normalizedKey) {
    throw new Error("An advisory lock key is required.");
  }

  const scopedKey = `legado:${scope}:${normalizedKey}`;
  await tx.$queryRaw`SELECT 1 AS locked FROM (
    SELECT pg_advisory_xact_lock(hashtextextended(${scopedKey}, 0))
  ) AS advisory_lock`;
}
