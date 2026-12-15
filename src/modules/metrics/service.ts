import { and, eq, gte, lt, notInArray, or, sql } from "drizzle-orm";
import { db } from "@/lib/db/client";
import { bugDetails, demands, projects, qaExecutions, tasks } from "@/lib/db/schema";
import { demandPriorityValues, demandStatusValues, demandTypeValues, type DemandPriority, type DemandType } from "@/lib/db/schema/demands";
import { projectStatusValues } from "@/lib/db/schema/projects";
import { BUG_PRIORITY_LABELS, kanbanStatus } from "@/lib/bugs";
import { addDaysKey, getZonedParts, zonedMidnight } from "@/lib/calendar-time";

export const METRICS_TIMEZONE = "America/Sao_Paulo";

/* ============================ Definições canônicas ============================ */

/** Status de demanda encerrada (vale para todos os tipos). */
export const DEMAND_CLOSED_STATUSES = ["CONCLUIDA", "CANCELADA"] as const;

/** Demandas abertas = todos os tipos, exceto encerradas. */
export function isDemandOpen(status: string): boolean {
  return !(DEMAND_CLOSED_STATUSES as readonly string[]).includes(status);
}

/** Status efetivo do bug: sombra em bug_details ou mapeamento do legado. */
export function effectiveBugStatus(demandStatus: string, detailsStatus?: string | null): string {
  return detailsStatus || kanbanStatus(demandStatus);
}

/**
 * Bugs abertos (regra existente de /bugs reconciliada com o legado):
 * - com bug_details: aberto sse status efetivo != FECHADO (CORRIGIDO ainda conta);
 * - sem bug_details: aberto sse o status legado não é CONCLUIDA/CANCELADA
 *   (CONCLUIDA sem detalhes é ambíguo entre CORRIGIDO/FECHADO no shadow legado).
 */
export function isBugOpenEffective(demandStatus: string, detailsStatus?: string | null): boolean {
  if (detailsStatus) return detailsStatus !== "FECHADO";
  return isDemandOpen(demandStatus);
}

export const DEMAND_PRIORITY_ORDER: readonly DemandPriority[] = ["URGENTE", "CRITICA", "ALTA", "MEDIA", "BAIXA"];

export type PriorityBucket = { key: string; label: string; count: number };

/**
 * Distribuição por prioridade na ordem canônica, com zeros preenchidos.
 * Valores nulos/antigos/desconhecidos são agregados em "Sem prioridade"
 * ao final (nunca são descartados silenciosamente).
 */
export function bucketizePriorities(
  counts: Readonly<Record<string, number>>,
  order: readonly string[] = DEMAND_PRIORITY_ORDER,
): PriorityBucket[] {
  const buckets: PriorityBucket[] = order.map((key) => ({
    key,
    label: BUG_PRIORITY_LABELS[key] ?? key,
    count: counts[key] ?? 0,
  }));
  const known = new Set(order);
  const unknownTotal = Object.entries(counts)
    .filter(([key]) => !known.has(key))
    .reduce((sum, [, count]) => sum + count, 0);
  if (unknownTotal > 0) buckets.push({ key: "UNKNOWN", label: "Sem prioridade", count: unknownTotal });
  return buckets;
}

/* ============================ Períodos ============================ */

export type PeriodPreset = "today" | "7d" | "30d" | "90d" | "thisMonth" | "thisYear" | "all";

export type ResolvedPeriod = {
  preset: PeriodPreset | "custom";
  fromKey: string | null;
  toKey: string | null;
  /** Início inclusivo (null = sem limite). */
  start: Date | null;
  /** Fim exclusivo (null = sem limite). */
  endExclusive: Date | null;
  label: string;
};

export function metricsTodayKey(now: Date = new Date()): string {
  return getZonedParts(now, METRICS_TIMEZONE).dateKey;
}

