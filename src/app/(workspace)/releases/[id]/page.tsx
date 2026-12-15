import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft, FolderKanban, Calendar, Clock, GitBranch, Pencil, Bug as BugIcon, CheckSquare, FlaskConical, BookOpen } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { getRelease } from "@/modules/releases/service";
import { listBugs } from "@/modules/bugs/service";
import { listProjects } from "@/modules/projects/service";
import { updateReleaseAction } from "@/modules/releases/actions";
import { db } from "@/lib/db/client";
import { qaExecutions } from "@/lib/db/schema";
import { eq } from "drizzle-orm";
import { formatDate, formatDateTime } from "@/lib/dates";
import { ReleaseStatusBadge, RELEASE_STATUS_LABELS } from "@/components/releases/release-badges";
import { ReleaseChecklist } from "@/components/releases/release-checklist";
import { ReleaseForm } from "@/components/releases/release-form";

export default async function ReleaseDetailPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const [data, projects, bugs, qaRows] = await Promise.all([
    getRelease(id),
    listProjects(),
    listBugs({ versionId: id }).catch(() => []),
    db.select({ id: qaExecutions.id, result: qaExecutions.result, executedAt: qaExecutions.executedAt, testedVersion: qaExecutions.testedVersion }).from(qaExecutions).where(eq(qaExecutions.projectVersionId, id)).limit(50).catch(() => []),
  ]);
  if (!data) notFound();
  const { version, project, checklist } = data;
  const done = checklist.filter((c) => c.done).length;
  const projectOptions = projects.map((p) => ({ id: p.id, name: p.name }));

  return (
    <div className="mx-auto max-w-5xl space-y-5">
      <div><Button variant="ghost" size="sm" render={<Link href="/releases" />} className="px-2 text-muted-foreground"><ArrowLeft className="size-4" /> Voltar</Button></div>

      <header className="space-y-3">
        <div className="flex items-start justify-between gap-4"><h1 className="text-2xl font-semibold tracking-tight">{version.number ? `${version.number} — ` : ""}{version.name}</h1><ReleaseStatusBadge status={version.status} /></div>
        <div className="flex flex-wrap items-center gap-x-4 gap-y-1.5 text-xs text-muted-foreground">
          {project ? <Link href={`/projects/${project.id}`} className="inline-flex items-center gap-1 hover:underline"><FolderKanban className="size-3.5" />{project.name}</Link> : <span className="inline-flex items-center gap-1"><FolderKanban className="size-3.5" />Sem projeto</span>}
          <span className="inline-flex items-center gap-1"><Calendar className="size-3.5" />Prevista {version.targetDate ? formatDate(version.targetDate) : "—"}</span>
          {version.releasedAt && <span className="inline-flex items-center gap-1"><CheckSquare className="size-3.5" />Lançada {formatDateTime(version.releasedAt)}</span>}
          {version.number && <span className="inline-flex items-center gap-1"><GitBranch className="size-3.5" />{version.number}</span>}
          <span className="inline-flex items-center gap-1"><Clock className="size-3.5" />Atualizada {formatDateTime(version.updatedAt)}</span>
          <span className="inline-flex items-center gap-1"><Clock className="size-3.5" />Criada {formatDate(version.createdAt)}</span>
        </div>
        <p className="text-xs text-muted-foreground">Status: {RELEASE_STATUS_LABELS[version.status] ?? version.status}</p>
      </header>

      {/* Informações principais */}
      <Card><CardHeader><CardTitle className="text-base">Informações principais</CardTitle></CardHeader><CardContent className="space-y-3 text-sm">
        {version.description ? <p className="whitespace-pre-wrap leading-6">{version.description}</p> : <p className="text-muted-foreground">Sem descrição.</p>}
        <div className="grid grid-cols-2 gap-3 pt-1 sm:grid-cols-4"><Meta label="Status" value={<ReleaseStatusBadge status={version.status} />} /><Meta label="Número" value={version.number ?? "—"} /><Meta label="Lançamento" value={version.targetDate ? formatDate(version.targetDate) : "—"} /><Meta label="Checklist" value={`${done}/${checklist.length}`} /></div>
      </CardContent></Card>

      {/* Checklist */}
      <Card><CardHeader><CardTitle className="text-base">Checklist da versão</CardTitle></CardHeader><CardContent><ReleaseChecklist versionId={version.id} items={checklist.map((c) => ({ id: c.id, title: c.title, done: c.done, position: c.position }))} /></CardContent></Card>

      {/* Changelog */}
      <Card><CardHeader><CardTitle className="text-base">Changelog</CardTitle></CardHeader><CardContent>{version.changelog ? <pre className="whitespace-pre-wrap font-sans text-sm leading-6">{version.changelog}</pre> : <p className="text-sm text-muted-foreground">Sem changelog.</p>}</CardContent></Card>

      {/* Changelog derivado dos vínculos (somente leitura) */}
      <Card><CardHeader><CardTitle className="text-base">Resumo gerado dos vínculos</CardTitle></CardHeader><CardContent>
        {(() => {
          const resolved = bugs.filter(({ bugStatus }) => bugStatus === "CORRIGIDO" || bugStatus === "FECHADO");
          const open = bugs.filter(({ bugStatus }) => bugStatus !== "CORRIGIDO" && bugStatus !== "FECHADO");
          const approved = qaRows.filter((r) => r.result === "APROVADO").length;
          const reproved = qaRows.filter((r) => r.result === "REPROVADO").length;
          const lines: string[] = [];
          if (resolved.length) lines.push(`Bugs corrigidos/fechados (${resolved.length}): ${resolved.map(({ demand }) => demand.title).join("; ")}`);
          if (open.length) lines.push(`Bugs ainda abertos (${open.length}): ${open.map(({ demand }) => demand.title).join("; ")}`);
          if (qaRows.length) lines.push(`Execuções de QA vinculadas: ${approved} aprovada(s), ${reproved} reprovada(s), ${qaRows.length} no total.`);
          lines.push(`Checklist da versão: ${done}/${checklist.length} item(ns) concluído(s).`);
          return (
            <div className="space-y-2">
              <pre className="whitespace-pre-wrap font-sans text-sm leading-6">{lines.join("\n")}</pre>
              <p className="text-[11px] text-muted-foreground">Gerado automaticamente a partir dos vínculos atuais (bugs e execuções QA desta versão). O changelog editável acima permanece a fonte oficial.</p>
            </div>
          );
        })()}
      </CardContent></Card>

      {/* Itens relacionados */}
      <Card><CardHeader><CardTitle className="flex items-center gap-2 text-base"><BookOpen className="size-4" /> Itens relacionados</CardTitle></CardHeader><CardContent className="space-y-4">
        {project && <RelatedBlock icon={<FolderKanban className="size-3.5" />} title="Projeto" count={1}><Link href={`/projects/${project.id}`} className="text-sm hover:underline">{project.name}</Link></RelatedBlock>}
        <RelatedBlock icon={<BugIcon className="size-3.5" />} title="Bugs" count={bugs.length}>{bugs.length === 0 ? <p className="text-xs text-muted-foreground">Nenhum bug vinculado.</p> : <ul className="space-y-1">{bugs.slice(0, 20).map(({ demand }) => <li key={demand.id} className="text-sm"><Link href={`/bugs/${demand.id}`} className="hover:underline">{demand.title}</Link></li>)}</ul>}</RelatedBlock>
        <RelatedBlock icon={<FlaskConical className="size-3.5" />} title="Execuções de QA" count={qaRows.length}>{qaRows.length === 0 ? <p className="text-xs text-muted-foreground">Nenhuma execução vinculada.</p> : <ul className="space-y-1">{qaRows.slice(0, 20).map((o) => <li key={o.id} className="text-xs text-muted-foreground">{o.result} · {formatDateTime(o.executedAt)}{o.testedVersion ? ` · ${o.testedVersion}` : ""}</li>)}</ul>}</RelatedBlock>
      </CardContent></Card>

      {/* Edição */}
      <Card><CardHeader><CardTitle className="flex items-center gap-2 text-base"><Pencil className="size-4" /> Editar versão</CardTitle></CardHeader><CardContent><ReleaseForm mode="edit" projects={projectOptions} action={updateReleaseAction} cancelHref={`/releases/${version.id}`} submitLabel="Salvar" version={{ id: version.id, name: version.name, number: version.number, status: version.status, targetDate: version.targetDate ? version.targetDate.toISOString() : null, description: version.description, changelog: version.changelog, projectId: version.projectId }} /></CardContent></Card>
    </div>
  );
}

function Meta({ label, value }: { label: string; value: React.ReactNode }) { return <div><p className="text-[11px] font-medium uppercase tracking-wide text-muted-foreground">{label}</p><div className="mt-1">{value}</div></div>; }
function RelatedBlock({ icon, title, count, children }: { icon: React.ReactNode; title: string; count: number; children: React.ReactNode }) { return <div><p className="mb-1 flex items-center gap-1.5 text-xs font-medium uppercase tracking-wide text-muted-foreground">{icon}{title} <Badge variant="secondary" className="text-[10px]">{count}</Badge></p><div>{children}</div></div>; }
