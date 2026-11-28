import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { transitionEvidence } from "@/lib/domain/evidence-lifecycle";
import { verifyEvidenceScannerSignature } from "@/lib/security/evidence-scanner-signature";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const MAX_BODY_BYTES = 8 * 1024;

const payloadSchema = z.object({
  eventId: z.string().uuid(),
  evidenceId: z.string().trim().min(1).max(64),
  leaseId: z.string().uuid(),
  scanner: z.string().regex(/^[a-zA-Z0-9._-]{1,80}$/),
  result: z.enum(["CLEAN", "INFECTED", "ERROR"]),
  sha256: z.string().regex(/^[a-f0-9]{64}$/i),
  scannedAt: z.string().datetime({ offset: true }),
}).strict();

type ScannerPayload = z.infer<typeof payloadSchema>;

async function readBodyWithLimit(request: Request): Promise<string | null> {
  const declaredLength = request.headers.get("content-length");
  if (declaredLength && Number(declaredLength) > MAX_BODY_BYTES) return null;

  const reader = request.body?.getReader();
  if (!reader) return "";

  const chunks: Uint8Array[] = [];
  let totalBytes = 0;
  try {
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      totalBytes += value.byteLength;
      if (totalBytes > MAX_BODY_BYTES) {
        await reader.cancel();
        return null;
      }
      chunks.push(value);
    }
  } finally {
    reader.releaseLock();
  }

  return Buffer.concat(chunks.map((chunk) => Buffer.from(chunk))).toString("utf8");
}

function sameEvent(
  existing: {
    evidenceId: string;
    leaseId: string;
    scanner: string;
    result: string;
    sha256: string;
    scannedAt: Date;
  },
  payload: ScannerPayload,
): boolean {
  return existing.evidenceId === payload.evidenceId &&
    existing.leaseId === payload.leaseId &&
    existing.scanner === payload.scanner &&
    existing.result === payload.result &&
    existing.sha256.toLowerCase() === payload.sha256.toLowerCase() &&
    existing.scannedAt.getTime() === new Date(payload.scannedAt).getTime();
}