/**
 * Resolve um período por preset (ou intervalo customizado from/to em YYYY-MM-DD),
 * sempre no fuso de métricas (America/Sao_Paulo), com limites inclusivos por dia.
 */
export function resolvePeriod(
  preset: PeriodPreset | "custom" = "30d",
  options: { fromKey?: string | null; toKey?: string | null; now?: Date } = {},
): ResolvedPeriod {
  const now = options.now ?? new Date();
  const today = metricsTodayKey(now);

  if (preset === "all") {
    return { preset, fromKey: null, toKey: null, start: null, endExclusive: null, label: "Todo o período" };
  }

  let fromKey: string;
  const toKey: string = today;
  let label: string;

  switch (preset) {
    case "today":
      fromKey = today;
      label = "Hoje";
      break;
    case "7d":
      fromKey = addDaysKey(today, -6);
      label = "Últimos 7 dias";
      break;
    case "30d":
      fromKey = addDaysKey(today, -29);
      label = "Últimos 30 dias";
      break;
    case "90d":
      fromKey = addDaysKey(today, -89);
      label = "Últimos 90 dias";
      break;
    case "thisMonth":
      fromKey = `${today.slice(0, 8)}01`;
      label = "Este mês";
      break;
    case "thisYear":
      fromKey = `${today.slice(0, 4)}-01-01`;
      label = "Este ano";
      break;
    case "custom": {
      let from = options.fromKey ?? addDaysKey(today, -29);
      let to = options.toKey ?? today;
      if (to < from) [from, to] = [to, from];
      return {
        preset: "custom",
        fromKey: from,
        toKey: to,
        start: zonedMidnight(from, METRICS_TIMEZONE),
        endExclusive: zonedMidnight(addDaysKey(to, 1), METRICS_TIMEZONE),
        label: "Personalizado",
      };
    }
  }

  return {
    preset,
    fromKey,
    toKey,
    start: zonedMidnight(fromKey, METRICS_TIMEZONE),
    endExclusive: zonedMidnight(addDaysKey(toKey, 1), METRICS_TIMEZONE),
    label,
  };
}

/* ============================ Métricas ============================ */

export type DemandMetrics = {
  totalDemands: number;
  openDemands: number;
  inProgressDemands: number;
  completedDemands: number;
  openBugs: number;
  closedBugs: number;
  /** Abertas por tipo (todos os tipos do schema, com zeros). */
  openByType: Record<DemandType, number>;
  /** Prioridade das demandas abertas (bucket canônico com URGENTE). */
  openByPriority: PriorityBucket[];
  /** Prioridade dos bugs abertos. */
  openBugsByPriority: PriorityBucket[];
};

export async function getDemandMetrics(options: { projectId?: string } = {}): Promise<DemandMetrics> {
  const rows = await db
    .select({
      type: demands.type,
      status: demands.status,
      priority: demands.priority,
      bugStatus: bugDetails.status,
      count: sql<number>`count(*)`,
    })
    .from(demands)
    .leftJoin(bugDetails, eq(bugDetails.demandId, demands.id))
    .where(options.projectId ? eq(demands.projectId, options.projectId) : undefined)
    .groupBy(demands.type, demands.status, demands.priority, bugDetails.status);

  const openByType: Record<DemandType, number> = { BUG: 0, MELHORIA: 0, IMPLEMENTACAO: 0, TAREFA: 0 };
  const openPriorityCounts: Record<string, number> = {};
  const openBugPriorityCounts: Record<string, number> = {};
  let total = 0;
  let open = 0;
  let inProgress = 0;
  let completed = 0;
  let openBugs = 0;
  let closedBugs = 0;

  for (const row of rows) {
    const count = Number(row.count ?? 0);
    total += count;
    const type = row.type as DemandType;
    const isOpen = isDemandOpen(row.status);
    if (isOpen) {
      open += count;
      if (type in openByType) openByType[type] += count;
      const pKey = row.priority ?? "UNKNOWN";
      openPriorityCounts[pKey] = (openPriorityCounts[pKey] ?? 0) + count;
      if (row.status === "EM_ANDAMENTO") inProgress += count;
    }
    if (row.status === "CONCLUIDA") completed += count;
    if (type === "BUG") {
      if (isBugOpenEffective(row.status, row.bugStatus)) {
        openBugs += count;
        const pKey = row.priority ?? "UNKNOWN";
        openBugPriorityCounts[pKey] = (openBugPriorityCounts[pKey] ?? 0) + count;
      } else {
        closedBugs += count;
      }
    }
  }

  return {
    totalDemands: total,
    openDemands: open,
    inProgressDemands: inProgress,
    completedDemands: completed,
    openBugs,
    closedBugs,
    openByType,
    openByPriority: bucketizePriorities(openPriorityCounts),
    openBugsByPriority: bucketizePriorities(openBugPriorityCounts),
  };
}

