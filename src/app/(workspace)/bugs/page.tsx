import Link from "next/link";
import { Bug, AlertTriangle, CircleDot, CheckCircle2, RotateCcw, Search, Filter, X, ChevronDown } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { EmptyState } from "@/components/ui/empty-state";
import { listBugs, getBugSummary, type BugSort } from "@/modules/bugs/service";
import { updateBugAction } from "@/modules/bugs/actions";
import { listReleases } from "@/modules/releases/service";
import { listProjects } from "@/modules/projects/service";
import { formatDate } from "@/lib/dates";
import { TutorialHint } from "@/components/tutorial/tutorial-hint";
import { SeverityBadge, StatusBadge, SEVERITY_LABELS, STATUS_LABELS } from "@/components/bugs/bug-badges";

const SORTS: { value: BugSort; label: string }[] = [
  { value: "severity", label: "Maior severidade" },
  { value: "updated_desc", label: "Mais recentemente atualizados" },
  { value: "updated_asc", label: "Mais antigos (atualização)" },
  { value: "created_desc", label: "Mais recentes" },
  { value: "created_asc", label: "Mais antigos" },
  { value: "reopened", label: "Mais reaberturas" },
  { value: "status", label: "Status" },
];

const selectClass = "h-9 rounded-md border border-border/70 bg-background px-3 text-sm text-foreground shadow-sm transition-colors hover:border-border focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring";

