"use client";

import Link from "next/link";
import { useMemo } from "react";
import { BarChart3, Bug, CheckCircle2, FlaskConical, FolderKanban, ListChecks, ListTodo, ShieldCheck, ShieldX, Sparkles } from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { cn } from "@/lib/utils";
import type { AnalyticsPeriod, DashboardSnapshot, PeriodComparison } from "@/modules/dashboard/service";
import {
  AnalyticsKpiCard,
  BugsEvolutionChart,
  ComparisonBadge,
  ProductivityChart,
  QaEvolutionChart,
  StatusDistributionChart,
  type KpiCardData,
} from "./analytics-charts";
import { ActivityFeed } from "./dashboard-widgets";
import { AnalyticsPeriodSelector } from "./analytics-period-selector";

const PROJECT_STATUS_LABELS: Record<string, string> = { not_started: "Não iniciado", active: "Ativo", paused: "Pausado", completed: "Concluído", archived: "Arquivado" };
const DEMAND_STATUS_LABELS: Record<string, string> = { BACKLOG: "Backlog", A_FAZER: "A fazer", EM_ANDAMENTO: "Em andamento", EM_REVISAO: "Em revisão", CONCLUIDA: "Concluída", CANCELADA: "Cancelada", ABERTO: "Aberto", EM_ANALISE: "Em análise", EM_DESENVOLVIMENTO: "Em desenvolvimento", CORRIGIDO: "Corrigido", AGUARDANDO_RETESTE: "Aguardando reteste", REPROVADO: "Reprovado", FECHADO: "Fechado" };
const DEMAND_TYPE_LABELS: Record<string, string> = { BUG: "Bugs", MELHORIA: "Melhorias", IMPLEMENTACAO: "Implementações", TAREFA: "Tarefas" };

function pctLabel(value: number | null) { return value === null ? "—" : `${value}%`; }

function SectionCard({ title, subtitle, children, className, action }: { title: string; subtitle?: string; children: React.ReactNode; className?: string; action?: React.ReactNode }) {
  return (
    <Card className={cn("h-full", className)}>
      <CardHeader className="flex flex-row items-start justify-between gap-3 pb-2">
        <div className="space-y-0.5">
          <CardTitle className="text-base">{title}</CardTitle>
          {subtitle && <p className="text-xs text-muted-foreground">{subtitle}</p>}
        </div>
        {action}
      </CardHeader>
      <CardContent className="pt-1">{children}</CardContent>
    </Card>
  );
}

function StatBlock({ label, value, tone }: { label: string; value: number | string; tone?: string }) {
  return (
    <div className="rounded-lg border border-border/60 bg-muted/20 px-3 py-2.5">
      <p className="truncate text-[11px] font-medium text-muted-foreground">{label}</p>
      <p className={cn("mt-1 text-lg font-semibold leading-none tabular-nums", tone)}>{value}</p>
    </div>
  );
}

function ComparisonRow({ label, comparison }: { label: string; comparison: PeriodComparison }) {
  return (
    <div className="flex items-center justify-between gap-3 border-t border-border/60 py-2 first:border-t-0">
      <span className="truncate text-sm text-muted-foreground">{label}</span>
      <ComparisonBadge comparison={comparison} />
    </div>
  );
}

/* ----------------------------- Projects ----------------------------- */

