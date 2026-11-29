import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireAppUser } from "@/lib/auth/require-app-user";
import { appendAuditEvent } from "@/lib/audit/append-event";
import { acquireAdvisoryTransactionLock } from "@/lib/db/advisory-lock";

export const runtime = "nodejs";

export async function DELETE(
  _request: Request,
  context: { params: Promise<{ witnessId: string }> },
) {
  const user = await requireAppUser();
  if (!user) return NextResponse.json({ error: "Não autenticado." }, { status: 401 });

  const holder = await prisma.holder.findUnique({ where: { userId: user.id } });
  if (!holder) return NextResponse.json({ error: "Cadastre primeiro a estrutura do titular." }, { status: 409 });

  const { witnessId } = await context.params;

  try {
    const deactivated = await prisma.$transaction(async (tx) => {
      await acquireAdvisoryTransactionLock(tx, "holder", holder.id);
      const result = await tx.trustedWitness.updateMany({
        where: { id: witnessId, holderId: holder.id, active: true },
        data: { active: false },
      });
      if (result.count === 0) return false;

      await appendAuditEvent(tx, {
        actorId: user.id,
        action: "TRUSTED_WITNESS_DEACTIVATED",
        ruleVersion: "LEGADO-WITNESS-1",
        payload: { holderId: holder.id, witnessId },
      });
      return true;
    });

    if (!deactivated) {
      return NextResponse.json({ error: "Testemunha não encontrada ou já desativada." }, { status: 404 });
    }
    return NextResponse.json({ ok: true });
  } catch {
    return NextResponse.json({ error: "Não foi possível desativar a testemunha." }, { status: 500 });
  }
}
