import { describe, expect, it, vi } from "vitest";
import type { Prisma } from "@prisma/client";
import { acquireAdvisoryTransactionLock } from "@/lib/db/advisory-lock";

describe("acquireAdvisoryTransactionLock", () => {
  it("uses a namespaced 64-bit transaction lock and a Prisma-readable result", async () => {
    const queryRaw = vi.fn().mockResolvedValue([{ locked: 1 }]);
    const tx = { $queryRaw: queryRaw } as unknown as Prisma.TransactionClient;

    await acquireAdvisoryTransactionLock(tx, "holder", "holder-123");

    const template = queryRaw.mock.calls[0][0] as TemplateStringsArray;
    expect(template.join("").replace(/\s+/g, " ")).toContain(
      "SELECT 1 AS locked FROM ( SELECT pg_advisory_xact_lock(hashtextextended(",
    );
    expect(queryRaw.mock.calls[0][1]).toBe("legado:holder:holder-123");
    expect(queryRaw).toHaveBeenCalledTimes(1);
  });

  it("rejects an empty key without querying the database", async () => {
    const queryRaw = vi.fn();
    const tx = { $queryRaw: queryRaw } as unknown as Prisma.TransactionClient;

    await expect(acquireAdvisoryTransactionLock(tx, "actor", "  ")).rejects.toThrow(
      "An advisory lock key is required.",
    );
    expect(queryRaw).not.toHaveBeenCalled();
  });
});
