import { NextResponse } from "next/server";
import { Prisma, JurisdictionCode } from "@prisma/client";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { requireAppUser } from "@/lib/auth/require-app-user";
import { appendAuditEvent } from "@/lib/audit/append-event";
import { isCurrencyAmount } from "@/lib/domain/money";

export const runtime = "nodejs";

const schema = z.object({
  fullName: z.string().trim().min(2).max(120),
  structureName: z.string().trim().min(2).max(120),
  jurisdiction: z.nativeEnum(JurisdictionCode),
  positionValue: z.number().finite().nonnegative().max(1_000_000_000_000).refine(isCurrencyAmount, "Informe o valor com no máximo duas casas decimais.").default(0),
});

export async function GET() {
  const user = await requireAppUser();
  if (!user) return NextResponse.json({ error: "Não autenticado." }, { status: 401 });

  const holder = await prisma.holder.findUnique({ where: { userId: user.id } });
  return NextResponse.json({ holder });
}

export async function POST(request: Request) {
  const user = await requireAppUser();
  if (!user) return NextResponse.json({ error: "Não autenticado." }, { status: 401 });

  const body = await request.json().catch(() => null);
  const parsed = schema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: "Dados inválidos.", details: parsed.error.flatten() }, { status: 400 });
  }

  const existing = await prisma.holder.findUnique({ where: { userId: user.id } });
  if (existing) {
    return NextResponse.json({ error: "Já existe uma estrutura vinculada a esta conta.", holder: existing }, { status: 409 });
  }

  try {
    const holder = await prisma.$transaction(async (tx) => {
      const created = await tx.holder.create({
        data: {
          userId: user.id,
          fullName: parsed.data.fullName,
          structureName: parsed.data.structureName,
          jurisdiction: parsed.data.jurisdiction,
          positionValue: new Prisma.Decimal(parsed.data.positionValue),
        },
      });

      await appendAuditEvent(tx, {
        actorId: user.id,
        action: "HOLDER_PROFILE_CREATED",
        ruleVersion: "LEGADO-HOLDER-1",
        payload: {
          holderId: created.id,
          jurisdiction: created.jurisdiction,
          structureName: created.structureName,
        } as Prisma.InputJsonObject,
      });

      return created;
    });

    return NextResponse.json({ holder }, { status: 201 });
  } catch (error) {
    console.error("[holder.create] failed", {
      errorName: error instanceof Error ? error.name : "UnknownError",
      errorCode: error instanceof Prisma.PrismaClientKnownRequestError ? error.code : undefined,
      message: error instanceof Error ? error.message : String(error),
    });
    if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2002") {
      return NextResponse.json({ error: "A estrutura já foi criada para esta conta." }, { status: 409 });
    }
    return NextResponse.json({ error: "Não foi possível criar a estrutura agora." }, { status: 500 });
  }
}
