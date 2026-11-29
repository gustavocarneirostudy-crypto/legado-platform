import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { requireAppUser } from "@/lib/auth/require-app-user";
import { appendAuditEvent } from "@/lib/audit/append-event";
import { acquireAdvisoryTransactionLock } from "@/lib/db/advisory-lock";

export const runtime = "nodejs";

class ActiveWitnessAlreadyExistsError extends Error {}

const schema = z.object({
  name: z.string().trim().min(2).max(120),
  email: z.string().trim().email().max(256),
});

export async function GET() {
  const user = await requireAppUser();
  if (!user) return NextResponse.json({ error: "Não autenticado." }, { status: 401 });

  const holder = await prisma.holder.findUnique({ where: { userId: user.id } });
  if (!holder) return NextResponse.json({ error: "Cadastre primeiro a estrutura do titular." }, { status: 409 });

  const witnesses = await prisma.trustedWitness.findMany({
    where: { holderId: holder.id },
    orderBy: [{ active: "desc" }, { name: "asc" }],
    select: { id: true, name: true, email: true, active: true },
  });

  return NextResponse.json({ witnesses });
}

export async function POST(request: Request) {
  const user = await requireAppUser();
  if (!user) return NextResponse.json({ error: "Não autenticado." }, { status: 401 });

  const holder = await prisma.holder.findUnique({ where: { userId: user.id } });
  if (!holder) return NextResponse.json({ error: "Cadastre primeiro a estrutura do titular." }, { status: 409 });

  const body = await request.json().catch(() => null);
  const parsed = schema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: "Informe nome e e-mail válidos." }, { status: 400 });
  }

  const email = parsed.data.email.trim().toLowerCase();
  if (email === user.email) {
    return NextResponse.json({ error: "Para preservar a independência, o titular não pode cadastrar a própria conta como testemunha." }, { status: 422 });
  }

  try {
    const witness = await prisma.$transaction(async (tx) => {
      await acquireAdvisoryTransactionLock(tx, "holder", holder.id);

      const existing = await tx.trustedWitness.findUnique({
        where: { holderId_email: { holderId: holder.id, email } },
      });
      if (existing?.active) throw new ActiveWitnessAlreadyExistsError();

      const saved = existing
        ? await tx.trustedWitness.update({
            where: { id: existing.id },
            data: { name: parsed.data.name.trim(), active: true },
          })
        : await tx.trustedWitness.create({
            data: {
              holderId: holder.id,
              name: parsed.data.name.trim(),
              email,
              active: true,
            },
          });

      await appendAuditEvent(tx, {
        actorId: user.id,
        action: "TRUSTED_WITNESS_ACTIVATED",
        ruleVersion: "LEGADO-WITNESS-1",
        payload: { holderId: holder.id, witnessId: saved.id },
      });

      return saved;
    });

    return NextResponse.json({
      witness: { id: witness.id, name: witness.name, email: witness.email, active: witness.active },
    }, { status: 201 });
  } catch (error) {
    if (error instanceof ActiveWitnessAlreadyExistsError) {
      return NextResponse.json({ error: "Este e-mail já está cadastrado como testemunha ativa." }, { status: 409 });
    }
    return NextResponse.json({ error: "Não foi possível cadastrar a testemunha." }, { status: 500 });
  }
}
