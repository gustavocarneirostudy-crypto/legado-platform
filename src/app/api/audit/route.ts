import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireAppUser } from "@/lib/auth/require-app-user";
import { hashAuditEntry } from "@/lib/domain/audit";

export const runtime = "nodejs";

export async function GET() {
  const user = await requireAppUser();
  if (!user) return NextResponse.json({ error: "Não autenticado." }, { status: 401 });

  const events = await prisma.auditEvent.findMany({
    where: { actorId: user.id },
    orderBy: { createdAt: "asc" },
  });

  let previousHash: string | null = null;
  let integrity = true;
  for (const event of events) {
    if (event.previousHash !== previousHash) {
      integrity = false;
      break;
    }
    const expected = hashAuditEntry({
      id: event.id,
      actor: user.id,
      action: event.action,
      occurredAt: event.createdAt.toISOString(),
      previousHash: event.previousHash,
      caseId: event.caseId,
      previousState: event.previousState,
      newState: event.newState,
      ruleVersion: event.ruleVersion,
      payload: event.payload,
    });
    if (expected.hash !== event.hash) {
      integrity = false;
      break;
    }
    previousHash = event.hash;
  }

  return NextResponse.json({
    integrity: integrity ? "valid" : "invalid",
    total: events.length,
    events: events.reverse(),
  });
}
