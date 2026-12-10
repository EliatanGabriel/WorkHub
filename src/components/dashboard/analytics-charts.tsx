"use client";

import { useSyncExternalStore } from "react";
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Legend,
  Line,
  LineChart,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { BarChart3, Bug, CheckSquare, FolderKanban, ListChecks, ListTodo, Minus, TrendingDown, TrendingUp, type LucideIcon } from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import type { PeriodComparison } from "@/modules/dashboard/service";

const CHART_HEIGHT = 260;

const PRIMARY = "var(--primary)";
const CREATED = "var(--chart-3)";
const SUCCESS = "var(--chart-2)";
const DANGER = "var(--chart-5)";
const WARNING = "var(--chart-4)";
const NEUTRAL = "var(--chart-1)";

const PALETTE = [PRIMARY, "var(--chart-2)", "var(--chart-3)", "var(--chart-4)", "var(--chart-5)", "var(--chart-1)"];

const tooltipStyle = {
  background: "var(--card)",
  border: "1px solid var(--border)",
  borderRadius: 8,
  boxShadow: "0 4px 16px rgb(0 0 0 / 0.12)",
  fontSize: 12,
  padding: "6px 10px",
  color: "var(--card-foreground)",
};

const axisTick = { fontSize: 11, fill: "var(--muted-foreground)" };

const subscribe = () => () => {};

function useMounted() {
  return useSyncExternalStore(subscribe, () => true, () => false);
}

export function ChartSkeleton() {
  return (
    <div className="flex h-full w-full items-end gap-2 px-2 pb-4" aria-hidden>
      {[38, 62, 45, 80, 55, 70, 48, 85, 60, 52, 74, 66].map((height, index) => (
        <div key={index} className="flex-1 animate-pulse rounded-t-md bg-muted/60" style={{ height: `${height}%` }} />
      ))}
    </div>
  );
}

export function ChartEmpty({ title, description, icon: Icon }: { title: string; description: string; icon: LucideIcon }) {
  return (
    <div className="flex h-full flex-col items-center justify-center gap-1.5 text-center">
      <div className="flex size-9 items-center justify-center rounded-full bg-muted text-muted-foreground">
        <Icon className="size-4" />
      </div>
      <p className="text-sm font-medium">{title}</p>
      <p className="max-w-[260px] text-xs text-muted-foreground">{description}</p>
    </div>
  );
}

/* ----------------------------- KPI card ----------------------------- */

const KPI_ICONS: Record<string, LucideIcon> = {
  activeProjects: FolderKanban,
  openDemands: ListTodo,
  pendingTasks: ListChecks,
  bugsRegistered: Bug,
  default: BarChart3,
  check: CheckSquare,
};

export type KpiCardData = {
  key: string;
  label: string;
  value: number | string;
  description?: string;
  href?: string;
  comparison?: PeriodComparison;
};

export function AnalyticsKpiCard({ kpi }: { kpi: KpiCardData }) {
  const Icon = KPI_ICONS[kpi.key] ?? KPI_ICONS.default;
  const comparison = kpi.comparison;
  const percent = comparison?.percent ?? null;
  const trend = comparison?.trend ?? "flat";
  const TrendIcon = trend === "up" ? TrendingUp : trend === "down" ? TrendingDown : Minus;
  const tone = trend === "up" ? "text-emerald-500" : trend === "down" ? "text-red-500" : "text-muted-foreground";

  return (
    <Card className="min-w-0 overflow-hidden transition-colors hover:border-border/80">
      <CardContent className="space-y-2 p-3.5">
        <div className="flex items-center justify-between gap-2">
          <p className="truncate text-[11px] font-medium text-muted-foreground">{kpi.label}</p>
          <div className="flex size-7 shrink-0 items-center justify-center rounded-md bg-primary/10 text-primary">
            <Icon className="size-3.5" />
          </div>
        </div>
        <p className="text-2xl font-semibold leading-none tabular-nums">{kpi.value}</p>
        {kpi.description && <p className="truncate text-[11px] text-muted-foreground">{kpi.description}</p>}
        {comparison && (
          <div className="flex items-center gap-1.5 border-t border-border/60 pt-2 text-[11px]">
            <TrendIcon className={`size-3.5 shrink-0 ${tone}`} aria-hidden />
            {comparison.hasSufficientData ? (
              <span className={`font-medium ${tone}`}>
                {percent !== null ? `${percent > 0 ? "+" : ""}${percent}%` : `${comparison.delta > 0 ? "+" : ""}${comparison.delta}`}
              </span>
            ) : (
              <span className="text-muted-foreground">Sem período anterior</span>
            )}
            {comparison.hasSufficientData && <span className="truncate text-muted-foreground">vs período anterior</span>}
          </div>
        )}
      </CardContent>
    </Card>
  );
}

/* ----------------------------- Productivity ----------------------------- */

export type FlowPoint = { date: string; label: string; created: number; completed: number };