export type TaskMetrics = {
  /** A_FAZER + EM_ANDAMENTO. */
  pending: number;
  inProgress: number;
  completed: number;
  /** Abertas com prazo antes de hoje (início do dia no fuso de métricas). */
  overdue: number;
  /** Abertas com prazo hoje. */
  dueToday: number;
  /** Com prazo hoje OU em andamento (regra do snapshot do /work). */
  todayOrInProgress: number;
};

export async function getTaskMetrics(options: { projectId?: string; now?: Date } = {}): Promise<TaskMetrics> {
  const todayKey = metricsTodayKey(options.now ?? new Date());
  const dayStart = zonedMidnight(todayKey, METRICS_TIMEZONE);
  const dayEnd = zonedMidnight(addDaysKey(todayKey, 1), METRICS_TIMEZONE);
  const projectCond = options.projectId ? eq(tasks.projectId, options.projectId) : undefined;
  const openCond = notInArray(tasks.status, ["CONCLUIDA", "CANCELADA"]);

  const [byStatus, overdueRow, dueTodayRow, todayOrInProgressRow] = await Promise.all([
    db
      .select({ status: tasks.status, count: sql<number>`count(*)` })
      .from(tasks)
      .where(projectCond)
      .groupBy(tasks.status),
    db
      .select({ count: sql<number>`count(*)` })
      .from(tasks)
      .where(and(projectCond, openCond, lt(tasks.dueDate, dayStart))),
    db
      .select({ count: sql<number>`count(*)` })
      .from(tasks)
      .where(and(projectCond, openCond, gte(tasks.dueDate, dayStart), lt(tasks.dueDate, dayEnd))),
    db
      .select({ count: sql<number>`count(*)` })
      .from(tasks)
      .where(
        and(
          projectCond,
          or(
            and(openCond, gte(tasks.dueDate, dayStart), lt(tasks.dueDate, dayEnd)),
            eq(tasks.status, "EM_ANDAMENTO"),
          ),
        ),
      ),
  ]);

  const counts = new Map(byStatus.map((r) => [r.status, Number(r.count ?? 0)]));
  const pending = (counts.get("A_FAZER") ?? 0) + (counts.get("EM_ANDAMENTO") ?? 0);
  return {
    pending,
    inProgress: counts.get("EM_ANDAMENTO") ?? 0,
    completed: counts.get("CONCLUIDA") ?? 0,
    overdue: Number(overdueRow[0]?.count ?? 0),
    dueToday: Number(dueTodayRow[0]?.count ?? 0),
    todayOrInProgress: Number(todayOrInProgressRow[0]?.count ?? 0),
  };
}

export type ProjectMetrics = {
  total: number;
  active: number;
  completed: number;
  paused: number;
  notStarted: number;
  archived: number;
};

