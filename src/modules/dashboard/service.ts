import { eq, gte } from "drizzle-orm";
import { db } from "@/lib/db/client";
import { calendarEvents, categories, demands, projects, qaExecutions, tasks } from "@/lib/db/schema";
import { toDateKey } from "@/lib/dates";
import { getRecentActivities, type RecentActivity } from "@/modules/reports/service";
import { isBugResolved } from "@/lib/bugs";
import { getSettings } from "@/modules/settings/service";
import { getCoreMetrics, type CoreMetrics } from "@/modules/metrics/service";
import { demandHref } from "@/lib/demands";

const priorityRank: Record<string, number> = { URGENTE: 0, CRITICA: 0, ALTA: 1, MEDIA: 2, BAIXA: 3 };
const CLOSED_STATUSES = ["CONCLUIDA", "CANCELADA", "FECHADO"];
const MS_PER_DAY = 24 * 60 * 60 * 1000;

function startOfDay(date: Date) {
  const d = new Date(date);
  d.setHours(0, 0, 0, 0);
  return d;
}

function endOfDay(date: Date) {
  const d = new Date(date);
  d.setHours(23, 59, 59, 999);
  return d;
}

function addDays(date: Date, amount: number) {
  const d = new Date(date);
  d.setDate(d.getDate() + amount);
  return d;
}

function dayLabel(dateKey: string) {
  return `${dateKey.slice(8, 10)}/${dateKey.slice(5, 7)}`;
}

/* ============================ Analytics period ============================ */

export type AnalyticsPeriod = "7d" | "30d" | "90d" | "custom";

export type DashboardPeriodOptions = {
  period?: AnalyticsPeriod;
  /** Custom period start (YYYY-MM-DD or Date). Used when period === "custom". */
  from?: string | Date | null;
  /** Custom period end inclusive (YYYY-MM-DD or Date). Used when period === "custom". */
  to?: string | Date | null;
};

export function normalizeAnalyticsPeriod(value?: string | null): AnalyticsPeriod {
  if (value === "7d" || value === "90d" || value === "custom") return value;
  return "30d";
}

function parseDateInputSafe(value?: string | Date | null): Date | null {
  if (!value) return null;
  if (value instanceof Date) return Number.isNaN(value.getTime()) ? null : value;
  const d = new Date(`${value}T00:00:00`);
  return Number.isNaN(d.getTime()) ? null : d;
}

export function resolveAnalyticsPeriod(options: DashboardPeriodOptions = {}, now = new Date()) {
  const period = options.period ?? "30d";
  const dayStart = startOfDay(now);
  let start: Date;
  let end: Date;

  if (period === "custom") {
    const customStart = parseDateInputSafe(options.from) ?? addDays(dayStart, -29);
    const customEnd = parseDateInputSafe(options.to) ?? dayStart;
    start = startOfDay(customStart);
    end = endOfDay(customEnd);
    if (end.getTime() < start.getTime()) {
      const swapStart = startOfDay(customEnd);
      const swapEnd = endOfDay(customStart);
      start = swapStart;
      end = swapEnd;
    }
  } else {
    const days = period === "7d" ? 7 : period === "90d" ? 90 : 30;
    end = endOfDay(dayStart);
    start = startOfDay(addDays(dayStart, -(days - 1)));
  }

  const periodLengthMs = end.getTime() - start.getTime() + 1;
  const previousStart = new Date(start.getTime() - periodLengthMs);
  const previousEnd = new Date(start.getTime() - 1);
  const periodDays = Math.max(1, Math.round(periodLengthMs / MS_PER_DAY));

  const LABELS: Record<AnalyticsPeriod, string> = { "7d": "Últimos 7 dias", "30d": "Últimos 30 dias", "90d": "Últimos 90 dias", custom: "Personalizado" };
  const startKey = toDateKey(start);
  const endKey = toDateKey(end);
  const startLabel = startKey.split("-").reverse().join("/");
  const endLabel = endKey.split("-").reverse().join("/");

  return {
    period,
    start,
    end,
    previousStart,
    previousEnd,
    periodDays,
    startKey,
    endKey,
    label: `${LABELS[period]}${period === "custom" ? ` · ${startLabel} – ${endLabel}` : ""}`,
    periodLabel: LABELS[period],
    startLabel,
    endLabel,
    selectedRangeLabel: `${startLabel} – ${endLabel}`,
  };
}

function inPeriod(date: Date | null | undefined, start: Date, end: Date) {
  if (!date) return false;
  const t = new Date(date).getTime();
  if (Number.isNaN(t)) return false;
  return t >= start.getTime() && t <= end.getTime();
}

/* ============================ Comparisons ============================ */

