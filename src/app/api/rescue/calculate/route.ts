import { NextResponse } from "next/server";
import { z } from "zod";
import { calculateRescue, getPenaltyRate } from "@/lib/domain/money";

const schema = z.object({
  jurisdiction: z.enum(["AURORA", "BOREAL"]),
  grossAmount: z.number().finite().nonnegative(),
  monthsHeld: z.number().int().nonnegative(),
  matured: z.boolean().optional().default(false),
});

export async function POST(request: Request) {
  const body = await request.json().catch(() => null);
  const parsed = schema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: "Dados inválidos", details: parsed.error.flatten() }, { status: 400 });
  }
  const penaltyRate = getPenaltyRate(parsed.data.jurisdiction, parsed.data.monthsHeld, parsed.data.matured);
  return NextResponse.json({
    disclaimer: "Cálculo demonstrativo com taxas fictícias. Não representa produto ou taxa real.",
    ...calculateRescue(parsed.data.grossAmount, penaltyRate),
  });
}