export async function getProjectMetrics(): Promise<ProjectMetrics> {
  const rows = await db
    .select({ status: projects.status, count: sql<number>`count(*)` })
    .from(projects)
    .groupBy(projects.status);
  const counts = new Map(rows.map((r) => [r.status, Number(r.count ?? 0)]));
  const total = [...counts.values()].reduce((sum, n) => sum + n, 0);
  return {
    total,
    active: counts.get("active") ?? 0,
    completed: counts.get("completed") ?? 0,
    paused: counts.get("paused") ?? 0,
    notStarted: counts.get("not_started") ?? 0,
    archived: counts.get("archived") ?? 0,
  };
}

export type QaMetrics = {
  total: number;
  approved: number;
  reproved: number;
  blocked: number;
  notExecuted: number;
  /** APROVADO + REPROVADO + BLOQUEADO (denominador da taxa). */
  considered: number;
  approvalRate: number;
};

export async function getQaMetrics(options: { start?: Date | null; endExclusive?: Date | null } = {}): Promise<QaMetrics> {
  const conds = [];
  if (options.start) conds.push(gte(qaExecutions.executedAt, options.start));
  if (options.endExclusive) conds.push(lt(qaExecutions.executedAt, options.endExclusive));
  const rows = await db
    .select({ result: qaExecutions.result, count: sql<number>`count(*)` })
    .from(qaExecutions)
    .where(conds.length ? and(...conds) : undefined)
    .groupBy(qaExecutions.result);
  const counts = new Map(rows.map((r) => [r.result, Number(r.count ?? 0)]));
  const approved = counts.get("APROVADO") ?? 0;
  const reproved = counts.get("REPROVADO") ?? 0;
  const blocked = counts.get("BLOQUEADO") ?? 0;
  const considered = approved + reproved + blocked;
  return {
    total: [...counts.values()].reduce((sum, n) => sum + n, 0),
    approved,
    reproved,
    blocked,
    notExecuted: counts.get("NAO_EXECUTADO") ?? 0,
    considered,
    approvalRate: considered ? Math.round((approved / considered) * 100) : 0,
  };
}

/** Demandas EM_ANDAMENTO sem atualização há `days` dias (todos os tipos). */
export async function getStaleDemandsCount(days = 14, now: Date = new Date()): Promise<number> {
  const cutoff = new Date(now.getTime() - days * 86_400_000);
  const [row] = await db
    .select({ count: sql<number>`count(*)` })
    .from(demands)
    .where(and(eq(demands.status, "EM_ANDAMENTO"), lt(demands.updatedAt, cutoff)));
  return Number(row?.count ?? 0);
}

export type CoreMetrics = {
  projects: ProjectMetrics;
  demands: DemandMetrics;
  tasks: TaskMetrics;
  qa: QaMetrics;
};

/** Indicadores compartilhados (estado atual, sem período) para dashboard/work/assistente. */
export async function getCoreMetrics(options: { projectId?: string; now?: Date } = {}): Promise<CoreMetrics> {
  const [projectsMetrics, demandMetrics, taskMetrics, qaMetrics] = await Promise.all([
    getProjectMetrics(),
    getDemandMetrics({ projectId: options.projectId }),
    getTaskMetrics({ projectId: options.projectId, now: options.now }),
    getQaMetrics(),
  ]);
  return { projects: projectsMetrics, demands: demandMetrics, tasks: taskMetrics, qa: qaMetrics };
}

export { demandPriorityValues, demandStatusValues, demandTypeValues, projectStatusValues };

/* ============================ Saúde dos projetos (Etapa 6) ============================ */

export type ProjectHealthLevel = "healthy" | "attention" | "critical" | "unknown";

export type ProjectHealthFactor = { key: string; label: string; penalty: number; detail: string };

export type ProjectHealth = {
  projectId: string;
  projectName: string;
  /** null quando não há dados suficientes (activityCount = 0). */
  score: number | null;
  level: ProjectHealthLevel;
  factors: ProjectHealthFactor[];
  activityCount: number;
};