export function ProductivityChart({ data, hasData }: { data: FlowPoint[]; hasData: boolean }) {
  const mounted = useMounted();
  return (
    <Card className="h-full">
      <CardHeader className="flex flex-row items-start justify-between gap-3 pb-2">
        <div className="space-y-0.5">
          <CardTitle className="text-base">Produtividade</CardTitle>
          <p className="text-xs text-muted-foreground">Tarefas criadas vs concluídas · evolução diária</p>
        </div>
        <div className="flex shrink-0 items-center gap-3 text-xs text-muted-foreground">
          <span className="flex items-center gap-1.5"><span className="size-2 rounded-full" style={{ backgroundColor: CREATED }} />Criadas</span>
          <span className="flex items-center gap-1.5"><span className="size-2 rounded-full" style={{ backgroundColor: PRIMARY }} />Concluídas</span>
        </div>
      </CardHeader>
      <CardContent className="pt-1" style={{ height: CHART_HEIGHT + 24 }}>
        {!hasData ? (
          <ChartEmpty icon={CheckSquare} title="Sem movimentação no período" description="Tarefas criadas ou concluídas aparecerão aqui." />
        ) : !mounted ? (
          <ChartSkeleton />
        ) : (
          <ResponsiveContainer width="100%" height="100%">
            <LineChart data={data} margin={{ top: 8, right: 8, left: -22, bottom: 0 }}>
              <CartesianGrid strokeDasharray="3 3" stroke="var(--border)" vertical={false} />
              <XAxis dataKey="label" tickLine={false} axisLine={false} tick={axisTick} interval="preserveStartEnd" minTickGap={16} />
              <YAxis allowDecimals={false} tickLine={false} axisLine={false} tick={axisTick} width={30} />
              <Tooltip contentStyle={tooltipStyle} labelFormatter={(label) => `Dia ${label}`} formatter={(value, name) => [Number(value), name === "created" ? "Criadas" : "Concluídas"]} />
              <Line type="monotone" dataKey="created" name="created" stroke={CREATED} strokeWidth={2} dot={false} activeDot={{ r: 4 }} />
              <Line type="monotone" dataKey="completed" name="completed" stroke={PRIMARY} strokeWidth={2} dot={false} activeDot={{ r: 4 }} />
            </LineChart>
          </ResponsiveContainer>
        )}
      </CardContent>
    </Card>
  );
}

/* ----------------------------- Status distribution ----------------------------- */

export type StatusCount = { key: string; count: number };

export function StatusDistributionChart({
  data,
  title,
  subtitle,
  labels,
  emptyTitle = "Sem dados",
  emptyDescription = "Registros aparecerão aqui quando houver dados.",
  icon = BarChart3,
}: {
  data: StatusCount[];
  title: string;
  subtitle?: string;
  labels?: Record<string, string>;
  emptyTitle?: string;
  emptyDescription?: string;
  icon?: LucideIcon;
}) {
  const mounted = useMounted();
  const filtered = data.filter((item) => item.count > 0);
  const labeled = filtered.map((item) => ({ ...item, label: labels?.[item.key] ?? item.key }));

  return (
    <Card className="h-full">
      <CardHeader className="space-y-0.5 pb-2">
        <CardTitle className="text-base">{title}</CardTitle>
        {subtitle && <p className="text-xs text-muted-foreground">{subtitle}</p>}
      </CardHeader>
      <CardContent className="pt-1" style={{ height: CHART_HEIGHT }}>
        {!filtered.length ? (
          <ChartEmpty icon={icon} title={emptyTitle} description={emptyDescription} />
        ) : !mounted ? (
          <ChartSkeleton />
        ) : (
          <div className="flex h-full items-center">
            <ResponsiveContainer width="100%" height="100%">
              <PieChart>
                <Pie data={labeled} dataKey="count" nameKey="label" innerRadius={42} outerRadius={78} paddingAngle={2} stroke="none">
                  {labeled.map((item, index) => <Cell key={item.key} fill={PALETTE[index % PALETTE.length]} />)}
                </Pie>
                <Tooltip contentStyle={tooltipStyle} formatter={(value, name) => [Number(value), String(name)]} />
              </PieChart>
            </ResponsiveContainer>
            <ul className="ml-1 min-w-0 flex-1 space-y-1.5">
              {labeled.slice(0, 6).map((item, index) => {
                const total = labeled.reduce((sum, i) => sum + i.count, 0);
                const pct = total ? Math.round((item.count / total) * 100) : null;
                return (
                  <li key={item.key} className="flex items-center justify-between gap-2 text-[11px]">
                    <span className="flex min-w-0 items-center gap-1.5">
                      <span className="size-2 shrink-0 rounded-full" style={{ backgroundColor: PALETTE[index % PALETTE.length] }} />
                      <span className="truncate text-muted-foreground">{item.label}</span>
                    </span>
                    <span className="shrink-0 font-medium tabular-nums">
                      {item.count}{pct !== null ? ` · ${pct}%` : ""}
                    </span>
                  </li>
                );
              })}
            </ul>
          </div>
        )}
      </CardContent>
    </Card>
  );
}

/* ----------------------------- QA evolution ----------------------------- */

export type QaPoint = { date: string; label: string; approved: number; reproved: number; blocked: number; notExecuted: number };

