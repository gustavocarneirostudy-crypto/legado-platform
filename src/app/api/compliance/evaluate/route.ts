import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { requireAppUser } from "@/lib/auth/require-app-user";
import { evaluateCompliance } from "@/lib/domain/rules";
import { jurisdictionRulesSchema } from "@/lib/domain/rule-schema";

export const runtime = "nodejs";

const schema = z.object({
  structureJurisdiction: z.enum(["AURORA", "BOREAL"]),
  beneficiaryJurisdiction: z.enum(["AURORA", "BOREAL"]),
  beneficiaryAge: z.number().int().min(0).max(130),
  documents: z.object({
    deathCertificate: z.boolean(),
    identity: z.boolean(),
    relationship: z.boolean(),
    guardianOrCustodian: z.boolean(),
  }),
  confirmations: z.array(z.object({
    witnessId: z.string().min(1).max(128),
    confirmed: z.boolean(),
  })).max(100),
  contested: z.boolean(),
}).strict();

export async function POST(request: Request) {
  const user = await requireAppUser();
  if (!user) return NextResponse.json({ error: "Não autenticado." }, { status: 401 });

  const body = await request.json().catch(() => null);
  const parsed = schema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: "Dados inválidos.", details: parsed.error.flatten() }, { status: 400 });
  }

  const now = new Date();
  const findActiveRule = (code: "AURORA" | "BOREAL") => prisma.ruleVersion.findFirst({
    where: {
      jurisdiction: { code },
      effectiveAt: { lte: now },
      OR: [{ expiresAt: null }, { expiresAt: { gt: now } }],
    },
    orderBy: { effectiveAt: "desc" },
  });

  const [structureVersion, beneficiaryVersion] = await Promise.all([
    findActiveRule(parsed.data.structureJurisdiction),
    findActiveRule(parsed.data.beneficiaryJurisdiction),
  ]);

  if (!structureVersion || !beneficiaryVersion) {
    return NextResponse.json({ error: "Não há uma versão de regras vigente para uma das jurisdições." }, { status: 503 });
  }

  const structureRules = jurisdictionRulesSchema.safeParse(structureVersion.rules);
  const beneficiaryRules = jurisdictionRulesSchema.safeParse(beneficiaryVersion.rules);
  if (!structureRules.success || !beneficiaryRules.success) {
    return NextResponse.json({ error: "A configuração de regras vigente é inválida e precisa ser revisada." }, { status: 503 });
  }

  // No analyst authorization workflow is available yet. A caller cannot self-approve.
  const opinion = evaluateCompliance({
    ...parsed.data,
    analystApproved: false,
    approvedCustodian: false,
  }, {
    structure: { version: structureVersion.version, rules: structureRules.data },
    beneficiary: { version: beneficiaryVersion.version, rules: beneficiaryRules.data },
  });

  return NextResponse.json({
    disclaimer: "Simulação sem efeito jurídico. Documentos e confirmações informados pelo cliente não foram verificados e não podem aprovar uma transferência real.",
    simulationOnly: true,
    persisted: false,
    evaluatedAt: now.toISOString(),
    opinion,
  });
}
