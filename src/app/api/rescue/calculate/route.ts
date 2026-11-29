import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { requireAppUser } from "@/lib/auth/require-app-user";
import { calculateRescue, getPenaltyRateFromSchedule, isCurrencyAmount } from "@/lib/domain/money";
import { jurisdictionRulesSchema } from "@/lib/domain/rule-schema";

export const runtime = "nodejs";

const schema = z.object({
  jurisdiction: z.enum(["AURORA", "BOREAL"]),
  grossAmount: z.number().finite().nonnegative().max(1_000_000_000_000).refine(isCurrencyAmount, "Informe o valor bruto com no máximo duas casas decimais."),
  monthsHeld: z.number().int().nonnegative().max(1200),
  matured: z.boolean().optional().default(false),
});

export async function POST(request: Request) {
  const user = await requireAppUser();
  if (!user) return NextResponse.json({ error: "Não autenticado." }, { status: 401 });

  const body = await request.json().catch(() => null);
  const parsed = schema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: "Dados inválidos.", details: parsed.error.flatten() }, { status: 400 });
  }

  const now = new Date();
  const ruleVersion = await prisma.ruleVersion.findFirst({
    where: {
      jurisdiction: { code: parsed.data.jurisdiction },
      effectiveAt: { lte: now },
      OR: [{ expiresAt: null }, { expiresAt: { gt: now } }],
    },
    orderBy: { effectiveAt: "desc" },
  });

  if (!ruleVersion) {
    return NextResponse.json({ error: "Não há uma versão de regras vigente para esta jurisdição." }, { status: 503 });
  }

  const parsedRules = jurisdictionRulesSchema.safeParse(ruleVersion.rules);
  if (!parsedRules.success || !parsedRules.data.rescuePenalty) {
    return NextResponse.json({ error: "A tabela de penalidades desta jurisdição não está configurada corretamente." }, { status: 503 });
  }

  const penaltyRate = getPenaltyRateFromSchedule(
    parsedRules.data.rescuePenalty,
    parsed.data.monthsHeld,
    parsed.data.matured,
  );

  return NextResponse.json({
    disclaimer: "Simulação sem efeito jurídico ou financeiro. O valor e a condição de vencimento são informados pelo usuário e não são conferidos com um custodiante.",
    simulationOnly: true,
    persisted: false,
    jurisdiction: parsed.data.jurisdiction,
    ruleVersion: ruleVersion.version,
    evaluatedAt: now.toISOString(),
    ...calculateRescue(parsed.data.grossAmount, penaltyRate),
  });
}
