import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft, FolderKanban, Tag, Calendar, Clock, History , GitBranch, RotateCcw, FlaskConical, FileText, ExternalLink } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { getBug } from "@/modules/bugs/service";
import { listReleases } from "@/modules/releases/service";
import { formatDate, formatDateTime } from "@/lib/dates";
import { SeverityBadge, StatusBadge, STATUS_LABELS } from "@/components/bugs/bug-badges";

const QA_RESULT_LABELS: Record<string, string> = { APROVADO: "Aprovado", REPROVADO: "Reprovado", BLOQUEADO: "Bloqueado" };

function actionLabel(action: string, toStatus?: string | null) {
  if (action === "REOPENED") return "Reabertura";
  if (action === "UPDATED") return toStatus ? `Status → ${STATUS_LABELS[toStatus] ?? toStatus}` : "Atualização";
  return action;
}

export default async function BugDetailPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const [data, releases] = await Promise.all([getBug(id), listReleases()]);
  if (!data) notFound();
  const { demand, project, history, origins } = data;
  const versionName = (vid?: string | null) => releases.find((r) => r.version.id === vid)?.version.name ?? null;
  const version = versionName(demand.versionId);
  const reopened = demand.reopenedCount > 0;

  return (
    <div className="mx-auto max-w-3xl space-y-5">
      <div><Button variant="ghost" size="sm" render={<Link href="/bugs" />} className="px-2 text-muted-foreground"><ArrowLeft className="size-4" /> Voltar</Button></div>

      <header className="space-y-3">
        <div className="flex items-start justify-between gap-4">
          <h1 className="text-2xl font-semibold tracking-tight">{demand.title}</h1>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <SeverityBadge severity={demand.severity} />
          <StatusBadge status={demand.status} />
          {reopened && <Badge variant="outline" className="gap-1 border-red-500/30 bg-red-500/10 text-red-600 dark:text-red-400"><RotateCcw className="size-3" /> Reaberto {demand.reopenedCount}×</Badge>}
          {version && <Badge variant="secondary" className="gap-1"><GitBranch className="size-3" />{version}</Badge>}
        </div>
        <div className="flex flex-wrap items-center gap-x-4 gap-y-1.5 text-xs text-muted-foreground">
          {project ? <Link href={`/projects/${project.id}`} className="inline-flex items-center gap-1 hover:underline"><FolderKanban className="size-3.5" />{project.name}</Link> : <span className="inline-flex items-center gap-1"><FolderKanban className="size-3.5" />Sem projeto</span>}
          <span className="inline-flex items-center gap-1"><Calendar className="size-3.5" />Criado {formatDate(demand.createdAt)}</span>
          <span className="inline-flex items-center gap-1"><Clock className="size-3.5" />Atualizado {formatDateTime(demand.updatedAt)}</span>
          {demand.resolvedAt && <span className="inline-flex items-center gap-1"><Tag className="size-3.5" />Resolvido {formatDateTime(demand.resolvedAt)}</span>}
        </div>
        <div className="flex flex-wrap gap-2">
          <Button size="sm" variant="outline" render={<Link href={`/demands/${demand.id}`} />}><ExternalLink className="size-4" /> Abrir demanda</Button>
        </div>
      </header>

      {/* Informações principais */}
      <Card><CardHeader><CardTitle className="text-base">Informações principais</CardTitle></CardHeader><CardContent className="space-y-3 text-sm">
        <div><p className="text-xs font-medium uppercase tracking-wide text-muted-foreground">Descrição</p><p className="mt-1 whitespace-pre-wrap leading-6">{demand.description || "Sem descrição."}</p></div>
        {demand.acceptanceCriteria && <div><p className="text-xs font-medium uppercase tracking-wide text-muted-foreground">Critérios de aceite</p><p className="mt-1 whitespace-pre-wrap leading-6 text-muted-foreground">{demand.acceptanceCriteria}</p></div>}
        {demand.technicalNotes && <div><p className="text-xs font-medium uppercase tracking-wide text-muted-foreground">Notas técnicas</p><p className="mt-1 whitespace-pre-wrap leading-6 text-muted-foreground">{demand.technicalNotes}</p></div>}
        {demand.resolutionNotes && <div><p className="text-xs font-medium uppercase tracking-wide text-muted-foreground">Notas de resolução</p><p className="mt-1 whitespace-pre-wrap leading-6 text-muted-foreground">{demand.resolutionNotes}</p></div>}
        <div className="grid grid-cols-2 gap-3 pt-1 sm:grid-cols-4">
          <Meta label="Severidade" value={<SeverityBadge severity={demand.severity} />} />
          <Meta label="Status" value={<StatusBadge status={demand.status} />} />
          <Meta label="Versão" value={version ?? "—"} />
          <Meta label="Reaberturas" value={String(demand.reopenedCount)} />
        </div>
      </CardContent></Card>

      {/* Origem do problema (QA) */}
      <Card><CardHeader><CardTitle className="flex items-center gap-2 text-base"><FlaskConical className="size-4" /> Origem do problema</CardTitle></CardHeader><CardContent>
        {origins.length === 0 ? <p className="text-sm text-muted-foreground">Sem execuções de QA vinculadas.</p> : (
          <div className="space-y-2">
            {origins.map((o) => (
              <div key={o.id} className="rounded-lg border border-border/60 bg-muted/20 p-3 text-sm">
                <div className="flex flex-wrap items-center gap-2">
                  <Badge variant="outline" className="text-[11px]">{QA_RESULT_LABELS[o.result] ?? o.result}</Badge>
                  {o.planName && <span className="text-xs text-muted-foreground">Plano: <span className="text-foreground">{o.planName}</span></span>}
                  {o.caseName && <span className="text-xs text-muted-foreground">Caso: <span className="text-foreground">{o.caseName}</span></span>}
                  {o.isRetest && <Badge variant="secondary" className="text-[10px]">Reteste</Badge>}
                </div>
                <div className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-muted-foreground">
                  <span className="inline-flex items-center gap-1"><Clock className="size-3" />{formatDateTime(o.executedAt)}</span>
                  <span>Execução {o.id.slice(0, 8)}</span>
                  {o.testedVersion && <span className="inline-flex items-center gap-1"><GitBranch className="size-3" />{o.testedVersion}</span>}
                  {o.runId && <span>Rodada {o.runId.slice(0, 8)}</span>}
                </div>
                {o.observations && <p className="mt-1.5 whitespace-pre-wrap text-xs text-muted-foreground">{o.observations}</p>}
                <Link href={`/qa/cases/${o.caseId}/execute`} className="mt-2 inline-flex items-center gap-1 text-xs text-primary hover:underline"><FileText className="size-3" /> Ver execução QA</Link>
              </div>
            ))}
          </div>
        )}
      </CardContent></Card>

      {/* Histórico */}
      <Card><CardHeader><CardTitle className="flex items-center gap-2 text-base"><History className="size-4" /> Histórico ({history.length})</CardTitle></CardHeader><CardContent>
        {history.length === 0 ? <p className="text-sm text-muted-foreground">Sem eventos registrados.</p> : (
          <ol className="space-y-2">
            {history.map((h) => (
              <li key={h.id} className="flex gap-3 border-l-2 border-border pl-3 text-sm">
                <div className="flex-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="font-medium">{actionLabel(h.action, h.toStatus)}</span>
                    {h.fromStatus && h.toStatus && h.fromStatus !== h.toStatus && <span className="text-xs text-muted-foreground">{STATUS_LABELS[h.fromStatus] ?? h.fromStatus} → {STATUS_LABELS[h.toStatus] ?? h.toStatus}</span>}
                    {h.action === "REOPENED" && <Badge variant="outline" className="gap-1 border-red-500/30 bg-red-500/10 text-[10px] text-red-600 dark:text-red-400"><RotateCcw className="size-3" /> Reabertura</Badge>}
                  </div>
                  {h.note && <p className="mt-0.5 text-xs text-muted-foreground">{h.note}</p>}
                </div>
                <span className="shrink-0 text-xs text-muted-foreground">{formatDateTime(h.createdAt)}</span>
              </li>
            ))}
          </ol>
        )}
      </CardContent></Card>
    </div>
  );
}

function Meta({ label, value }: { label: string; value: React.ReactNode }) { return (<div><p className="text-[11px] font-medium uppercase tracking-wide text-muted-foreground">{label}</p><div className="mt-1">{value}</div></div>); }