export type PeriodComparison = {
  current: number;
  previous: number;
  delta: number;
  /** Percent change vs previous period; null when there is no valid denominator. */
  percent: number | null;
  hasSufficientData: boolean;
  trend: "up" | "down" | "flat";
};

export function comparePeriods(current: number, previous: number): PeriodComparison {
  const hasSufficientData = previous > 0;
  const percent = hasSufficientData ? Math.round(((current - previous) / previous) * 100) : null;
  return {
    current,
    previous,
    delta: current - previous,
    percent,
    hasSufficientData,
    trend: current > previous ? "up" : current < previous ? "down" : "flat",
  };
}

/** Rate helper: returns null when denominator is invalid. */
export function rateOrNull(numerator: number, denominator: number): number | null {
  if (!denominator) return null;
  return Math.round((numerator / denominator) * 100);
}

/* ============================ Dashboard snapshot ============================ */

type QaExecutionRow = { result: string; executedAt: Date; demandId: string | null; caseId: string; isRetest: boolean };

export async function getDashboardSnapshot(options: DashboardPeriodOptions = {}) {
  const now = new Date();
  const dayStart = startOfDay(now);
  const dayEnd = addDays(dayStart, 1);

  const period = resolveAnalyticsPeriod(options, now);

  // Independent reads run concurrently; per-query failures use empty defaults.
  let projectRows: Array<typeof projects.$inferSelect> = [];
  let demandRows: Array<{ demand: typeof demands.$inferSelect; project: typeof projects.$inferSelect | null }> = [];
  let taskRows: Array<{ task: typeof tasks.$inferSelect; category: typeof categories.$inferSelect | null; project: typeof projects.$inferSelect | null }> = [];
  let eventRows: Array<{ event: typeof calendarEvents.$inferSelect; project: typeof projects.$inferSelect | null }> = [];
  let qaExecutionRows: QaExecutionRow[] = [];
  let recent: RecentActivity[] = [];

  async function safe<T>(label: string, promise: Promise<T>, fallback: T): Promise<T> {
    try { return await promise; } catch (e) { console.warn(`Dashboard: failed to fetch ${label}`, e); return fallback; }
  }

  const [
    projectResult,
    demandResult,
    taskResult,
    eventResult,
    qaExecutionResult,
    recentResult,
    settingsResult,
    coreResult,
  ] = await Promise.all([
    safe("projects", db.select().from(projects), []),
    safe("demands", db.select({ demand: demands, project: projects }).from(demands).leftJoin(projects, eq(demands.projectId, projects.id)), []),
    safe("tasks", db.select({ task: tasks, category: categories, project: projects }).from(tasks).leftJoin(categories, eq(tasks.categoryId, categories.id)).leftJoin(projects, eq(tasks.projectId, projects.id)), []),
    safe("events", db.select({ event: calendarEvents, project: projects }).from(calendarEvents).leftJoin(projects, eq(calendarEvents.projectId, projects.id)).where(gte(calendarEvents.startAt, dayStart)).orderBy(calendarEvents.startAt).limit(12), []),
    safe("QA data", db.select({ result: qaExecutions.result, executedAt: qaExecutions.executedAt, demandId: qaExecutions.demandId, caseId: qaExecutions.caseId, isRetest: qaExecutions.isRetest }).from(qaExecutions).then((rows) =>
      rows.map((r) => ({ result: r.result, executedAt: r.executedAt ? new Date(r.executedAt) : new Date(0), demandId: r.demandId ?? null, caseId: r.caseId, isRetest: Boolean(r.isRetest) })),
    ), [] as QaExecutionRow[]),
    safe("recent activities", getRecentActivities(12), []),
    safe("settings", getSettings(), {} as Awaited<ReturnType<typeof getSettings>>),
    safe("core metrics", getCoreMetrics(), null as CoreMetrics | null),
  ]);
  const core = coreResult as CoreMetrics | null;

  projectRows = projectResult;
  demandRows = demandResult;
  taskRows = taskResult;
  eventRows = eventResult;
  qaExecutionRows = qaExecutionResult;
  recent = recentResult;
  const settings = settingsResult;

  const isOpen = (status: string) => !CLOSED_STATUSES.includes(status);
  // `isBugResolved` imported from @/lib/bugs (CORRIGIDO / FECHADO / CONCLUIDA).

  /* ---------- Tasks (existing) ---------- */
  const openTasks = taskRows.filter(({ task }) => isOpen(task.status));
  const pendingTasks = taskRows.filter(({ task }) => ["A_FAZER", "EM_ANDAMENTO"].includes(task.status));
  const completedTasks = taskRows.filter(({ task }) => task.status === "CONCLUIDA");
  const inProgressTasks = taskRows.filter(({ task }) => task.status === "EM_ANDAMENTO");
  const overdueTasks = openTasks.filter(({ task }) => task.dueDate && task.dueDate < dayStart);
  const completedToday = completedTasks.filter(({ task }) => {
    const doneAt = task.completedAt ?? task.updatedAt;
    return doneAt >= dayStart && doneAt < dayEnd;
  });
  const todayTasks = taskRows
    .filter(({ task }) => {
      if (!isOpen(task.status)) return false;
      const dueToday = task.dueDate && task.dueDate >= dayStart && task.dueDate < dayEnd;
      return Boolean(dueToday) || task.status === "EM_ANDAMENTO";
    })
    .sort((a, b) => {
      const ta = a.task.dueTime ?? "99:99";
      const tb = b.task.dueTime ?? "99:99";
      if (ta !== tb) return ta.localeCompare(tb);
      return (priorityRank[a.task.priority] ?? 9) - (priorityRank[b.task.priority] ?? 9);
    });

  /* ---------- Demands (existing) ---------- */
  const openDemands = demandRows.filter(({ demand }) => isOpen(demand.status));
  const inProgressDemandRows = demandRows.filter(({ demand }) => demand.status === "EM_ANDAMENTO");
  const demandsDueToday = openDemands.filter(({ demand }) => demand.dueDate && demand.dueDate >= dayStart && demand.dueDate < dayEnd);
  const bugRows = demandRows.filter(({ demand }) => demand.type === "BUG");
  const openBugs = bugRows.filter(({ demand }) => isOpen(demand.status));
  const completedDemandRows = demandRows.filter(({ demand }) => demand.status === "CONCLUIDA");

  const todayEvents = eventRows.filter(({ event }) => event.startAt >= dayStart && event.startAt < dayEnd);
  const upcomingEvents = eventRows.filter(({ event }) => event.startAt >= now).slice(0, 5);

  /* ---------- QA (existing + period) ---------- */
  const qaCount = (result: string) => qaExecutionRows.filter((row) => row.result === result).length;
  const approved = qaCount("APROVADO");
  const reproved = qaCount("REPROVADO");
  const blocked = qaCount("BLOQUEADO");
  const qaExecutionsTotal = qaExecutionRows.length;
  const considered = approved + reproved + blocked;
  const approvalRate = considered ? Math.round((approved / considered) * 100) : 0;

  const activeProjects = projectRows.filter((p) => p.status === "active").length;
  const completedProjects = projectRows.filter((p) => p.status === "completed").length;

  /* ============================ Period-filtered scans ============================ */
  const { start, end, previousStart, previousEnd } = period;

  // Productivity
  const tasksCreatedInPeriod = taskRows.filter(({ task }) => inPeriod(task.createdAt, start, end));
  const tasksCreatedInPrevPeriod = taskRows.filter(({ task }) => inPeriod(task.createdAt, previousStart, previousEnd));
  const taskCompletedAt = ({ task }: { task: { completedAt?: Date | null; updatedAt?: Date | null; status: string } }) =>
    task.completedAt ?? (task.status === "CONCLUIDA" ? task.updatedAt : null);
  const tasksCompletedInPeriod = taskRows.filter((row) => inPeriod(taskCompletedAt(row), start, end));
  const tasksCompletedInPrevPeriod = taskRows.filter((row) => inPeriod(taskCompletedAt(row), previousStart, previousEnd));

  // Projects
  const projectsCreatedInPeriod = projectRows.filter((p) => inPeriod(p.createdAt, start, end));
  const projectsCreatedInPrevPeriod = projectRows.filter((p) => inPeriod(p.createdAt, previousStart, previousEnd));

  // Demands
  const demandCompletedAt = ({ demand }: { demand: { completedAt?: Date | null; resolvedAt?: Date | null; updatedAt?: Date | null; status: string } }) =>
    demand.completedAt ?? demand.resolvedAt ?? (demand.status === "CONCLUIDA" ? demand.updatedAt : null);
  const demandsCreatedInPeriod = demandRows.filter(({ demand }) => inPeriod(demand.createdAt, start, end));
  const demandsCreatedInPrevPeriod = demandRows.filter(({ demand }) => inPeriod(demand.createdAt, previousStart, previousEnd));
  const demandsCompletedInPeriod = demandRows.filter((row) => inPeriod(demandCompletedAt(row), start, end));
  const demandsCompletedInPrevPeriod = demandRows.filter((row) => inPeriod(demandCompletedAt(row), previousStart, previousEnd));
  const overdueDemands = openDemands.filter(({ demand }) => demand.dueDate && demand.dueDate < dayStart);

  // Bugs
  const bugsCreatedInPeriod = bugRows.filter(({ demand }) => inPeriod(demand.createdAt, start, end));
  const bugsCreatedInPrevPeriod = bugRows.filter(({ demand }) => inPeriod(demand.createdAt, previousStart, previousEnd));
  const bugCompletedAt = ({ demand }: { demand: { completedAt?: Date | null; resolvedAt?: Date | null; updatedAt?: Date | null; status: string } }) =>
    demand.completedAt ?? demand.resolvedAt ?? (isBugResolved(demand.status) ? demand.updatedAt : null);
  const bugsResolvedInPeriod = bugRows.filter((row) => isBugResolved(row.demand.status) && inPeriod(bugCompletedAt(row), start, end));
  const bugsResolvedInPrevPeriod = bugRows.filter((row) => isBugResolved(row.demand.status) && inPeriod(bugCompletedAt(row), previousStart, previousEnd));
  const bugsResolvedTotal = bugRows.filter(({ demand }) => isBugResolved(demand.status)).length;

  /* ---------- Bugs awaiting retest ---------- */
  const bugIds = new Set(bugRows.map(({ demand }) => demand.id));
  const executionsByBug = new Map<string, QaExecutionRow[]>();
  for (const execution of qaExecutionRows) {
    if (!execution.demandId || !bugIds.has(execution.demandId)) continue;
    const list = executionsByBug.get(execution.demandId) ?? [];
    list.push(execution);
    executionsByBug.set(execution.demandId, list);
  }
  const bugsAwaitingRetest = openBugs.filter(({ demand }) => {
    const executions = (executionsByBug.get(demand.id) ?? []).slice().sort((a, b) => a.executedAt.getTime() - b.executedAt.getTime());
    if (!executions.length) return false;
    const latest = executions[executions.length - 1];
    return latest.result === "REPROVADO";
  });

  /* Headline counts come from the centralized metrics layer (single source of truth). */
  const canonical = {
    activeProjects: core?.projects.active ?? activeProjects,
    completedProjects: core?.projects.completed ?? completedProjects,
    openDemands: core?.demands.openDemands ?? openDemands.length,
    inProgressDemands: core?.demands.inProgressDemands ?? inProgressDemandRows.length,
    openBugs: core?.demands.openBugs ?? openBugs.length,
    pendingTasks: core?.tasks.pending ?? pendingTasks.length,
    overdueTasks: core?.tasks.overdue ?? overdueTasks.length,
    inProgressTasks: core?.tasks.inProgress ?? inProgressTasks.length,
    qaTotal: core?.qa.total ?? qaExecutionsTotal,
    qaApproved: core?.qa.approved ?? approved,
    qaReproved: core?.qa.reproved ?? reproved,
    qaBlocked: core?.qa.blocked ?? blocked,
    approvalRate: core?.qa.approvalRate ?? approvalRate,
  };

  /* ---------- QA period scans ---------- */
  const qaPeriodRows = qaExecutionRows.filter((e) => inPeriod(e.executedAt, start, end));
  const qaPrevPeriodRows = qaExecutionRows.filter((e) => inPeriod(e.executedAt, previousStart, previousEnd));

  const qaPeriodCount = (rows: QaExecutionRow[], result: string) => rows.filter((r) => r.result === result).length;
  const periodApproved = qaPeriodCount(qaPeriodRows, "APROVADO");
  const periodReproved = qaPeriodCount(qaPeriodRows, "REPROVADO");
  const periodBlocked = qaPeriodCount(qaPeriodRows, "BLOQUEADO");
  const periodNotExecuted = qaPeriodCount(qaPeriodRows, "NAO_EXECUTADO");
  const periodConsidered = periodApproved + periodReproved + periodBlocked;
  const periodApprovalRate = rateOrNull(periodApproved, periodConsidered);
  const periodReprovalRate = rateOrNull(periodReproved, periodConsidered);
  const periodRetests = qaPeriodRows.filter((e) => e.isRetest).length;

  const prevApproved = qaPeriodCount(qaPrevPeriodRows, "APROVADO");
  const prevReproved = qaPeriodCount(qaPrevPeriodRows, "REPROVADO");
  const prevBlocked = qaPeriodCount(qaPrevPeriodRows, "BLOQUEADO");
  const prevConsidered = prevApproved + prevReproved + prevBlocked;
  const prevApprovalRate = rateOrNull(prevApproved, prevConsidered);
  const prevReprovalRate = rateOrNull(prevReproved, prevConsidered);

  /* ============================ Flow chart (period daily) ============================ */
  const flowStart = startOfDay(start);
  const flowMap = new Map<string, { date: string; label: string; created: number; completed: number }>();
  for (let i = 0; i < period.periodDays; i++) {
    const key = toDateKey(addDays(flowStart, i));
    flowMap.set(key, { date: key, label: dayLabel(key), created: 0, completed: 0 });
  }
  for (const { task } of taskRows) {
    if (inPeriod(task.createdAt, start, end)) {
      const bucket = flowMap.get(toDateKey(new Date(task.createdAt)));
      if (bucket) bucket.created += 1;
    }
    const doneAt = taskCompletedAt({ task });
    if (doneAt && inPeriod(doneAt, start, end)) {
      const bucket = flowMap.get(toDateKey(new Date(doneAt)));
      if (bucket) bucket.completed += 1;
    }
  }
  const flow = [...flowMap.values()];

  /* ---------- Legacy flow (14d) preservation when no period explicitly requested ---------- */
  // Legacy `charts.flow` shape retained; period-aware when `options.period` is provided.

  /* ============================ Projects analysis ============================ */
  const PROJECT_STATUSES = ["not_started", "active", "paused", "completed", "archived"] as const;
  const projectByStatus = PROJECT_STATUSES.map((status) => ({ key: status, count: projectRows.filter((p) => p.status === status).length })).filter((s) => s.count > 0 || true);

  // Per-project progress from tasks (canceled excluded from denominator)
  const taskProgressByProject = new Map<string, { completed: number; total: number; canceled: number }>();
  for (const { task } of taskRows) {
    const projectId = task.projectId;
    if (!projectId) continue;
    const acc = taskProgressByProject.get(projectId) ?? { completed: 0, total: 0, canceled: 0 };
    acc.total += 1;
    if (task.status === "CONCLUIDA") acc.completed += 1;
    if (task.status === "CANCELADA") acc.canceled += 1;
    taskProgressByProject.set(projectId, acc);
  }
  const progressList = projectRows.map((p) => {
    const acc = taskProgressByProject.get(p.id) ?? { completed: 0, total: 0, canceled: 0 };
    const relevant = acc.total - acc.canceled;
    let progress: number | null;
    if (relevant > 0) progress = Math.round((acc.completed / relevant) * 100);
    else if (p.status === "completed") progress = 100;
    else progress = null;
    return {
      id: p.id,
      name: p.name,
      status: p.status as string,
      category: p.category ?? null,
      progress,
      hasMeasurableTasks: relevant > 0,
      completed: acc.completed,
      total: acc.total,
      canceled: acc.canceled,
      remaining: Math.max(0, relevant - acc.completed),
      href: `/projects/${p.id}`,
    };
  });
  const measurableProgress = progressList.filter((p) => p.progress !== null).map((p) => p.progress as number);
  const averageProgress = measurableProgress.length ? Math.round(measurableProgress.reduce((sum, v) => sum + v, 0) / measurableProgress.length) : null;
  const progressListSorted = [...progressList].sort((a, b) => (b.progress ?? -1) - (a.progress ?? -1)).slice(0, 8);

  /* ============================ Demands analysis ============================ */
  const DEMAND_STATUSES = ["BACKLOG", "A_FAZER", "EM_ANDAMENTO", "EM_REVISAO", "CONCLUIDA", "CANCELADA", "ABERTO", "EM_ANALISE", "EM_DESENVOLVIMENTO", "CORRIGIDO", "AGUARDANDO_RETESTE", "REPROVADO", "FECHADO"] as const;
  const DEMAND_TYPES = ["BUG", "MELHORIA", "IMPLEMENTACAO", "TAREFA"] as const;
  const demandByStatus = DEMAND_STATUSES.map((status) => ({ key: status, count: demandRows.filter(({ demand }) => demand.status === status).length })).filter((s) => s.count > 0);
  const demandByType = DEMAND_TYPES.map((type) => ({ key: type, count: demandRows.filter(({ demand }) => demand.type === type).length })).filter((s) => s.count > 0);
  // Category if available: projects.category joined via projectId
  const demandByCategory = (() => {
    const m = new Map<string, number>();
    for (const { project } of demandRows) {
      const category = project?.category ?? null;
      if (!category) continue;
      m.set(category, (m.get(category) ?? 0) + 1);
    }
    return [...m.entries()].map(([key, count]) => ({ key, count })).sort((a, b) => b.count - a.count).slice(0, 8);
  })();

  const demandFlowMap = new Map<string, { date: string; label: string; created: number; completed: number }>();
  for (let i = 0; i < period.periodDays; i++) {
    const key = toDateKey(addDays(flowStart, i));
    demandFlowMap.set(key, { date: key, label: dayLabel(key), created: 0, completed: 0 });
  }
  for (const row of demandRows) {
    if (inPeriod(row.demand.createdAt, start, end)) {
      const bucket = demandFlowMap.get(toDateKey(new Date(row.demand.createdAt)));
      if (bucket) bucket.created += 1;
    }
    const completedAt = demandCompletedAt(row);
    if (completedAt && inPeriod(completedAt, start, end)) {
      const bucket = demandFlowMap.get(toDateKey(new Date(completedAt)));
      if (bucket) bucket.completed += 1;
    }
  }
  const demandFlow = [...demandFlowMap.values()];

  /* ============================ QA evolution ============================ */
  const qaEvolutionMap = new Map<string, { date: string; label: string; approved: number; reproved: number; blocked: number; notExecuted: number }>();
  for (let i = 0; i < period.periodDays; i++) {
    const key = toDateKey(addDays(flowStart, i));
    qaEvolutionMap.set(key, { date: key, label: dayLabel(key), approved: 0, reproved: 0, blocked: 0, notExecuted: 0 });
  }
  for (const e of qaPeriodRows) {
    const key = toDateKey(e.executedAt);
    const bucket = qaEvolutionMap.get(key);
    if (!bucket) continue;
    if (e.result === "APROVADO") bucket.approved += 1;
    else if (e.result === "REPROVADO") bucket.reproved += 1;
    else if (e.result === "BLOQUEADO") bucket.blocked += 1;
    else if (e.result === "NAO_EXECUTADO") bucket.notExecuted += 1;
  }
  const qaEvolution = [...qaEvolutionMap.values()];

  const bugsEvolutionMap = new Map<string, { date: string; label: string; created: number; resolved: number }>();
  for (let i = 0; i < period.periodDays; i++) {
    const key = toDateKey(addDays(flowStart, i));
    bugsEvolutionMap.set(key, { date: key, label: dayLabel(key), created: 0, resolved: 0 });
  }
  for (const row of bugRows) {
    if (inPeriod(row.demand.createdAt, start, end)) {
      const bucket = bugsEvolutionMap.get(toDateKey(new Date(row.demand.createdAt)));
      if (bucket) bucket.created += 1;
    }
    const completedAt = bugCompletedAt(row);
    if (completedAt && isBugResolved(row.demand.status) && inPeriod(completedAt, start, end)) {
      const bucket = bugsEvolutionMap.get(toDateKey(new Date(completedAt)));
      if (bucket) bucket.resolved += 1;
    }
  }
  const bugsEvolution = [...bugsEvolutionMap.values()];

  /* ============================ Bugs by status ============================ */
  const bugsByStatus = DEMAND_STATUSES.map((status) => ({ key: status, count: bugRows.filter(({ demand }) => demand.status === status).length })).filter((s) => s.count > 0);

  /* ============================ Main KPIs ============================ */
  const mainKpis = [
    {
      key: "activeProjects",
      label: "Projetos ativos",
      value: canonical.activeProjects,
      description: `${projectsCreatedInPeriod.length} criados no período`,
      href: "/projects",
      comparison: comparePeriods(projectsCreatedInPeriod.length, projectsCreatedInPrevPeriod.length),
      comparisonBasis: "projetos criados no período vs período anterior",
    },
    {
      key: "openDemands",
      label: "Demandas abertas",
      value: canonical.openDemands,
      description: `${demandsCreatedInPeriod.length} novas no período`,
      href: "/bugs",
      comparison: comparePeriods(demandsCreatedInPeriod.length, demandsCreatedInPrevPeriod.length),
      comparisonBasis: "novas demandas no período vs período anterior",
    },
    {
      key: "pendingTasks",
      label: "Tarefas pendentes",
      value: canonical.pendingTasks,
      description: `${tasksCreatedInPeriod.length} criadas no período`,
      href: "/tasks",
      comparison: comparePeriods(tasksCreatedInPeriod.length, tasksCreatedInPrevPeriod.length),
      comparisonBasis: "tarefas criadas no período vs período anterior",
    },
    {
      key: "bugsRegistered",
      label: "Bugs registrados",
      value: bugRows.length,
      description: `${bugsCreatedInPeriod.length} no período · ${canonical.openBugs} em aberto`,
      href: "/bugs",
      comparison: comparePeriods(bugsCreatedInPeriod.length, bugsCreatedInPrevPeriod.length),
      comparisonBasis: "bugs registrados no período vs período anterior",
    },
  ];

  /* ============================ Productivity ============================ */
  const periodTasksCreated = tasksCreatedInPeriod.length;
  const periodTasksCompleted = tasksCompletedInPeriod.length;
  const prevPeriodTasksCompleted = tasksCompletedInPrevPeriod.length;
  const periodCompletionRate = rateOrNull(periodTasksCompleted, periodTasksCreated); // completed in period / created in period; null when no created denominator
  const overallCompletionRate = rateOrNull(completedTasks.length, completedTasks.length + pendingTasks.length); // currently completed / completed+pending
  const productivityEvolution = comparePeriods(periodTasksCompleted, prevPeriodTasksCompleted);

  /* ============================ Comparatives ============================ */
  const comparatives = {
    productivity: { ...productivityEvolution, metric: "tarefas concluídas no período" },
    projects: { created: comparePeriods(projectsCreatedInPeriod.length, projectsCreatedInPrevPeriod.length), metric: "projetos criados" },
    demands: { created: comparePeriods(demandsCreatedInPeriod.length, demandsCreatedInPrevPeriod.length), completed: comparePeriods(demandsCompletedInPeriod.length, demandsCompletedInPrevPeriod.length), metric: "bugs criadas e concluídas" },
    quality: {
      bugsCreated: comparePeriods(bugsCreatedInPeriod.length, bugsCreatedInPrevPeriod.length),
      bugsResolved: comparePeriods(bugsResolvedInPeriod.length, bugsResolvedInPrevPeriod.length),
      qaExecutions: comparePeriods(qaPeriodRows.length, qaPrevPeriodRows.length),
      approvalRate: { current: periodApprovalRate, previous: prevApprovalRate, hasSufficientData: periodApprovalRate !== null && prevApprovalRate !== null, percentPointDelta: periodApprovalRate !== null && prevApprovalRate !== null ? periodApprovalRate - prevApprovalRate : null },
      reprovalRate: { current: periodReprovalRate, previous: prevReprovalRate, hasSufficientData: periodReprovalRate !== null && prevReprovalRate !== null, percentPointDelta: periodReprovalRate !== null && prevReprovalRate !== null ? periodReprovalRate - prevReprovalRate : null },
      metric: "indicadores de QA",
    },
  };

  /* ============================ Legacy open items ============================ */
  const openItems = [
    { key: "projects", label: "Projetos", count: canonical.activeProjects, href: "/projects" },
    { key: "demands", label: "Demandas", count: canonical.openDemands, href: "/bugs" },
    { key: "tasks", label: "Tarefas", count: canonical.pendingTasks, href: "/tasks" },
    { key: "bugs", label: "Bugs", count: canonical.openBugs, href: "/bugs" },
  ];

  const deadlines = [
    ...openTasks
      .filter(({ task }) => task.dueDate && task.dueDate >= dayStart)
      .map(({ task, project }) => ({
        id: task.id,
        kind: "task" as const,
        title: task.title,
        dueDate: task.dueDate as Date,
        dueTime: task.dueTime,
        priority: task.priority,
        context: project?.name ?? null,
        href: `/tasks/${task.id}`,
      })),
    ...openDemands
      .filter(({ demand }) => demand.dueDate && demand.dueDate >= dayStart)
      .map(({ demand, project }) => ({
        id: demand.id,
        kind: "demand" as const,
        title: demand.title,
        dueDate: demand.dueDate as Date,
        dueTime: null,
        priority: demand.priority,
        context: project?.name ?? null,
        href: demandHref(demand),
      })),
  ]
    .sort((a, b) => {
      const byDate = a.dueDate.getTime() - b.dueDate.getTime();
      if (byDate !== 0) return byDate;
      return (priorityRank[a.priority] ?? 9) - (priorityRank[b.priority] ?? 9);
    })
    .slice(0, 6);

  const visibleRecent = (recent as RecentActivity[])
    .filter((item: RecentActivity) => !["settings", "system"].includes(item.entityType))
    .slice(0, 8);

  return {
    generatedAt: now,
    profileName: (settings as { profile?: { name?: string } } | undefined)?.profile?.name ?? "WorkHub",
    period: {
      type: period.period,
      period: period.period,
      from: period.start,
      to: period.end,
      start: period.start,
      end: period.end,
      startKey: period.startKey,
      endKey: period.endKey,
      startLabel: period.startLabel,
      endLabel: period.endLabel,
      label: period.label,
      periodLabel: period.periodLabel,
      selectedRangeLabel: period.selectedRangeLabel,
      days: period.periodDays,
      previousStart: period.previousStart,
      previousEnd: period.previousEnd,
    },
    today: {
      date: dayStart,
      counts: {
        tasks: todayTasks.length,
        demands: demandsDueToday.length,
        events: todayEvents.length,
        overdue: overdueTasks.length,
        inProgress: inProgressTasks.length,
        completed: completedToday.length,
      },
      overduePreview: overdueTasks
        .sort((a, b) => (a.task.dueDate?.getTime() ?? 0) - (b.task.dueDate?.getTime() ?? 0))
        .slice(0, 3)
        .map(({ task }) => task.title),
    },
    kpis: {
      productivity: {
        pending: canonical.pendingTasks,
        completed: completedTasks.length,
        overdue: canonical.overdueTasks,
      },
      work: {
        activeProjects: canonical.activeProjects,
        totalProjects: projectRows.length,
        completedProjects: canonical.completedProjects,
        openDemands: canonical.openDemands,
        inProgressDemands: canonical.inProgressDemands,
      },
      quality: {
        bugs: bugRows.length,
        openBugs: canonical.openBugs,
        qaExecutions: canonical.qaTotal,
        approvalRate: canonical.approvalRate,
        approved: canonical.qaApproved,
        reproved: canonical.qaReproved,
        blocked: canonical.qaBlocked,
      },
    },
    charts: {
      flow,
      openItems,
      hasFlowData: flow.some((item) => item.created > 0 || item.completed > 0),
      hasOpenItems: openItems.some((item) => item.count > 0),
    },
    upcoming: {
      events: upcomingEvents.map(({ event, project }) => ({
        id: event.id,
        title: event.title,
        startAt: event.startAt,
        endAt: event.endAt,
        type: event.type,
        project: project?.name ?? null,
      })),
      deadlines,
    },
    recent: visibleRecent,
    analytics: {
      mainKpis,
      productivity: {
        created: periodTasksCreated,
        completed: periodTasksCompleted,
        pending: canonical.pendingTasks,
        overdue: canonical.overdueTasks,
        inProgress: canonical.inProgressTasks,
        completionRate: periodCompletionRate, // completed in period / created in period; null when no valid denominator
        overallCompletionRate, // completed / (completed + pending) currently; null when empty
        productivityEvolution,
        createdInPrevPeriod: tasksCreatedInPrevPeriod.length,
        completedInPrevPeriod: prevPeriodTasksCompleted,
        flow,
        hasData: periodTasksCreated > 0 || periodTasksCompleted > 0,
      },
      projects: {
        total: projectRows.length,
        active: canonical.activeProjects,
        completed: canonical.completedProjects,
        paused: projectRows.filter((p) => p.status === "paused").length,
        notStarted: projectRows.filter((p) => p.status === "not_started").length,
        archived: projectRows.filter((p) => p.status === "archived").length,
        byStatus: projectByStatus,
        averageProgress, // null when no project has measurable progress
        progressList: progressListSorted,
        createdInPeriod: projectsCreatedInPeriod.length,
        createdInPrevPeriod: projectsCreatedInPrevPeriod.length,
      },
      demands: {
        total: demandRows.length,
        open: canonical.openDemands,
        completed: completedDemandRows.length,
        canceled: demandRows.filter(({ demand }) => demand.status === "CANCELADA").length,
        inProgress: canonical.inProgressDemands,
        inReview: demandRows.filter(({ demand }) => demand.status === "EM_REVISAO").length,
        backlog: demandRows.filter(({ demand }) => demand.status === "BACKLOG").length,
        todo: demandRows.filter(({ demand }) => demand.status === "A_FAZER").length,
        overdue: overdueDemands.length,
        byStatus: demandByStatus,
        byType: demandByType,
        byCategory: demandByCategory, // project category when available
        createdInPeriod: demandsCreatedInPeriod.length,
        createdInPrevPeriod: demandsCreatedInPrevPeriod.length,
        completedInPeriod: demandsCompletedInPeriod.length,
        completedInPrevPeriod: demandsCompletedInPrevPeriod.length,
        flow: demandFlow,
      },
      quality: {
        bugsRegistered: bugRows.length,
        bugsOpen: canonical.openBugs,
        bugsResolved: bugsResolvedTotal,
        bugsAwaitingRetest: bugsAwaitingRetest.length,
        qaExecutions: canonical.qaTotal,
        periodQaExecutions: qaPeriodRows.length,
        prevPeriodQaExecutions: qaPrevPeriodRows.length,
        approved: canonical.qaApproved,
        reproved: canonical.qaReproved,
        blocked: canonical.qaBlocked,
        notExecuted: qaCount("NAO_EXECUTADO"),
        approvalRate: periodApprovalRate, // period; null when no valid denominator
        reprovalRate: periodReprovalRate, // period; null when no valid denominator
        approvalRateAllTime: considered ? Math.round((approved / considered) * 100) : null,
        approvalRatePrev: prevApprovalRate,
        reprovalRatePrev: prevReprovalRate,
        periodApproved,
        periodReproved,
        periodBlocked,
        periodNotExecuted,
        periodRetests,
        bugsCreatedInPeriod: bugsCreatedInPeriod.length,
        bugsCreatedInPrevPeriod: bugsCreatedInPrevPeriod.length,
        bugsResolvedInPeriod: bugsResolvedInPeriod.length,
        bugsResolvedInPrevPeriod: bugsResolvedInPrevPeriod.length,
        bugsByStatus,
        qaEvolution, // per-day approvals vs reprovals (+blocked/not executed) in period
        bugsEvolution, // per-day bugs registered vs resolved in period
      },
      comparatives,
    },
  };
}

export type DashboardSnapshot = Awaited<ReturnType<typeof getDashboardSnapshot>>;
