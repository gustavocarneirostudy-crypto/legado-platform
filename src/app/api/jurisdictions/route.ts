import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireAppUser } from "@/lib/auth/require-app-user";
import { jurisdictionRulesSchema } from "@/lib/domain/rule-schema";

export const runtime = "nodejs";

export async function GET() {
  const user = await requireAppUser();
  if (!user) return NextResponse.json({ error: "Não autenticado." }, { status: 401 });

  const now = new Date();
  const versions = await prisma.ruleVersion.findMany({
    where: {
      effectiveAt: { lte: now },
      OR: [{ expiresAt: null }, { expiresAt: { gt: now } }],
    },
    include: { jurisdiction: { select: { code: true, name: true } } },
    orderBy: [{ effectiveAt: "desc" }, { version: "desc" }],
  });

  const currentByJurisdiction = new Map<string, (typeof versions)[number]>();
  for (const version of versions) {
    if (!currentByJurisdiction.has(version.jurisdiction.code)) {
      currentByJurisdiction.set(version.jurisdiction.code, version);
    }
  }

  const jurisdictions = ["AURORA", "BOREAL"].map((code) => {
    const version = currentByJurisdiction.get(code);
    if (!version) return { code, available: false, reason: "Nenhuma regra vigente." };

    const parsed = jurisdictionRulesSchema.safeParse(version.rules);
    if (!parsed.success) {
      return { code, available: false, reason: "A versão de regras precisa ser revisada." };
    }

    return {
      code,
      name: version.jurisdiction.name,
      available: true,
      version: version.version,
      effectiveAt: version.effectiveAt,
      expiresAt: version.expiresAt,
      rules: parsed.data,
    };
  });

  return NextResponse.json({ evaluatedAt: now.toISOString(), jurisdictions });
}
