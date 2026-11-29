import { get } from "@vercel/blob";
import { NextResponse } from "next/server";
import { auth } from "@/lib/auth/server";
import { ensureAppUser } from "@/lib/auth/current-user";
import { appendAuditEvent } from "@/lib/audit/append-event";
import { prisma } from "@/lib/prisma";
import { isPrivateEvidenceStorageConfigured } from "@/lib/storage/vercel-blob";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

type RouteContext = { params: Promise<{ evidenceId: string }> };

export async function GET(request: Request, context: RouteContext) {
  const { data: session } = await auth.getSession();
  if (!session?.user) {
    return NextResponse.json({ error: "Não autenticado." }, { status: 401 });
  }

  const sessionUser = session.user as typeof session.user & { emailVerified?: boolean };
  if (sessionUser.emailVerified !== true) {
    return NextResponse.json({ error: "Confirme seu e-mail." }, { status: 403 });
  }

  const user = await ensureAppUser(session.user);
  if (user.role !== "ANALYST") {
    return NextResponse.json({ error: "Acesso restrito a analistas." }, { status: 403 });
  }

  if (!isPrivateEvidenceStorageConfigured(request)) {
    return NextResponse.json({ error: "Armazenamento privado não configurado." }, { status: 503 });
  }

  const { evidenceId } = await context.params;
  const evidence = await prisma.evidence.findFirst({
    where: {
      id: evidenceId,
      status: { in: ["PENDING_REVIEW", "VERIFIED"] },
      scanStatus: "CLEAN",
      storageProvider: "VERCEL_BLOB",
      claim: { case: { status: { not: "CLOSED" } } },
    },
    select: {
      id: true,
      claimId: true,
      storageRef: true,
      contentType: true,
      sizeBytes: true,
      status: true,
      claim: { select: { caseId: true } },
    },
  });

  if (!evidence || !evidence.storageRef || !evidence.contentType) {
    return NextResponse.json({ error: "Documento não disponível para revisão." }, { status: 404 });
  }

  await prisma.$transaction((tx) => appendAuditEvent(tx, {
    actorId: user.id,
    caseId: evidence.claim.caseId,
    action: "EVIDENCE_VIEWED",
    previousState: evidence.status,
    newState: evidence.status,
    ruleVersion: "LEGADO-EVIDENCE-REVIEW-1",
    payload: {
      evidenceId: evidence.id,
      claimId: evidence.claimId,
      access: "ANALYST_PREVIEW",
    },
  }));

  try {
    const result = await get(evidence.storageRef, { access: "private", useCache: false });
    if (
      !result ||
      result.statusCode !== 200 ||
      !result.stream ||
      result.blob.contentType !== evidence.contentType ||
      (evidence.sizeBytes !== null && result.blob.size !== evidence.sizeBytes)
    ) {
      return NextResponse.json({ error: "O arquivo privado não corresponde ao registro." }, { status: 409 });
    }

    const extension = evidence.contentType === "application/pdf"
      ? "pdf"
      : evidence.contentType === "image/jpeg"
        ? "jpg"
        : "png";

    return new NextResponse(result.stream, {
      headers: {
        "Content-Type": evidence.contentType,
        "Content-Disposition": 'inline; filename="documento-' + evidence.id.slice(0, 8) + "." + extension + '"',
        "Content-Length": String(evidence.sizeBytes ?? result.blob.size ?? 0),
        "Cache-Control": "private, no-store, max-age=0",
        "Pragma": "no-cache",
        "X-Content-Type-Options": "nosniff",
        "X-Frame-Options": "DENY",
        "Cross-Origin-Resource-Policy": "same-origin",
        "Referrer-Policy": "no-referrer",
        "Content-Security-Policy": "sandbox; default-src 'none';",
      },
    });
  } catch {
    return NextResponse.json({ error: "Não foi possível recuperar o arquivo privado." }, { status: 503 });
  }
}
