import Link from "next/link";
import { Bug, AlertTriangle, CircleDot, CheckCircle2, Search, Filter, X, ChevronDown, KanbanSquare, Table2, FlaskConical } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { EmptyState } from "@/components/ui/empty-state";
import { FormSelect } from "@/components/shared/form-select";
import { listBugs, getBugQaDashboard, getBugsEvolution, type BugSort } from "@/modules/bugs/service";
import { listWorkflowStages } from "@/modules/workflows/service";
import { listReleases } from "@/modules/releases/service";
import { listProjects } from "@/modules/projects/service";
import { listUsers } from "@/lib/users";
import { formatDate } from "@/lib/dates";
import { SEVERITY_LABELS, PRIORITY_LABELS, PriorityBadge, SeverityBadge, StatusBadge } from "@/components/bugs/bug-badges";
import { BUG_PRIORITY_LABELS, BUG_STATUS_LABELS } from "@/lib/bugs";
import { BugInlineUpdate } from "@/components/bugs/bug-inline-update";
import { BugCreateButton } from "@/components/bugs/bug-create-button";
import { BugKanban } from "@/components/bugs/bug-kanban";
import { BugsEvolutionChart } from "@/components/dashboard/bugs-evolution-lazy";




const SORTS: { value: BugSort; label: string }[] = [
  { value: "created_desc", label: "Data de criação (recente)" },
  { value: "created_asc", label: "Data de criação (antiga)" },
  { value: "priority", label: "Prioridade" },
  { value: "severity", label: "Severidade" },
  { value: "updated_desc", label: "Mais recentemente atualizados" },
  { value: "updated_asc", label: "Mais antigos (atualização)" },
  { value: "reopened", label: "Mais reaberturas" },
  { value: "status", label: "Status" },
];


const REQUIRED_STATUS_OPTIONS = [
  "ABERTO", "EM_ANALISE", "EM_DESENVOLVIMENTO", "CORRIGIDO", "AGUARDANDO_RETESTE", "REPROVADO", "FECHADO",
  "BACKLOG", "A_FAZER", "EM_ANDAMENTO", "EM_REVISAO", "CONCLUIDA", "CANCELADA",
].map((k) => [k, BUG_STATUS_LABELS[k] ?? k] as const);

const PRIORITY_OPTIONS = [...Object.entries(PRIORITY_LABELS).filter(([k]) => k === "URGENTE" || k === "ALTA" || k === "MEDIA" || k === "BAIXA"), ["CRITICA", "Crítica"] as const];