function ProjectsCard({ projects }: { projects: DashboardSnapshot["analytics"]["projects"] }) {
  const filtered = projects.byStatus.filter((item) => item.count > 0);
  const total = filtered.reduce((sum, item) => sum + item.count, 0);
  return (
    <SectionCard title="Projetos" subtitle="Status, progresso e conclusão" action={<Link href="/projects" className="text-xs font-medium text-primary hover:underline">Ver projetos</Link>}>
      <div className="space-y-4">
        <div className="grid grid-cols-3 gap-2">
          <StatBlock label="Ativos" value={projects.active} />
          <StatBlock label="Concluídos" value={projects.completed} />
          <StatBlock label="Total" value={projects.total} />
        </div>

        {/* Status distribution */}
        <div>
          <p className="mb-1.5 text-[11px] font-semibold uppercase tracking-wide text-muted-foreground">Distribuição por status</p>
          {!filtered.length ? <p className="py-3 text-center text-xs text-muted-foreground">Nenhum projeto registrado.</p> : (
            <ul className="space-y-1.5">
              {filtered.map((item) => {
                const pct = total ? Math.round((item.count / total) * 100) : null;
                return (
                  <li key={item.key}>
                    <div className="flex items-center justify-between text-[11px]"><span className="truncate text-muted-foreground">{PROJECT_STATUS_LABELS[item.key] ?? item.key}</span><span className="font-medium tabular-nums">{item.count}{pct !== null ? ` · ${pct}%` : ""}</span></div>
                    <div className="mt-1 h-1.5 w-full overflow-hidden rounded-full bg-muted"><div className="h-full rounded-full bg-primary" style={{ width: `${pct ?? 0}%` }} /></div>
                  </li>
                );
              })}
            </ul>
          )}
        </div>

        {/* Progress */}
        <div>
          <div className="mb-1.5 flex items-center justify-between">
            <p className="text-[11px] font-semibold uppercase tracking-wide text-muted-foreground">Progresso individual</p>
            <p className="text-[11px] text-muted-foreground">Média: {pctLabel(projects.averageProgress)}</p>
          </div>
          {!projects.progressList.length ? <p className="py-3 text-center text-xs text-muted-foreground">Sem projetos para medir progresso.</p> : (
            <ul className="space-y-2">
              {projects.progressList.map((project) => (
                <li key={project.id}>
                  <Link href={project.href} className="group block rounded-md px-1 py-0.5 hover:bg-muted/50">
                    <div className="flex items-center justify-between gap-2 text-xs"><span className="truncate font-medium">{project.name}</span><span className="shrink-0 text-muted-foreground">{pctLabel(project.progress)}</span></div>
                    <div className="mt-1 h-1.5 w-full overflow-hidden rounded-full bg-muted"><div className="h-full rounded-full bg-primary transition-all" style={{ width: `${project.progress ?? 0}%` }} /></div>
                    <p className="mt-1 text-[10px] text-muted-foreground">{project.completed}/{Math.max(0, project.total - project.canceled)} concluídas{project.canceled ? ` · ${project.canceled} canceladas` : ""}{!project.hasMeasurableTasks ? " · sem tarefas mensuráveis" : ""}</p>
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </div>
      </div>
    </SectionCard>
  );
}

/* ----------------------------- Quality & QA ----------------------------- */

function QaCard({ quality }: { quality: DashboardSnapshot["analytics"]["quality"] }) {
  return (
    <div className="flex h-full flex-col gap-4">
      <SectionCard title="Qualidade e QA" subtitle="Bugs, execuções e taxas" action={<Link href="/qa" className="text-xs font-medium text-primary hover:underline">Ver QA</Link>}>
        <div className="space-y-3">
          <div className="grid grid-cols-2 gap-2">
            <StatBlock label="Bugs registrados" value={quality.bugsRegistered} />
            <StatBlock label="Bugs abertos" value={quality.bugsOpen} tone={quality.bugsOpen > 0 ? "text-red-500" : undefined} />
            <StatBlock label="Bugs resolvidos" value={quality.bugsResolved} tone="text-emerald-500" />
            <StatBlock label="Aguardando reteste" value={quality.bugsAwaitingRetest} tone={quality.bugsAwaitingRetest > 0 ? "text-amber-500" : undefined} />
            <StatBlock label="Execuções de QA" value={quality.qaExecutions} />
            <StatBlock label="No período" value={quality.periodQaExecutions} />
            <StatBlock label="Taxa de aprovação" value={pctLabel(quality.approvalRate)} tone="text-emerald-500" />
            <StatBlock label="Taxa de reprovação" value={pctLabel(quality.reprovalRate)} tone={quality.reprovalRate ? "text-red-500" : undefined} />
          </div>
          <div className="flex items-center gap-3 rounded-lg border border-border/60 bg-muted/20 px-3 py-2 text-[11px] text-muted-foreground">
            <span className="flex items-center gap-1"><ShieldCheck className="size-3.5 text-emerald-500" /> Aprovados: <b className="text-foreground">{quality.periodApproved}</b></span>
            <span className="flex items-center gap-1"><ShieldX className="size-3.5 text-red-500" /> Reprovados: <b className="text-foreground">{quality.periodReproved}</b></span>
            <span className="flex items-center gap-1">Bloqueados: <b className="text-foreground">{quality.periodBlocked}</b></span>
            <span className="flex items-center gap-1">Retestes: <b className="text-foreground">{quality.periodRetests}</b></span>
          </div>
          {/* Bugs by status */}
          {quality.bugsByStatus.length > 0 && (
            <div>
              <p className="mb-1.5 text-[11px] font-semibold uppercase tracking-wide text-muted-foreground">Bugs por status</p>
              <ul className="space-y-1.5">
                {quality.bugsByStatus.map((item) => {
                  const total = quality.bugsByStatus.reduce((sum, i) => sum + i.count, 0);
                  const pct = total ? Math.round((item.count / total) * 100) : null;
                  return (
                    <li key={item.key} className="flex items-center justify-between text-[11px]"><span className="truncate text-muted-foreground">{DEMAND_STATUS_LABELS[item.key] ?? item.key}</span><span className="font-medium tabular-nums">{item.count}{pct !== null ? ` · ${pct}%` : ""}</span></li>
                  );
                })}
              </ul>
            </div>
          )}
        </div>
      </SectionCard>
      <QaEvolutionChart data={quality.qaEvolution} hasData={quality.periodQaExecutions > 0} />
      <BugsEvolutionChart data={quality.bugsEvolution} hasData={quality.bugsCreatedInPeriod > 0 || quality.bugsResolvedInPeriod > 0} />
    </div>
  );
}

/* ----------------------------- Comparatives ----------------------------- */

function ComparativesCard({ comparatives, productivity }: { comparatives: DashboardSnapshot["analytics"]["comparatives"]; productivity: DashboardSnapshot["analytics"]["productivity"] }) {
  return (
    <SectionCard title="Comparativos e tendências" subtitle="Período atual vs período anterior">
      <div className="space-y-1">
        <ComparisonRow label="Produtividade (tarefas concluídas)" comparison={comparatives.productivity} />
        <ComparisonRow label="Projetos criados" comparison={comparatives.projects.created} />
        <ComparisonRow label="Demandas criadas" comparison={comparatives.demands.created} />
        <ComparisonRow label="Demandas concluídas" comparison={comparatives.demands.completed} />
        <ComparisonRow label="Bugs registrados" comparison={comparatives.quality.bugsCreated} />
        <ComparisonRow label="Bugs resolvidos" comparison={comparatives.quality.bugsResolved} />
        <ComparisonRow label="Execuções de QA" comparison={comparatives.quality.qaExecutions} />
      </div>

      <div className="mt-3 border-t border-border/60 pt-3">
        <p className="mb-1.5 text-[11px] font-semibold uppercase tracking-wide text-muted-foreground">Indicadores de QA (pontos percentuais)</p>
        <div className="grid grid-cols-2 gap-2">
          <div className="rounded-lg border border-border/60 bg-muted/20 px-3 py-2 text-xs"><p className="text-muted-foreground">Aprovação</p><p className="mt-1 font-semibold">{pctLabel(comparatives.quality.approvalRate.current)} <span className="font-normal text-muted-foreground">vs {pctLabel(comparatives.quality.approvalRate.previous)}</span></p></div>
          <div className="rounded-lg border border-border/60 bg-muted/20 px-3 py-2 text-xs"><p className="text-muted-foreground">Reprovação</p><p className="mt-1 font-semibold">{pctLabel(comparatives.quality.reprovalRate.current)} <span className="font-normal text-muted-foreground">vs {pctLabel(comparatives.quality.reprovalRate.previous)}</span></p></div>
        </div>
      </div>

      <div className="mt-3 border-t border-border/60 pt-3">
        <div className="grid grid-cols-2 gap-2">
          <StatBlock label="Total concluídas" value={productivity.completed} />
          <StatBlock label="Total pendentes" value={productivity.pending} />
          <StatBlock label="Taxa de conclusão" value={pctLabel(productivity.completionRate)} />
          <StatBlock label="Evolução" value={productivity.productivityEvolution.hasSufficientData ? `${productivity.productivityEvolution.percent ?? 0}%` : "—"} />
        </div>
      </div>
    </SectionCard>
  );
}

/* ----------------------------- Demands distribution (row2 right) ----------------------------- */

function DemandsDistribution({ demands }: { demands: DashboardSnapshot["analytics"]["demands"] }) {
  return (
    <div className="flex h-full flex-col gap-4">
      <StatusDistributionChart
        data={demands.byStatus}
        title="Demandas por status"
        subtitle="Distribuição atual"
        labels={DEMAND_STATUS_LABELS}
        emptyTitle="Nenhuma demanda"
        emptyDescription="Demandas registradas aparecerão aqui."
        icon={ListTodo}
      />
      {demands.byType.length > 0 && (
        <StatusDistributionChart data={demands.byType} title="Demandas por tipo" labels={DEMAND_TYPE_LABELS} icon={ListChecks} />
      )}
      {demands.byCategory.length > 0 && (
        <StatusDistributionChart data={demands.byCategory} title="Demandas por categoria" icon={FolderKanban} />
      )}
    </div>
  );
}

/* ----------------------------- Root ----------------------------- */

export function AnalyticsDashboard({ snapshot, period, customFrom, customTo, showRecentActivity = true }: { snapshot: DashboardSnapshot; period: AnalyticsPeriod; customFrom?: string; customTo?: string; showRecentActivity?: boolean }) {
  const a = snapshot.analytics;

  const kpis: KpiCardData[] = useMemo(() => a.mainKpis, [a.mainKpis]);

  return (
    <section className="space-y-4" aria-label="Analytics">
      {/* Filters + period */}
      <div className="flex flex-col gap-3 lg:flex-row lg:items-start lg:justify-between">
        <AnalyticsPeriodSelector
          period={period}
          periodLabel={snapshot.period.periodLabel}
          selectedRangeLabel={snapshot.period.selectedRangeLabel}
          customFrom={customFrom}
          customTo={customTo}
        />
      </div>

      {/* ROW 1 — main KPIs */}
      <section className="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-4" aria-label="Indicadores principais">
        {kpis.map((kpi) => <AnalyticsKpiCard key={kpi.key} kpi={kpi} />)}
      </section>

      {/* ROW 2 — productivity + demands */}
      <section className="grid gap-4 lg:grid-cols-5">
        <div className="lg:col-span-3"><ProductivityChart data={a.productivity.flow} hasData={a.productivity.hasData} /></div>
        <div className="lg:col-span-2"><DemandsDistribution demands={a.demands} /></div>
      </section>

      {/* ROW 3 — projects + QA */}
      <section className="grid gap-4 lg:grid-cols-2">
        <ProjectsCard projects={a.projects} />
        <QaCard quality={a.quality} />
      </section>

      {/* ROW 4 — comparatives + recent activity */}
      <section className={cn("grid gap-4", showRecentActivity && "lg:grid-cols-2")}>
        <ComparativesCard comparatives={a.comparatives} productivity={a.productivity} />
        {showRecentActivity && <ActivityFeed activities={snapshot.recent} />}
      </section>
    </section>
  );
}

export { BarChart3, Bug, CheckCircle2, FlaskConical, FolderKanban, ListChecks, Sparkles };