const HEALTH_WEIGHTS = {
  overdueStageEach: 10,
  overdueStageCap: 30,
  scheduleGap: 10,
  urgentBugEach: 8,
  urgentBugCap: 24,
  criticalSeverityEach: 6,
  criticalSeverityCap: 18,
  overdueTaskEach: 2,
  overdueTaskCap: 20,
  overdueDemandEach: 3,
  overdueDemandCap: 15,
  qaBadEach: 4,
  qaBadCap: 12,
  projectOverdue: 15,
  inactivity: 10,
} as const;

/** Classificação pura (testável): sem atividade -> "unknown" (nunca crítico por ausência de dados). */
export function classifyProjectHealth(totalPenalty: number, activityCount: number): { score: number | null; level: ProjectHealthLevel } {
  if (activityCount <= 0) return { score: null, level: "unknown" };
  const score = Math.max(0, Math.min(100, 100 - totalPenalty));
  return { score, level: score >= 80 ? "healthy" : score >= 55 ? "attention" : "critical" };
}

type HealthProjectRow = {
  id: string;
  name: string;
  status: string;
  endDate: Date | null;
  createdAt: Date;
  updatedAt: Date;
};

export function computeProjectHealth(
  project: HealthProjectRow,
  input: {
    overdueStages: number;
    totalStages: number;
    stagesDueByNow: number;
    stagesCompleted: number;
    urgentOpenBugs: number;
    criticalSeverityOpenBugs: number;
    overdueTasks: number;
    overdueDemands: number;
    qaBadRecent: number;
    lastActivityAt: Date | null;
    activityCount: number;
    now: Date;
  },
): ProjectHealth {
  const factors: ProjectHealthFactor[] = [];
  const add = (key: string, label: string, penalty: number, detail: string) => {
    if (penalty > 0) factors.push({ key, label, penalty, detail });
  };
  add("overdueStages", "Etapas atrasadas", Math.min(input.overdueStages * HEALTH_WEIGHTS.overdueStageEach, HEALTH_WEIGHTS.overdueStageCap), `${input.overdueStages} etapa(s) com prazo vencido e não concluída(s)`);
  if (input.totalStages >= 3) {
    const planned = input.stagesDueByNow / input.totalStages;
    const realized = input.stagesCompleted / input.totalStages;
    if (planned - realized > 0.3) {
      add("scheduleGap", "Atraso de cronograma", HEALTH_WEIGHTS.scheduleGap, `${Math.round(planned * 100)}% das etapas deveriam estar concluídas; realizado: ${Math.round(realized * 100)}%`);
    }
  }
  add("urgentBugs", "Bugs urgentes/críticos abertos", Math.min(input.urgentOpenBugs * HEALTH_WEIGHTS.urgentBugEach, HEALTH_WEIGHTS.urgentBugCap), `${input.urgentOpenBugs} bug(s) aberto(s) com prioridade URGENTE/CRÍTICA`);
  add("criticalSeverity", "Bugs severidade crítica", Math.min(input.criticalSeverityOpenBugs * HEALTH_WEIGHTS.criticalSeverityEach, HEALTH_WEIGHTS.criticalSeverityCap), `${input.criticalSeverityOpenBugs} bug(s) aberto(s) com severidade CRITICAL`);
  add("overdueTasks", "Tarefas atrasadas", Math.min(input.overdueTasks * HEALTH_WEIGHTS.overdueTaskEach, HEALTH_WEIGHTS.overdueTaskCap), `${input.overdueTasks} tarefa(s) aberta(s) com prazo vencido`);
  add("overdueDemands", "Demandas atrasadas", Math.min(input.overdueDemands * HEALTH_WEIGHTS.overdueDemandEach, HEALTH_WEIGHTS.overdueDemandCap), `${input.overdueDemands} demanda(s) aberta(s) com prazo vencido`);
  add("qaBad", "QA reprovado/bloqueado recente", Math.min(input.qaBadRecent * HEALTH_WEIGHTS.qaBadEach, HEALTH_WEIGHTS.qaBadCap), `${input.qaBadRecent} execução(ões) REPROVADO/BLOQUEADO nos últimos 30 dias`);
  if (project.endDate && project.endDate < input.now && project.status !== "completed" && project.status !== "archived") {
    add("projectOverdue", "Projeto com prazo vencido", HEALTH_WEIGHTS.projectOverdue, `Prazo final em ${project.endDate.toISOString().slice(0, 10)} e status ${project.status}`);
  }
  if (input.lastActivityAt && input.now.getTime() - input.lastActivityAt.getTime() > 30 * 86_400_000) {
    add("inactivity", "Sem atividade há mais de 30 dias", HEALTH_WEIGHTS.inactivity, `Última atualização em ${input.lastActivityAt.toISOString().slice(0, 10)}`);
  }
  const totalPenalty = factors.reduce((sum, f) => sum + f.penalty, 0);
  const { score, level } = classifyProjectHealth(totalPenalty, input.activityCount);
  return { projectId: project.id, projectName: project.name, score, level, factors, activityCount: input.activityCount };
}