export default async function BugsPage({ searchParams }: { searchParams: Promise<Record<string, string | undefined>> }) {
  const sp = await searchParams;
  const from = sp.from ? new Date(sp.from) : undefined;
  const to = sp.to ? new Date(`${sp.to}T23:59:59`) : undefined;
  const sort = (SORTS.some((s) => s.value === sp.sort) ? sp.sort : "created_desc") as BugSort;
  const view = sp.view === "kanban" ? "kanban" : "table";

  const [bugs, qaDashboard, evolution, releases, projects, users] = await Promise.all([
    listBugs({ severity: sp.severity, status: sp.status, projectId: sp.projectId, assigneeId: sp.assigneeId, priority: sp.priority, versionId: sp.versionId, q: sp.q, from, to, sort, openOnly: sp.openOnly === "1", overdue: sp.overdue === "1" }),
    getBugQaDashboard(),
    getBugsEvolution(30),
    listReleases(),
    listProjects(),
    listUsers().catch(() => []),
  ]);

  const hasActiveFilters = Boolean(sp.q || sp.severity || sp.status || sp.projectId || sp.assigneeId || sp.priority || sp.versionId || sp.from || sp.to || sp.openOnly || sp.overdue);
  const filtered = hasActiveFilters;
  const projectLabel = (id?: string) => projects.find((p) => p.id === id)?.name ?? id ?? null;

  const workflowStages = sp.projectId
    ? await listWorkflowStages({ projectId: sp.projectId, entityType: "DEMAND" }).catch(() => [])
    : await listWorkflowStages({ entityType: "DEMAND" }).catch(() => []);
  const stagesForKanban = workflowStages.length ? workflowStages.map(({ stage }) => ({ id: stage.id, name: stage.name, color: stage.color, isFinal: stage.isFinal })) : undefined;
  const kanbanBugs = bugs.map(({ demand, project, assignee, bugStatus }) => ({
    id: demand.id,
    title: demand.title,
    status: bugStatus,
    severity: demand.severity,
    priority: demand.priority,
    projectName: project?.name ?? null,
    assigneeName: assignee?.name ?? null,
    createdAt: demand.createdAt,
    workflowStageId: demand.workflowStageId ?? null,
  }));

  const versionName = (vid?: string | null) => releases.find((r) => r.version.id === vid)?.version.name ?? null;

  return (
    <div className="space-y-5">
      {/* 1. Cabeçalho */}
      <header className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <div className="flex items-center gap-2"><span className="flex size-9 items-center justify-center rounded-lg bg-primary/10 text-primary"><Bug className="size-5" /></span><h1 className="text-2xl font-semibold tracking-tight">Gestão de Bugs</h1></div>
          <p className="mt-1 text-sm text-muted-foreground">Registre, priorize, acompanhe e solucione problemas identificados em testes e uso dos projetos.</p>
        </div>
        <BugCreateButton projects={projects.map((p) => ({ id: p.id, name: p.name }))} users={users} />
      </header>

      {/* 2. Dashboard de QA */}
      <section className="grid grid-cols-2 gap-3 sm:grid-cols-4 xl:grid-cols-8" aria-label="Indicadores de QA">
        <Stat icon={<Bug className="size-4" />} value={qaDashboard.total} label="Total registrados" href="/bugs" />
        <Stat icon={<CircleDot className="size-4" />} value={qaDashboard.open} label="Bugs abertos" tint="orange" href="/bugs?openOnly=1" />
        <Stat icon={<FlaskConical className="size-4" />} value={qaDashboard.inDevelopment} label="Em desenvolvimento" tint="amber" href="/bugs?status=EM_DESENVOLVIMENTO" />
        <Stat icon={<CheckCircle2 className="size-4" />} value={qaDashboard.corrected} label="Corrigidos" tint="emerald" href="/bugs?status=CORRIGIDO" />
        <Stat icon={<CircleDot className="size-4" />} value={qaDashboard.awaitingRetest} label="Aguardando reteste" tint="amber" href="/bugs?status=AGUARDANDO_RETESTE" />
        <Stat icon={<AlertTriangle className="size-4" />} value={qaDashboard.reproved} label="Reprovados" tint="red" href="/bugs?status=REPROVADO" />
        <Stat icon={<AlertTriangle className="size-4" />} value={qaDashboard.critical} label="Bugs críticos" tint="red" href="/bugs?severity=CRITICAL&openOnly=1" />
        <Stat icon={<CheckCircle2 className="size-4" />} value={qaDashboard.resolutionRate === null ? "—" : `${qaDashboard.resolutionRate}%`} label="Taxa de resolução" tint="emerald" href="/bugs?status=FECHADO" />
      </section>

      {/* Evolution */}
      <div className="h-[300px]"><BugsEvolutionChart data={evolution} hasData={evolution.some((item) => item.created > 0 || item.resolved > 0)} /></div>

      {/* 3. Pesquisa e filtros */}
      <Card><CardContent className="space-y-3 pt-4">
        <form method="get" className="space-y-3">
          <input type="hidden" name="sort" value={sort} />
          <input type="hidden" name="view" value={view} />
          <div className="flex flex-wrap items-center gap-2">
            <div className="relative min-w-[200px] flex-1"><Search className="pointer-events-none absolute left-2.5 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" /><Input name="q" placeholder="Buscar título ou descrição" defaultValue={sp.q ?? ""} className="h-9 pl-8" aria-label="Pesquisar" /></div>
            <FormSelect name="severity" defaultValue={sp.severity ?? ""} ariaLabel="Severidade" triggerClassName="h-9" options={[{ value: "", label: "Severidade" }, ...Object.entries(SEVERITY_LABELS).map(([k, v]) => ({ value: k, label: v }))]} />
            <FormSelect name="status" defaultValue={sp.status ?? ""} ariaLabel="Status" triggerClassName="h-9" options={[{ value: "", label: "Status" }, ...REQUIRED_STATUS_OPTIONS.map(([k, v]) => ({ value: k, label: v }))]} />
            <FormSelect name="projectId" defaultValue={sp.projectId ?? ""} ariaLabel="Projeto" triggerClassName="h-9" options={[{ value: "", label: "Projeto" }, ...projects.map((p) => ({ value: p.id, label: p.name }))]} />
            <FormSelect name="assigneeId" defaultValue={sp.assigneeId ?? ""} ariaLabel="Responsável" triggerClassName="h-9" options={[{ value: "", label: "Responsável" }, ...users.map((u) => ({ value: u.id, label: u.name }))]} />
            <FormSelect name="priority" defaultValue={sp.priority ?? ""} ariaLabel="Prioridade" triggerClassName="h-9" options={[{ value: "", label: "Prioridade" }, ...PRIORITY_OPTIONS.map(([k, v]) => ({ value: k, label: v }))]} />
            <Button type="submit" variant="secondary" size="sm"><Filter className="size-4" /> Filtrar</Button>
            {hasActiveFilters && <Button variant="ghost" size="sm" render={<Link href={`/bugs?view=${view}`} />}><X className="size-4" /> Limpar</Button>}
          </div>
          <details className="group">
            <summary className="flex cursor-pointer list-none items-center gap-1.5 text-xs font-medium text-muted-foreground hover:text-foreground"><ChevronDown className="size-3.5 transition-transform group-open:rotate-180" /> Filtros avançados</summary>
            <div className="mt-2 flex flex-wrap items-center gap-2">
              <FormSelect name="versionId" defaultValue={sp.versionId ?? ""} ariaLabel="Versão" triggerClassName="h-9" options={[{ value: "", label: "Versão" }, ...releases.map((r) => ({ value: r.version.id, label: r.version.name }))]} />
              <Input type="date" name="from" defaultValue={sp.from ?? ""} className="h-9 w-[150px] text-xs" aria-label="Atualização de" />
              <Input type="date" name="to" defaultValue={sp.to ?? ""} className="h-9 w-[150px] text-xs" aria-label="Atualização até" />
              <label className="flex items-center gap-1.5 text-xs text-muted-foreground"><input type="checkbox" name="openOnly" value="1" defaultChecked={sp.openOnly === "1"} /> Somente pendentes</label>
              <label className="flex items-center gap-1.5 text-xs text-muted-foreground"><input type="checkbox" name="overdue" value="1" defaultChecked={sp.overdue === "1"} /> Atrasados</label>
            </div>
          </details>
        </form>
        {hasActiveFilters && <div className="flex flex-wrap items-center gap-1.5 border-t border-border/50 pt-3 text-xs"><span className="text-muted-foreground">Filtros ativos:</span>{sp.q && <Chip label={`busca: ${sp.q}`} />}{sp.severity && <Chip label={`severidade: ${SEVERITY_LABELS[sp.severity] ?? sp.severity}`} />}{sp.status && <Chip label={`status: ${BUG_STATUS_LABELS[sp.status] ?? sp.status}`} />}{sp.projectId && <Chip label={`projeto: ${projectLabel(sp.projectId)}`} />}{sp.assigneeId && <Chip label={`responsável: ${users.find((u) => u.id === sp.assigneeId)?.name ?? sp.assigneeId}`} />}{sp.priority && <Chip label={`prioridade: ${BUG_PRIORITY_LABELS[sp.priority] ?? sp.priority}`} />}{sp.versionId && <Chip label={`versão: ${versionName(sp.versionId) ?? sp.versionId}`} />}{sp.from && <Chip label={`de ${sp.from}`} />}{sp.to && <Chip label={`até ${sp.to}`} />}{sp.openOnly === "1" && <Chip label="somente pendentes" />}{sp.overdue === "1" && <Chip label="atrasados" />}</div>}
      </CardContent></Card>

      {/* 4. Listagem / Kanban */}
      <Card><CardContent className="pt-4">
        <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
          <h2 className="flex items-center gap-2 text-base font-medium">Bugs <span className="text-sm text-muted-foreground">({bugs.length})</span></h2>
          <div className="flex flex-wrap items-center gap-2">
            <div className="flex items-center gap-1 rounded-lg border bg-muted/20 p-0.5" role="group" aria-label="Visualização">
              <Button type="button" size="sm" variant={view === "table" ? "default" : "ghost"} className="h-8 px-2.5" render={<Link href={`/bugs?${new URLSearchParams({ ...definedParams(sp), view: "table" }).toString()}`} />}><Table2 className="size-3.5" /> Tabela</Button>
              <Button type="button" size="sm" variant={view === "kanban" ? "default" : "ghost"} className="h-8 px-2.5" render={<Link href={`/bugs?${new URLSearchParams({ ...definedParams(sp), view: "kanban" }).toString()}`} />}><KanbanSquare className="size-3.5" /> Kanban</Button>
            </div>
            <form method="get" className="flex items-center gap-2"><HiddenFilters sp={sp} /><input type="hidden" name="view" value={view} /><label className="flex items-center gap-1.5 text-xs text-muted-foreground">Ordenar<FormSelect name="sort" defaultValue={sort} ariaLabel="Ordenar" triggerClassName="h-8 w-52 text-xs" options={SORTS} /></label><Button type="submit" size="sm" variant="ghost" className="h-8 px-2 text-xs">Aplicar</Button></form>
          </div>
        </div>

        {bugs.length === 0 ? (
          filtered ? (
            <EmptyState icon="search" title="Nenhum resultado" description="Nenhum bug corresponde à pesquisa ou filtros selecionados." action={<Button size="sm" variant="outline" render={<Link href={`/bugs?view=${view}`} />}>Limpar filtros</Button>} />
          ) : (
            <EmptyState icon="empty" title="Nenhum bug registrado" description="Registre um novo bug com + Novo bug ou identifique uma falha em QA > Executar." action={<BugCreateButton projects={projects.map((p) => ({ id: p.id, name: p.name }))} users={users} />} />
          )
        ) : view === "kanban" ? (
          <BugKanban bugs={kanbanBugs} stages={stagesForKanban} />
        ) : (
          <div className="overflow-x-auto rounded-lg border border-border/60"><Table>
            <TableHeader><TableRow className="hover:bg-transparent"><TableHead className="text-xs">Bug</TableHead><TableHead className="hidden text-xs md:table-cell">Projeto</TableHead><TableHead className="text-xs">Severidade</TableHead><TableHead className="text-xs">Prioridade</TableHead><TableHead className="text-xs">Status</TableHead><TableHead className="hidden text-xs md:table-cell">Responsável</TableHead><TableHead className="hidden text-xs md:table-cell">Criado</TableHead><TableHead className="hidden text-xs md:table-cell">Atualizado</TableHead><TableHead className="text-right text-xs">Ações</TableHead></TableRow></TableHeader>
            <TableBody>{bugs.map(({ demand, project, assignee, bugStatus }) => {
              return <TableRow key={demand.id}>
                <TableCell className="max-w-[280px]">
                  <Link href={`/bugs/${demand.id}`} className="font-medium hover:underline">{demand.title}</Link>
                  {demand.description && <p className="line-clamp-1 text-xs text-muted-foreground">{demand.description}</p>}
                </TableCell>
                <TableCell className="hidden max-w-[140px] truncate text-muted-foreground md:table-cell">{project?.name ?? "—"}</TableCell>
                <TableCell><SeverityBadge severity={demand.severity} /></TableCell>
                <TableCell><PriorityBadge priority={demand.priority} /></TableCell>
                <TableCell><StatusBadge status={bugStatus} /></TableCell>
                <TableCell className="hidden max-w-[120px] truncate text-muted-foreground md:table-cell">{assignee?.name ?? "—"}</TableCell>
                <TableCell className="hidden whitespace-nowrap text-xs text-muted-foreground md:table-cell">{formatDate(demand.createdAt)}</TableCell>
                <TableCell className="hidden whitespace-nowrap text-xs text-muted-foreground md:table-cell">{formatDate(demand.updatedAt)}</TableCell>
                <TableCell className="text-right"><BugInlineUpdate demand={demand} releases={releases} /></TableCell>
              </TableRow>;
            })}</TableBody>
          </Table></div>
        )}
      </CardContent></Card>
    </div>
  );
}