export default async function BugsPage({ searchParams }: { searchParams: Promise<Record<string, string | undefined>> }) {
  const sp = await searchParams;
  const from = sp.from ? new Date(sp.from) : undefined;
  const to = sp.to ? new Date(`${sp.to}T23:59:59`) : undefined;
  const sort = (SORTS.some((s) => s.value === sp.sort) ? sp.sort : "severity") as BugSort;

  const [bugs, summary, releases, projects] = await Promise.all([
    listBugs({ severity: sp.severity, status: sp.status, projectId: sp.projectId, versionId: sp.versionId, q: sp.q, from, to, sort, openOnly: sp.openOnly === "1" }),
    getBugSummary(),
    listReleases(),
    listProjects(),
  ]);

  const open = summary.filter((s) => s.status !== "CONCLUIDA" && s.status !== "CANCELADA").reduce((a, s) => a + s.count, 0);
  const total = summary.reduce((a, s) => a + s.count, 0);
  const critical = summary.filter((s) => s.severity === "CRITICAL" && s.status !== "CONCLUIDA").reduce((a, s) => a + s.count, 0);
  const inProgress = summary.filter((s) => s.status === "EM_ANDAMENTO").reduce((a, s) => a + s.count, 0);
  const resolved = summary.filter((s) => s.status === "CONCLUIDA").reduce((a, s) => a + s.count, 0);
  const reopened = summary.reduce((a, s) => a + Number(s.reopened ?? 0), 0);

  const versionName = (vid?: string | null) => releases.find((r) => r.version.id === vid)?.version.name ?? null;
  const hasActiveFilters = Boolean(sp.q || sp.severity || sp.status || sp.projectId || sp.versionId || sp.from || sp.to || sp.openOnly);
  const filtered = hasActiveFilters;
  const projectLabel = (id?: string) => projects.find((p) => p.id === id)?.name ?? id ?? null;

  return (
    <div className="space-y-5">
      <TutorialHint
        id="bugs"
        title="Como usar Bugs"
        steps={[
          { title: "Registrar bug", description: "Bugs são criados a partir de falhas em execuções de QA. Acesse QA > Executar para registrar." },
          { title: "Filtrar", description: "Use pesquisa, severidade, status, projeto e versão para encontrar bugs." },
          { title: "Acompanhar", description: "Atualize o status, veja histórico, reaberturas e origem na execução de QA." },
        ]}
      />

      {/* 1. Cabeçalho */}
      <header className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <div className="flex items-center gap-2"><span className="flex size-9 items-center justify-center rounded-lg bg-primary/10 text-primary"><Bug className="size-5" /></span><h1 className="text-2xl font-semibold tracking-tight">Bugs</h1></div>
          <p className="mt-1 text-sm text-muted-foreground">Gerencie defeitos, acompanhe correções e monitore problemas identificados nos testes.</p>
        </div>
        <p className="text-xs text-muted-foreground">Bugs são criados a partir de execuções de QA (QA › Executar).</p>
      </header>

      {/* 2. Indicadores */}
      <section className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-6" aria-label="Indicadores de bugs">
        <Stat icon={<Bug className="size-4" />} value={total} label="Total de bugs" href="/bugs" />
        <Stat icon={<CircleDot className="size-4" />} value={open} label="Bugs abertos" tint="orange" href="/bugs?openOnly=1" />
        <Stat icon={<AlertTriangle className="size-4" />} value={critical} label="Críticos em aberto" tint="red" href="/bugs?severity=CRITICAL&openOnly=1" />
        <Stat icon={<CircleDot className="size-4" />} value={inProgress} label="Em correção" tint="amber" href="/bugs?status=EM_ANDAMENTO" />
        <Stat icon={<CheckCircle2 className="size-4" />} value={resolved} label="Resolvidos" tint="emerald" href="/bugs?status=CONCLUIDA" />
        <Stat icon={<RotateCcw className="size-4" />} value={reopened} label="Reabertos" tint="red" href={`/bugs?sort=reopened`} />
      </section>

      {/* 3. Pesquisa e filtros */}
      <Card><CardContent className="space-y-3 pt-4">
        <form method="get" className="space-y-3">
          <input type="hidden" name="sort" value={sort} />
          <div className="flex flex-wrap items-center gap-2">
            <div className="relative min-w-[200px] flex-1"><Search className="pointer-events-none absolute left-2.5 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" /><Input name="q" placeholder="Buscar título ou descrição" defaultValue={sp.q ?? ""} className="h-9 pl-8" aria-label="Pesquisar" /></div>
            <select name="severity" defaultValue={sp.severity ?? ""} className={selectClass} aria-label="Severidade"><option value="">Severidade</option>{Object.entries(SEVERITY_LABELS).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</select>
            <select name="status" defaultValue={sp.status ?? ""} className={selectClass} aria-label="Status"><option value="">Status</option>{Object.entries(STATUS_LABELS).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</select>
            <select name="projectId" defaultValue={sp.projectId ?? ""} className={selectClass} aria-label="Projeto"><option value="">Projeto</option>{projects.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}</select>
            <Button type="submit" variant="secondary" size="sm"><Filter className="size-4" /> Filtrar</Button>
            {hasActiveFilters && <Button variant="ghost" size="sm" render={<Link href="/bugs" />}><X className="size-4" /> Limpar</Button>}
          </div>
          <details className="group">
            <summary className="flex cursor-pointer list-none items-center gap-1.5 text-xs font-medium text-muted-foreground hover:text-foreground"><ChevronDown className="size-3.5 transition-transform group-open:rotate-180" /> Filtros avançados</summary>
            <div className="mt-2 flex flex-wrap items-center gap-2">
              <select name="versionId" defaultValue={sp.versionId ?? ""} className={selectClass} aria-label="Versão"><option value="">Versão</option>{releases.map((r) => <option key={r.version.id} value={r.version.id}>{r.version.name}</option>)}</select>
              <Input type="date" name="from" defaultValue={sp.from ?? ""} className="h-9 w-[150px] text-xs" aria-label="Atualização de" />
              <Input type="date" name="to" defaultValue={sp.to ?? ""} className="h-9 w-[150px] text-xs" aria-label="Atualização até" />
            </div>
          </details>
        </form>
        {hasActiveFilters && <div className="flex flex-wrap items-center gap-1.5 border-t border-border/50 pt-3 text-xs"><span className="text-muted-foreground">Filtros ativos:</span>{sp.q && <Chip label={`busca: ${sp.q}`} />}{sp.severity && <Chip label={`severidade: ${SEVERITY_LABELS[sp.severity] ?? sp.severity}`} />}{sp.status && <Chip label={`status: ${STATUS_LABELS[sp.status] ?? sp.status}`} />}{sp.projectId && <Chip label={`projeto: ${projectLabel(sp.projectId)}`} />}{sp.versionId && <Chip label={`versão: ${versionName(sp.versionId) ?? sp.versionId}`} />}{sp.from && <Chip label={`de ${sp.from}`} />}{sp.to && <Chip label={`até ${sp.to}`} />}</div>}
      </CardContent></Card>

      {/* 4. Listagem */}
      <Card><CardContent className="pt-4">
        <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
          <h2 className="flex items-center gap-2 text-base font-medium">Bugs <span className="text-sm text-muted-foreground">({bugs.length})</span></h2>
          <form method="get" className="flex items-center gap-2"><HiddenFilters sp={sp} /><label className="flex items-center gap-1.5 text-xs text-muted-foreground">Ordenar<select name="sort" defaultValue={sort} className="h-8 rounded-md border border-border/70 bg-background px-2 text-xs">{SORTS.map((s) => <option key={s.value} value={s.value}>{s.label}</option>)}</select></label><Button type="submit" size="sm" variant="ghost" className="h-8 px-2 text-xs">Aplicar</Button></form>
        </div>

        {bugs.length === 0 ? (
          filtered ? (
            <EmptyState icon="search" title="Nenhum resultado" description="Nenhum bug corresponde à pesquisa ou filtros selecionados." action={<Button size="sm" variant="outline" render={<Link href="/bugs" />}>Limpar filtros</Button>} />
          ) : (
            <EmptyState icon="empty" title="Nenhum bug registrado" description="Os bugs identificados nas execuções de QA aparecerão aqui. Registre uma falha em QA > Executar." />
          )
        ) : (
          <div className="overflow-x-auto rounded-lg border border-border/60"><Table>
            <TableHeader><TableRow className="hover:bg-transparent"><TableHead className="text-xs">Bug</TableHead><TableHead className="text-xs">Projeto</TableHead><TableHead className="text-xs">Severidade</TableHead><TableHead className="text-xs">Status</TableHead><TableHead className="text-xs">Versão</TableHead><TableHead className="text-center text-xs">Reaberturas</TableHead><TableHead className="text-xs">Atualizado</TableHead><TableHead className="text-right text-xs">Ações</TableHead></TableRow></TableHeader>
            <TableBody>{bugs.map(({ demand, project, history }) => {
              const update = updateBugAction.bind(null, demand.id);
              const last = history[0];
              const ver = versionName(demand.versionId) ?? "—";
              return <TableRow key={demand.id}>
                <TableCell className="max-w-[300px]">
                  <Link href={`/bugs/${demand.id}`} className="font-medium hover:underline">{demand.title}</Link>
                  {demand.description && <p className="line-clamp-1 text-xs text-muted-foreground">{demand.description}</p>}
                  <p className="text-[11px] text-muted-foreground">Criado {formatDate(demand.createdAt)} · <Link href={`/demands/${demand.id}`} className="hover:underline">demanda</Link></p>
                </TableCell>
                <TableCell className="max-w-[140px] truncate text-muted-foreground">{project?.name ?? "—"}</TableCell>
                <TableCell><SeverityBadge severity={demand.severity} /></TableCell>
                <TableCell><StatusBadge status={demand.status} /></TableCell>
                <TableCell className="text-muted-foreground">{ver}</TableCell>
                <TableCell className="text-center"><span className={`text-sm font-medium tabular-nums ${demand.reopenedCount > 1 ? "text-red-600 dark:text-red-400" : ""}`}>{demand.reopenedCount}</span></TableCell>
                <TableCell className="whitespace-nowrap text-xs text-muted-foreground">{formatDate(demand.updatedAt)}{last && <p className="text-[10px]">{last.action === "REOPENED" ? "reaberto" : last.action === "UPDATED" ? "atualizado" : last.action}</p>}</TableCell>
                <TableCell className="text-right"><InlineUpdate update={update} demand={demand} releases={releases} /></TableCell>
              </TableRow>;
            })}</TableBody>
          </Table></div>
        )}
      </CardContent></Card>
    </div>
  );
}

function HiddenFilters({ sp }: { sp: Record<string, string | undefined> }) {
  const keys = ["q", "severity", "status", "projectId", "versionId", "from", "to"];
  return <>{keys.filter((k) => sp[k]).map((k) => <input key={k} type="hidden" name={k} value={sp[k]} />)}</>;
}

function InlineUpdate({ update, demand, releases }: { update: (fd: FormData) => Promise<void>; demand: { id: string; severity: string | null; status: string; versionId: string | null; resolutionNotes: string | null }; releases: { version: { id: string; name: string } }[] }) {
  return (
    <details className="group inline-block text-left">
      <summary className="inline-flex cursor-pointer list-none items-center gap-1 rounded-md border border-border/60 px-2 py-1 text-xs text-muted-foreground hover:bg-muted hover:text-foreground"><ChevronDown className="size-3.5" /> Atualizar</summary>
      <form action={update} className="absolute right-4 z-10 mt-1 grid w-64 gap-1 rounded-lg border border-border/60 bg-card p-2 shadow-md">
        <label className="text-[10px] text-muted-foreground">Severidade<select name="severity" defaultValue={demand.severity ?? "MEDIUM"} className="mt-0.5 h-8 w-full rounded-md border bg-background px-2 text-xs">{Object.entries(SEVERITY_LABELS).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</select></label>
        <label className="text-[10px] text-muted-foreground">Status<select name="status" defaultValue={demand.status} className="mt-0.5 h-8 w-full rounded-md border bg-background px-2 text-xs">{Object.entries(STATUS_LABELS).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</select></label>
        <label className="text-[10px] text-muted-foreground">Versão<select name="versionId" defaultValue={demand.versionId ?? ""} className="mt-0.5 h-8 w-full rounded-md border bg-background px-2 text-xs"><option value="">Sem versão</option>{releases.map((r) => <option key={r.version.id} value={r.version.id}>{r.version.name}</option>)}</select></label>
        <Input name="resolutionNotes" placeholder="Notas de resolução" defaultValue={demand.resolutionNotes ?? ""} className="h-8 text-xs" />
        <Button type="submit" size="sm" className="h-8">Salvar</Button>
      </form>
    </details>
  );
}

function Chip({ label }: { label: string }) { return <span className="rounded-md border border-border/60 bg-muted/40 px-1.5 py-0.5">{label}</span>; }

function Stat({ icon, value, label, tint = "primary", href }: { icon: React.ReactNode; value: number; label: string; tint?: string; href?: string }) {
  const tints: Record<string, string> = { primary: "bg-primary/10 text-primary", red: "bg-red-500/10 text-red-600 dark:text-red-400", orange: "bg-orange-500/10 text-orange-600 dark:text-orange-400", amber: "bg-amber-500/10 text-amber-600 dark:text-amber-400", emerald: "bg-emerald-500/10 text-emerald-600 dark:text-emerald-400", muted: "bg-muted text-muted-foreground" };
  const body = (<CardContent className="flex items-center gap-3 p-4"><span className={`flex size-9 shrink-0 items-center justify-center rounded-lg ${tints[tint] ?? tints.primary}`}>{icon}</span><div className="min-w-0"><p className="text-2xl font-semibold leading-none tabular-nums">{value}</p><p className="mt-1 truncate text-xs font-medium text-muted-foreground">{label}</p></div></CardContent>);
  const inner = href ? <Link href={href} className="block transition-shadow hover:ring-1 hover:ring-border">{body}</Link> : body;
  return <Card className="transition-shadow">{inner}</Card>;
}
