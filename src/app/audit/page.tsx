import Link from "next/link";
import { redirect } from "next/navigation";
import { auth } from "@/lib/auth/server";
import { ensureAppUser } from "@/lib/auth/current-user";
import { prisma } from "@/lib/prisma";
import { verifyAuditChain } from "@/lib/domain/audit";

export const dynamic = "force-dynamic";

export default async function AuditPage() {
  const { data: session } = await auth.getSession();
  if (!session?.user) redirect("/auth/sign-in");

  const user = await ensureAppUser(session.user);
  const holder = await prisma.holder.findUnique({ where: { userId: user.id } });
  if (!holder) redirect("/setup");

  const cases = await prisma.successionCase.findMany({
    where: { holderId: holder.id },
    select: { id: true },
  });
  const caseIds = cases.map((item) => item.id);
  const relatedEvents = await prisma.auditEvent.findMany({
    where: {
      OR: [
        { actorId: user.id, caseId: null },
        ...(caseIds.length > 0 ? [{ caseId: { in: caseIds } }] : []),
      ],
    },
    orderBy: [{ createdAt: "desc" }],
    include: { actor: { select: { name: true } } },
  });

  const actorIds = [...new Set(relatedEvents.map((event) => event.actorId).filter((id): id is string => Boolean(id)))];
  const chainEvents = actorIds.length > 0
    ? await prisma.auditEvent.findMany({
        where: { actorId: { in: actorIds } },
        orderBy: [{ actorId: "asc" }, { createdAt: "asc" }],
      })
    : [];

  const integrityValid = relatedEvents.every((event) => event.actorId !== null) && verifyAuditChain(chainEvents);

  return (
    <main className="auth-shell">
      <section className="auth-card auth-card-wide">
        <div className="auth-brand">
          <span className="auth-brand-mark">L</span>
          <span>LEGADO</span>
        </div>
        <div className="auth-heading">
          <span className="eyebrow">RASTREABILIDADE</span>
          <h1>Trilha de auditoria</h1>
          <p>Eventos realizados por esta conta e eventos vinculados aos processos da sua estrutura.</p>
        </div>
        <section className="designation-current">
          <div className="designation-current-head">
            <div>
              <span className="eyebrow">VERIFICAÇÃO DA CADEIA</span>
              <h2>{integrityValid ? "Integridade verificada" : "Divergência detectada"}</h2>
            </div>
            <span className={integrityValid ? "designation-status" : "audit-invalid"}>
              {integrityValid ? "SHA-256 válido" : "Revisar cadeia"}
            </span>
          </div>
          <p className="workspace-muted">{relatedEvents.length} evento(s) relacionado(s) à estrutura. A verificação percorre a cadeia completa dos atores envolvidos, não apenas os eventos visíveis nesta página.</p>
        </section>

        {relatedEvents.length === 0 ? (
          <section className="designation-history">
            <strong>Nenhum evento registrado ainda.</strong>
          </section>
        ) : (
          <section className="audit-event-list">
            {relatedEvents.slice(0, 100).map((event) => (
              <article className="audit-event" key={event.id}>
                <div className="audit-event-main">
                  <strong>{event.action.replaceAll("_", " ")}</strong>
                  <span>{event.actor?.name ?? "Conta não identificada"} · {new Date(event.createdAt).toLocaleString("pt-BR")}</span>
                  <small>
                    {event.previousState ?? "INÍCIO"} {event.newState ? "→ " + event.newState : ""}
                    {event.ruleVersion ? " · " + event.ruleVersion : ""}
                  </small>
                </div>
                <code title={event.hash}>{event.hash.slice(0, 12)}…</code>
              </article>
            ))}
          </section>
        )}
        <p className="auth-footer"><Link href="/">Voltar ao painel</Link></p>
        <p className="auth-note">A cadeia de hashes ajuda a detectar alterações, mas não é armazenamento inviolável. Um administrador com acesso ao banco ainda poderia recalcular registros; checkpoints externos e armazenamento WORM serão necessários antes da produção.</p>
      </section>
    </main>
  );
}
