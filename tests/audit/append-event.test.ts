import { describe, expect, it, vi } from "vitest";
import type { Prisma } from "@prisma/client";
import { appendAuditEvent } from "@/lib/audit/append-event";

describe("appendAuditEvent advisory lock", () => {
  it("acquires a Prisma-readable transaction lock before reading the previous hash", async () => {
    const queryRaw = vi.fn().mockResolvedValue([{ locked: 1 }]);
    const findFirst = vi.fn().mockResolvedValue(null);
    const create = vi.fn().mockImplementation(({ data }) => Promise.resolve(data));
    const tx = {
      $queryRaw: queryRaw,
      auditEvent: { findFirst, create },
    } as unknown as Prisma.TransactionClient;

    const result = await appendAuditEvent(tx, {
      actorId: "user-test-1",
      action: "HOLDER_PROFILE_CREATED",
      ruleVersion: "LEGADO-HOLDER-1",
      payload: { holderId: "holder-test-1" },
    });

    const template = queryRaw.mock.calls[0][0] as TemplateStringsArray;
    expect(template.join("").replace(/\\s+/g, " ")).toContain(
      "SELECT 1 AS locked FROM (SELECT pg_advisory_xact_lock(hashtextextended(",
    );
    expect(queryRaw.mock.calls[0][1]).toBe("legado:actor:user-test-1");
    expect(queryRaw).toHaveBeenCalledTimes(1);
    expect(queryRaw.mock.invocationCallOrder[0]).toBeLessThan(
      findFirst.mock.invocationCallOrder[0],
    );
    expect(findFirst).toHaveBeenCalledTimes(1);
    expect(create).toHaveBeenCalledTimes(1);
    expect(result.hash).toMatch(/^[a-f0-9]{64}$/);
  });
});
