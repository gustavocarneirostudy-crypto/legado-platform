import { NextResponse } from "next/server";
import { z } from "zod";
import { validateDesignationAllocations } from "@/lib/domain/designations";

const schema = z.object({
  allocations: z.array(z.object({
    beneficiaryId: z.string().trim().min(1),
    percentage: z.number().finite(),
  })).max(100),
});

export async function POST(request: Request) {
  const body = await request.json().catch(() => null);
  const parsed = schema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: "Dados inválidos", details: parsed.error.flatten() }, { status: 400 });
  }
  const result = validateDesignationAllocations(parsed.data.allocations);
  return NextResponse.json(result, { status: result.valid ? 200 : 422 });
}