function definedParams(sp: Record<string, string | undefined>) { return Object.fromEntries(Object.entries(sp).filter(([, v]) => Boolean(v))) as Record<string, string>; }

function HiddenFilters({ sp }: { sp: Record<string, string | undefined> }) {
  const keys = ["q", "severity", "status", "projectId", "assigneeId", "priority", "versionId", "from", "to", "openOnly", "overdue"];
  return <>{keys.filter((k) => sp[k]).map((k) => <input key={k} type="hidden" name={k} value={sp[k]} />)}</>;
}

function Chip({ label }: { label: string }) { return <span className="rounded-md border border-border/60 bg-muted/40 px-1.5 py-0.5">{label}</span>; }

function Stat({ icon, value, label, tint = "primary", href }: { icon: React.ReactNode; value: number | string; label: string; tint?: string; href?: string }) {
  const tints: Record<string, string> = { primary: "bg-primary/10 text-primary", red: "bg-red-500/10 text-red-600 dark:text-red-400", orange: "bg-orange-500/10 text-orange-600 dark:text-orange-400", amber: "bg-amber-500/10 text-amber-600 dark:text-amber-400", emerald: "bg-emerald-500/10 text-emerald-600 dark:text-emerald-400", muted: "bg-muted text-muted-foreground" };
  const body = (<CardContent className="flex items-center gap-3 p-3"><span className={`flex size-8 shrink-0 items-center justify-center rounded-lg ${tints[tint] ?? tints.primary}`}>{icon}</span><div className="min-w-0"><p className="text-xl font-semibold leading-none tabular-nums">{value}</p><p className="mt-1 truncate text-[11px] font-medium text-muted-foreground">{label}</p></div></CardContent>);
  const inner = href ? <Link href={href} className="block transition-shadow hover:ring-1 hover:ring-border">{body}</Link> : body;
  return <Card className="transition-shadow">{inner}</Card>;
}