export async function POST(request: Request) {
  const secret = process.env.EVIDENCE_SCANNER_WEBHOOK_SECRET;
  if (!secret || Buffer.byteLength(secret, "utf8") < 32) {
    return NextResponse.json({ error: "Scanner de evidências não configurado." }, { status: 503 });
  }

  const contentType = request.headers.get("content-type")?.split(";")[0].trim().toLowerCase();
  if (contentType !== "application/json") {
    return NextResponse.json({ error: "Content-Type inválido." }, { status: 415 });
  }

  const rawBody = await readBodyWithLimit(request);
  if (rawBody === null) {
    return NextResponse.json({ error: "Payload excede o limite permitido." }, { status: 413 });
  }

  const validSignature = verifyEvidenceScannerSignature({
    rawBody,
    timestamp: request.headers.get("x-legado-timestamp"),
    signature: request.headers.get("x-legado-signature"),
    secret,
  });
  if (!validSignature) {
    return NextResponse.json({ error: "Assinatura inválida ou expirada." }, { status: 401 });
  }

  let body: unknown;
  try {
    body = JSON.parse(rawBody);
  } catch {
    return NextResponse.json({ error: "JSON inválido." }, { status: 400 });
  }

  const parsed = payloadSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: "Evento de varredura inválido." }, { status: 400 });
  }

  const payload = parsed.data;
  const scannedAt = new Date(payload.scannedAt);
  const now = Date.now();
  if (scannedAt.getTime() > now + 5 * 60_000 || scannedAt.getTime() < now - 24 * 60 * 60_000) {
    return NextResponse.json({ error: "Data de varredura fora do intervalo permitido." }, { status: 400 });
  }

  try {
    const result = await prisma.$transaction(async (tx) => {
      const existingEvent = await tx.evidenceScanEvent.findUnique({
        where: { providerEventId: payload.eventId },
        select: {
          evidenceId: true,
          leaseId: true,
          scanner: true,
          result: true,
          sha256: true,
          scannedAt: true,
        },
      });

      if (existingEvent) {
        return sameEvent(existingEvent, payload)
          ? { kind: "DUPLICATE" as const }
          : { kind: "EVENT_ID_REUSED" as const };
      }

      const rows = await tx.$queryRawUnsafe<Array<{
        id: string;
        sha256: string;
        status: string;
        scanStatus: string;
        scanLeaseId: string | null;
        scanLeaseUntil: Date | null;
      }>>(
        'SELECT id, sha256, status::text AS status, "scanStatus"::text AS "scanStatus", ' +
        '"scanLeaseId", "scanLeaseUntil" ' +
        'FROM "Evidence" WHERE id = $1 FOR UPDATE',
        payload.evidenceId,
      );

      const evidence = rows[0];
      if (!evidence) return { kind: "NOT_FOUND" as const };
      if (
        evidence.scanLeaseId !== payload.leaseId ||
        !evidence.scanLeaseUntil ||
        evidence.scanLeaseUntil.getTime() <= now
      ) {
        return { kind: "LEASE_INVALID" as const };
      }
      if (evidence.sha256.toLowerCase() !== payload.sha256.toLowerCase()) {
        return { kind: "HASH_MISMATCH" as const };
      }

      const event = payload.result === "CLEAN"
        ? "MALWARE_SCAN_CLEAN"
        : payload.result === "INFECTED"
          ? "MALWARE_SCAN_INFECTED"
          : "MALWARE_SCAN_FAILED";

      let next: ReturnType<typeof transitionEvidence>;
      try {
        next = transitionEvidence({
          status: evidence.status as "QUARANTINED" | "PENDING_REVIEW" | "VERIFIED" | "REJECTED",
          scanStatus: evidence.scanStatus as "PENDING" | "CLEAN" | "INFECTED" | "ERROR",
        }, event, "SYSTEM_SCANNER");
      } catch {
        return { kind: "STATE_CONFLICT" as const };
      }

      await tx.evidenceScanEvent.create({
        data: {
          evidenceId: evidence.id,
          providerEventId: payload.eventId,
          leaseId: payload.leaseId,
          scanner: payload.scanner,
          result: payload.result,
          sha256: payload.sha256.toLowerCase(),
          scannedAt,
        },
      });

      await tx.evidence.update({
        where: { id: evidence.id },
        data: {
          status: next.status,
          scanStatus: next.scanStatus,
          scanCompletedAt: payload.result === "ERROR" ? null : scannedAt,
          scanLeaseId: null,
          scanLeaseUntil: null,
          verified: false,
          verifiedAt: null,
        },
      });

      return { kind: "ACCEPTED" as const, status: next.status, scanStatus: next.scanStatus };
    });

    if (result.kind === "NOT_FOUND") {
      return NextResponse.json({ error: "Evidência não localizada." }, { status: 404 });
    }
    if (result.kind === "HASH_MISMATCH") {
      return NextResponse.json({ error: "O hash do arquivo não corresponde ao registro." }, { status: 409 });
    }
    if (result.kind === "LEASE_INVALID") {
      return NextResponse.json({ error: "A reserva de varredura expirou ou foi substituída." }, { status: 409 });
    }
    if (result.kind === "STATE_CONFLICT" || result.kind === "EVENT_ID_REUSED") {
      return NextResponse.json({ error: "Evento incompatível com o estado atual da evidência." }, { status: 409 });
    }
    if (result.kind === "DUPLICATE") {
      return NextResponse.json({ ok: true, duplicate: true });
    }

    return NextResponse.json({
      ok: true,
      status: result.status,
      scanStatus: result.scanStatus,
    });
  } catch (error) {
    if (typeof error === "object" && error !== null && "code" in error && error.code === "P2002") {
      const existingEvent = await prisma.evidenceScanEvent.findUnique({
        where: { providerEventId: payload.eventId },
        select: {
          evidenceId: true,
          leaseId: true,
          scanner: true,
          result: true,
          sha256: true,
          scannedAt: true,
        },
      }).catch(() => null);
      if (existingEvent && sameEvent(existingEvent, payload)) {
        return NextResponse.json({ ok: true, duplicate: true });
      }
    }
    return NextResponse.json({ error: "Não foi possível processar o evento de varredura." }, { status: 500 });
  }
}