export async function listProjectHealth(now: Date = new Date()): Promise<ProjectHealth[]> {
  const { projectStages } = await import("@/lib/db/schema/project-planning");
  const todayKey = metricsTodayKey(now);
  const dayStart = zonedMidnight(todayKey, METRICS_TIMEZONE);
  const thirtyDaysAgo = new Date(now.getTime() - 30 * 86_400_000);

  const [projectRows, demandRows, taskRowsAgg, overdueTaskRows, stageRows, qaRows] = await Promise.all([
    db.select().from(projects),
    db
      .select({ type: demands.type, status: demands.status, priority: demands.priority, severity: demands.severity, dueDate: demands.dueDate, projectId: demands.projectId, bugStatus: bugDetails.status, updatedAt: demands.updatedAt })
      .from(demands)
      .leftJoin(bugDetails, eq(bugDetails.demandId, demands.id)),
    db
      .select({ projectId: tasks.projectId, status: tasks.status, count: sql<number>`count(*)`, lastActivity: sql<number>`max(${tasks.updatedAt})` })
      .from(tasks)
      .groupBy(tasks.projectId, tasks.status),
    db
      .select({ projectId: tasks.projectId, count: sql<number>`count(*)` })
      .from(tasks)
      .where(and(notInArray(tasks.status, ["CONCLUIDA", "CANCELADA"]), lt(tasks.dueDate, dayStart)))
      .groupBy(tasks.projectId),
    db.select({ projectId: projectStages.projectId, status: projectStages.status, endDate: projectStages.endDate, updatedAt: projectStages.updatedAt }).from(projectStages),
    db
      .select({ planId: qaExecutions.planId, result: qaExecutions.result, count: sql<number>`count(*)` })
      .from(qaExecutions)
      .innerJoin(await import("@/lib/db/schema/qa").then((m) => m.qaCases), eq(qaExecutions.caseId, (await import("@/lib/db/schema/qa")).qaCases.id))
      .where(gte(qaExecutions.executedAt, thirtyDaysAgo))
      .groupBy(qaExecutions.planId, qaExecutions.result),
  ]);

  // QA grouped by plan -> map plan to project (plans are per project).
  const { qaPlans } = await import("@/lib/db/schema/qa");
  const planRows = await db.select({ id: qaPlans.id, projectId: qaPlans.projectId }).from(qaPlans);
  const planToProject = new Map(planRows.map((p) => [p.id, p.projectId]));

  const stagesByProject = new Map<string, typeof stageRows>();
  for (const s of stageRows) {
    const list = stagesByProject.get(s.projectId) ?? [];
    list.push(s);
    stagesByProject.set(s.projectId, list);
  }
  const demandsByProject = new Map<string, typeof demandRows>();
  for (const d of demandRows) {
    if (!d.projectId) continue;
    const list = demandsByProject.get(d.projectId) ?? [];
    list.push(d);
    demandsByProject.set(d.projectId, list);
  }
  const taskCounts = new Map(taskRowsAgg.map((r) => [`${r.projectId}:${r.status}`, Number(r.count ?? 0)]));
  const taskLastActivity = new Map<string, number>();
  for (const r of taskRowsAgg) {
    if (!r.projectId) continue;
    const prev = taskLastActivity.get(r.projectId) ?? 0;
    taskLastActivity.set(r.projectId, Math.max(prev, Number(r.lastActivity ?? 0)));
  }
  const overdueTasksByProject = new Map(overdueTaskRows.map((r) => [String(r.projectId), Number(r.count ?? 0)]));
  const qaBadByProject = new Map<string, number>();
  for (const r of qaRows) {
    if (r.result !== "REPROVADO" && r.result !== "BLOQUEADO") continue;
    const pid = planToProject.get(r.planId);
    if (!pid) continue;
    qaBadByProject.set(pid, (qaBadByProject.get(pid) ?? 0) + Number(r.count ?? 0));
  }

  return projectRows.map((project) => {
    const pDemands = demandsByProject.get(project.id) ?? [];
    const openDemands = pDemands.filter((d) => isDemandOpen(d.status));
    let urgentOpenBugs = 0;
    let criticalSeverityOpenBugs = 0;
    let lastActivityMs = project.updatedAt.getTime();
    for (const d of pDemands) {
      lastActivityMs = Math.max(lastActivityMs, d.updatedAt.getTime());
      if (d.type !== "BUG") continue;
      const open = isBugOpenEffective(d.status, d.bugStatus);
      if (!open) continue;
      if (d.priority === "URGENTE" || d.priority === "CRITICA") urgentOpenBugs += 1;
      if (d.severity === "CRITICAL") criticalSeverityOpenBugs += 1;
    }
    const pStages = stagesByProject.get(project.id) ?? [];
    let overdueStages = 0;
    let stagesDueByNow = 0;
    let stagesCompleted = 0;
    for (const s of pStages) {
      lastActivityMs = Math.max(lastActivityMs, s.updatedAt.getTime());
      if (s.status === "CONCLUIDA") stagesCompleted += 1;
      if (s.endDate && s.endDate < dayStart) {
        stagesDueByNow += 1;
        if (s.status === "PLANEJADA" || s.status === "EM_ANDAMENTO") overdueStages += 1;
      }
    }
    const taskTotal =
      (taskCounts.get(`${project.id}:A_FAZER`) ?? 0) +
      (taskCounts.get(`${project.id}:EM_ANDAMENTO`) ?? 0) +
      (taskCounts.get(`${project.id}:CONCLUIDA`) ?? 0) +
      (taskCounts.get(`${project.id}:CANCELADA`) ?? 0);
    const activityCount = taskTotal + pDemands.length + pStages.length + (qaBadByProject.get(project.id) ?? 0);
    return computeProjectHealth(project, {
      overdueStages,
      totalStages: pStages.length,
      stagesDueByNow,
      stagesCompleted,
      urgentOpenBugs,
      criticalSeverityOpenBugs,
      overdueTasks: overdueTasksByProject.get(project.id) ?? 0,
      overdueDemands: openDemands.filter((d) => d.dueDate && d.dueDate < dayStart).length,
      qaBadRecent: qaBadByProject.get(project.id) ?? 0,
      lastActivityAt: new Date(lastActivityMs),
      activityCount,
      now,
    });
  });
}

export async function getProjectHealth(projectId: string, now: Date = new Date()): Promise<ProjectHealth | null> {
  const all = await listProjectHealth(now);
  return all.find((h) => h.projectId === projectId) ?? null;
}