export function QaEvolutionChart({ data, hasData }: { data: QaPoint[]; hasData: boolean }) {
  const mounted = useMounted();
  return (
    <Card className="h-full">
      <CardHeader className="space-y-0.5 pb-2">
        <CardTitle className="text-base">Aprovações vs reprovações</CardTitle>
        <p className="text-xs text-muted-foreground">Execuções de QA por dia no período</p>
      </CardHeader>
      <CardContent className="pt-1" style={{ height: CHART_HEIGHT }}>
        {!hasData ? (
          <ChartEmpty icon={CheckSquare} title="Sem execuções de QA" description="Execuções de testes aparecerão aqui no período." />
        ) : !mounted ? (
          <ChartSkeleton />
        ) : (
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={data} margin={{ top: 4, right: 4, left: -22, bottom: 0 }} barGap={2}>
              <CartesianGrid strokeDasharray="3 3" stroke="var(--border)" vertical={false} />
              <XAxis dataKey="label" tickLine={false} axisLine={false} tick={axisTick} interval="preserveStartEnd" minTickGap={16} />
              <YAxis allowDecimals={false} tickLine={false} axisLine={false} tick={axisTick} width={30} />
              <Tooltip contentStyle={tooltipStyle} cursor={{ fill: "var(--muted)", opacity: 0.4 }} formatter={(value, name) => [Number(value), String(name)]} />
              <Legend wrapperStyle={{ fontSize: 11 }} iconType="circle" iconSize={8} />
              <Bar dataKey="approved" name="Aprovados" fill={SUCCESS} radius={[3, 3, 0, 0]} maxBarSize={12} />
              <Bar dataKey="reproved" name="Reprovados" fill={DANGER} radius={[3, 3, 0, 0]} maxBarSize={12} />
              <Bar dataKey="blocked" name="Bloqueados" fill={WARNING} radius={[3, 3, 0, 0]} maxBarSize={12} />
              <Bar dataKey="notExecuted" name="Não executados" fill={NEUTRAL} radius={[3, 3, 0, 0]} maxBarSize={12} />
            </BarChart>
          </ResponsiveContainer>
        )}
      </CardContent>
    </Card>
  );
}

/* ----------------------------- Bugs evolution ----------------------------- */

export type BugPoint = { date: string; label: string; created: number; resolved: number };

export function BugsEvolutionChart({ data, hasData }: { data: BugPoint[]; hasData: boolean }) {
  const mounted = useMounted();
  return (
    <Card className="h-full">
      <CardHeader className="space-y-0.5 pb-2">
        <CardTitle className="text-base">Bugs registrados vs resolvidos</CardTitle>
        <p className="text-xs text-muted-foreground">Evolução diária no período</p>
      </CardHeader>
      <CardContent className="pt-1" style={{ height: CHART_HEIGHT }}>
        {!hasData ? (
          <ChartEmpty icon={Bug} title="Sem bugs no período" description="Bugs registrados e resolvidos aparecerão aqui." />
        ) : !mounted ? (
          <ChartSkeleton />
        ) : (
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={data} margin={{ top: 4, right: 4, left: -22, bottom: 0 }} barGap={2}>
              <CartesianGrid strokeDasharray="3 3" stroke="var(--border)" vertical={false} />
              <XAxis dataKey="label" tickLine={false} axisLine={false} tick={axisTick} interval="preserveStartEnd" minTickGap={16} />
              <YAxis allowDecimals={false} tickLine={false} axisLine={false} tick={axisTick} width={30} />
              <Tooltip contentStyle={tooltipStyle} cursor={{ fill: "var(--muted)", opacity: 0.4 }} formatter={(value, name) => [Number(value), String(name)]} />
              <Legend wrapperStyle={{ fontSize: 11 }} iconType="circle" iconSize={8} />
              <Bar dataKey="created" name="Registrados" fill={DANGER} radius={[3, 3, 0, 0]} maxBarSize={12} />
              <Bar dataKey="resolved" name="Resolvidos" fill={SUCCESS} radius={[3, 3, 0, 0]} maxBarSize={12} />
            </BarChart>
          </ResponsiveContainer>
        )}
      </CardContent>
    </Card>
  );
}

/* ----------------------------- Comparison ----------------------------- */

export function ComparisonBadge({ comparison, suffix = "" }: { comparison: PeriodComparison; suffix?: string }) {
  if (!comparison.hasSufficientData) return <span className="text-[11px] text-muted-foreground">Sem período anterior</span>;
  const percent = comparison.percent;
  const trend = comparison.trend;
  const TrendIcon = trend === "up" ? TrendingUp : trend === "down" ? TrendingDown : Minus;
  const tone = trend === "up" ? "text-emerald-500" : trend === "down" ? "text-red-500" : "text-muted-foreground";
  return (
    <span className={`inline-flex items-center gap-1 text-[11px] font-medium ${tone}`}>
      <TrendIcon className="size-3.5" aria-hidden />
      {percent !== null ? `${percent > 0 ? "+" : ""}${percent}%` : `${comparison.delta > 0 ? "+" : ""}${comparison.delta}`}{suffix}
    </span>
  );
}
