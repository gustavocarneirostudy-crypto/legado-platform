import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireAppUser } from "@/lib/auth/require-app-user";
import { verifyAuditChain } from "@/lib/domain/audit";

export const runtime = "nodejs";

export async function GET() {
  const user = await requireAppUser();
  if (!user) return NextResponse.json({ error: "Não autenticado." }, { status: 401 });

  const holder = await prisma.holder.findUnique({ where: { userId: user.id } });
  if (!holder) return NextResponse.json({ error: "Cadastre primeiro a estrutura do titular." }, { status: 409 });

  const cases = await prisma.successionCase.findMany({
    where: { holderId: holder.id },
    select: { id: true },
  });
  const caseIds = cases.map((item) => item.id);
  const events = await prisma.auditEvent.findMany({
    where: {
      OR: [
        { actorId: user.id, caseId: null },
        ...(caseIds.length > 0 ? [{ caseId: { in: caseIds } }] : []),
      ],
    },
    orderBy: { createdAt: "desc" },
  });

  // A case can contain events written by a witness or reviewer. Verify each
  // actor's complete chain so the first visible event is not mistaken for genesis.
  const actorIds = [...new Set(events.map((event) => event.actorId).filter((id): id is string => Boolean(id)))];
  const chainEvents = actorIds.length > 0
    ? await prisma.auditEvent.findMany({
        where: { actorId: { in: actorIds } },
        orderBy: [{ actorId: "asc" }, { createdAt: "asc" }],
      })
    : [];

  const integrity = events.every((event) => event.actorId !== null) && verifyAuditChain(chainEvents);

  return NextResponse.json({
    integrity: integrity ? "valid" : "invalid",
    total: events.length,
    events,
  });
}
