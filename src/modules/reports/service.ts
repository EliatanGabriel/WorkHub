import { and, desc, eq, gte, isNotNull, lte, ne, sql, type SQL } from "drizzle-orm";
import { db } from "@/lib/db/client";
import { activityLogs, calendarEvents, categories, demands, projectVersions, projects, qaCases, qaExecutions, qaPlans, qaSuites, tasks, users } from "@/lib/db/schema";
import { demandPriorityValues, demandStatusValues, demandTypeValues } from "@/lib/db/schema/demands";
import { projectStatusValues } from "@/lib/db/schema/projects";
import { qaPlatformValues } from "@/lib/db/schema/qa";
import { taskPriorityValues, taskStatusValues, taskTypeValues } from "@/lib/db/schema/organization";
import type { ReportFilters } from "./filters";
import { BUG_AGING_STALE_DAYS, bugAgeDays, bugAging, caseExecutionCoverage, countBy, fillCounts, groupByDay, qaApprovalRate, retestExecutions, retestRate } from "./calculations";
import { DEMAND_PRIORITY_ORDER, isBugOpenEffective, isDemandOpen } from "@/modules/metrics/service";
import { bugDetails } from "@/lib/db/schema";

function projectConditions(f: ReportFilters): SQL | undefined {
  const cond: SQL[] = [];
  if (f.projectId) cond.push(eq(projects.id, f.projectId));
  if (f.status && projectStatusValues.includes(f.status as (typeof projectStatusValues)[number])) {
    cond.push(eq(projects.status, f.status as (typeof projectStatusValues)[number]));
  }
  if (f.from) cond.push(gte(projects.createdAt, f.from));
  if (f.to) cond.push(lte(projects.createdAt, f.to));
  return cond.length ? and(...cond) : undefined;
}

function demandConditions(f: ReportFilters): SQL | undefined {
  const cond: SQL[] = [];
  if (f.projectId) cond.push(eq(demands.projectId, f.projectId));
  if (f.status && demandStatusValues.includes(f.status as (typeof demandStatusValues)[number])) {
    cond.push(eq(demands.status, f.status as (typeof demandStatusValues)[number]));
  }
  if (f.priority && demandPriorityValues.includes(f.priority as (typeof demandPriorityValues)[number])) {
    cond.push(eq(demands.priority, f.priority as (typeof demandPriorityValues)[number]));
  }
  if (f.type && demandTypeValues.includes(f.type as (typeof demandTypeValues)[number])) {
    cond.push(eq(demands.type, f.type as (typeof demandTypeValues)[number]));
  }
  if (f.demandId) cond.push(eq(demands.id, f.demandId));
  if (f.bugOnly) cond.push(eq(demands.type, "BUG"));
  if (f.from) cond.push(gte(demands.createdAt, f.from));
  if (f.to) cond.push(lte(demands.createdAt, f.to));
  return cond.length ? and(...cond) : undefined;
}

function taskConditions(f: ReportFilters): SQL | undefined {
  const cond: SQL[] = [];
  if (f.projectId) cond.push(eq(tasks.projectId, f.projectId));
  if (f.status && taskStatusValues.includes(f.status as (typeof taskStatusValues)[number])) {
    cond.push(eq(tasks.status, f.status as (typeof taskStatusValues)[number]));
  }
  if (f.priority && taskPriorityValues.includes(f.priority as (typeof taskPriorityValues)[number])) {
    cond.push(eq(tasks.priority, f.priority as (typeof taskPriorityValues)[number]));
  }
  if (f.type && taskTypeValues.includes(f.type as (typeof taskTypeValues)[number])) {
    cond.push(eq(tasks.type, f.type as (typeof taskTypeValues)[number]));
  }
  if (f.from) cond.push(gte(tasks.createdAt, f.from));
  if (f.to) cond.push(lte(tasks.createdAt, f.to));
  return cond.length ? and(...cond) : undefined;
}

function qaExecutionConditions(f: ReportFilters): SQL | undefined {
  const cond: SQL[] = [];
  if (f.projectId) cond.push(eq(qaCases.projectId, f.projectId));
  if (f.planId) cond.push(eq(qaExecutions.planId, f.planId));
  if (f.suiteId) cond.push(eq(qaExecutions.suiteId, f.suiteId));
  if (f.caseId) cond.push(eq(qaExecutions.caseId, f.caseId));
  if (f.projectVersionId) cond.push(eq(qaExecutions.projectVersionId, f.projectVersionId));
  if (f.platform && qaPlatformValues.includes(f.platform as (typeof qaPlatformValues)[number])) {
    cond.push(eq(qaExecutions.platform, f.platform as (typeof qaPlatformValues)[number]));
  }
  if (f.demandId) cond.push(eq(qaExecutions.demandId, f.demandId));
  if (f.bugOnly) cond.push(isNotNull(qaExecutions.demandId));
  if (f.from) cond.push(gte(qaExecutions.executedAt, f.from));
  if (f.to) cond.push(lte(qaExecutions.executedAt, f.to));
  return cond.length ? and(...cond) : undefined;
}

function qaCaseConditions(f: ReportFilters): SQL | undefined {
  const cond: SQL[] = [];
  if (f.projectId) cond.push(eq(qaCases.projectId, f.projectId));
  if (f.planId) cond.push(eq(qaCases.planId, f.planId));
  if (f.suiteId) cond.push(eq(qaCases.suiteId, f.suiteId));
  if (f.caseId) cond.push(eq(qaCases.id, f.caseId));
  if (f.demandId) cond.push(eq(qaCases.demandId, f.demandId));
  if (f.bugOnly) cond.push(isNotNull(qaCases.demandId));
  return cond.length ? and(...cond) : undefined;
}

export type ReportOption = { id: string; label: string };

export async function getReportFilterOptions(filters: { projectId?: string; planId?: string } = {}) {
  const [projectRows, planRows, suiteRows, caseRows, versionRows, demandRows] = await Promise.all([
    db.select({ id: projects.id, name: projects.name }).from(projects).orderBy(projects.name),
    db.select({ id: qaPlans.id, name: qaPlans.name }).from(qaPlans)
      .where(filters.projectId ? eq(qaPlans.projectId, filters.projectId) : undefined).orderBy(qaPlans.name),
    db.select({ id: qaSuites.id, name: qaSuites.name }).from(qaSuites)
      .where(filters.planId ? eq(qaSuites.planId, filters.planId) : undefined).orderBy(qaSuites.sortOrder, qaSuites.name),
    db.select({ id: qaCases.id, code: qaCases.code, title: qaCases.title }).from(qaCases)
      .where(and(filters.projectId ? eq(qaCases.projectId, filters.projectId) : undefined, filters.planId ? eq(qaCases.planId, filters.planId) : undefined))
      .orderBy(qaCases.code),
    db.select({ id: projectVersions.id, name: projectVersions.name }).from(projectVersions)
      .where(filters.projectId ? eq(projectVersions.projectId, filters.projectId) : undefined).orderBy(projectVersions.name),
    db.select({ id: demands.id, title: demands.title }).from(demands)
      .where(filters.projectId ? eq(demands.projectId, filters.projectId) : undefined).orderBy(demands.title),
  ]);
  const toOptions = (rows: { id: string; name: string }[]): ReportOption[] => rows.map((r) => ({ id: r.id, label: r.name }));
  return {
    projects: toOptions(projectRows),
    plans: toOptions(planRows),
    suites: toOptions(suiteRows),
    cases: caseRows.map((r) => ({ id: r.id, label: `${r.code} · ${r.title}` })),
    versions: toOptions(versionRows),
    demands: demandRows.map((r) => ({ id: r.id, label: r.title })),
  };
}

export async function getDashboardData(f: ReportFilters = {}) {
  const now = new Date();
  const [allProjects, allDemands, allTasks, allEvents, qa] = await Promise.all([
    db.select().from(projects).where(projectConditions(f)),
    db.select().from(demands).where(demandConditions(f)),
    db.select({ task: tasks, category: categories }).from(tasks)
      .leftJoin(categories, eq(tasks.categoryId, categories.id))
      .where(taskConditions(f)),
    db.select({ event: calendarEvents, project: projects }).from(calendarEvents)
      .leftJoin(projects, eq(calendarEvents.projectId, projects.id))
      .where(and(gte(calendarEvents.startAt, now), f.projectId ? eq(calendarEvents.projectId, f.projectId) : undefined))
      .orderBy(calendarEvents.startAt).limit(5),
    getQaReport(f),
  ]);

  const todayStart = new Date();
  todayStart.setHours(0, 0, 0, 0);

  const proj = {
    total: allProjects.length,
    active: allProjects.filter((p) => p.status === "active").length,
    completed: allProjects.filter((p) => p.status === "completed").length,
    archived: allProjects.filter((p) => p.status === "archived").length,
    byStatus: fillCounts(countBy(allProjects, (p) => p.status), ["active", "paused", "completed", "archived"]),
  };
  const dem = {
    total: allDemands.length,
    open: allDemands.filter((d) => isDemandOpen(d.status)).length,
    inProgress: allDemands.filter((d) => d.status === "EM_ANDAMENTO").length,
    review: allDemands.filter((d) => d.status === "EM_REVISAO").length,
    completed: allDemands.filter((d) => d.status === "CONCLUIDA").length,
    bugs: allDemands.filter((d) => d.type === "BUG").length,
    byPriority: fillCounts(countBy(allDemands, (d) => d.priority), [...DEMAND_PRIORITY_ORDER]),
    byStatus: fillCounts(countBy(allDemands, (d) => d.status), ["BACKLOG", "A_FAZER", "EM_ANDAMENTO", "EM_REVISAO", "CONCLUIDA", "CANCELADA"]),
  };
  const org = {
    pending: allTasks.filter((t) => ["A_FAZER", "EM_ANDAMENTO"].includes(t.task.status)).length,
    completed: allTasks.filter((t) => t.task.status === "CONCLUIDA").length,
    overdue: allTasks.filter((t) => t.task.dueDate && t.task.dueDate < todayStart && !["CONCLUIDA", "CANCELADA"].includes(t.task.status)).length,
    upcoming: allTasks.filter((t) => t.task.dueDate && t.task.dueDate >= now && !["CONCLUIDA", "CANCELADA"].includes(t.task.status))
      .sort((a, b) => (a.task.dueDate?.getTime() ?? 0) - (b.task.dueDate?.getTime() ?? 0))
      .slice(0, 5)
      .map(({ task, category }) => ({ id: task.id, title: task.title, dueDate: task.dueDate, dueTime: task.dueTime, category: category?.name ?? null })),
    nextEvents: allEvents.map(({ event, project }) => ({ id: event.id, title: event.title, startAt: event.startAt, project: project?.name ?? null })),
  };

  const recent = await getRecentActivities(12, f);
  return { projects: proj, demands: dem, qa, organization: org, recent };
}

export async function getOverviewSummary(f: ReportFilters = {}) {
  const nowStart = new Date();
  nowStart.setHours(0, 0, 0, 0);
  const [projectCount, demandCount, qaRows, caseRows, bugRows, completedCount, overdueCount] = await Promise.all([
    db.select({ value: sql<number>`count(*)` }).from(projects).where(projectConditions(f)),
    db.select({ value: sql<number>`count(*)` }).from(demands).where(demandConditions(f)),
    db.select({ execution: qaExecutions }).from(qaExecutions)
      .leftJoin(qaCases, eq(qaExecutions.caseId, qaCases.id))
      .where(qaExecutionConditions(f)),
    db.select({ id: qaCases.id }).from(qaCases).where(qaCaseConditions(f)),
    db.select({ demand: demands, bugStatus: bugDetails.status })
      .from(demands)
      .leftJoin(bugDetails, eq(bugDetails.demandId, demands.id))
      .where(demandConditions({ ...f, type: "BUG" })),
    db.select({ value: sql<number>`count(*)` }).from(tasks).where(and(taskConditions(f), eq(tasks.status, "CONCLUIDA"))),
    db.select({ value: sql<number>`count(*)` }).from(tasks)
      .where(and(taskConditions(f), sql`${tasks.dueDate} < ${nowStart.getTime()}`, ne(tasks.status, "CONCLUIDA"), ne(tasks.status, "CANCELADA"))),
  ]);
  const executions = qaRows.map((r) => r.execution);
  const byResult = countBy(executions, (e) => e.result);
  const resultCount = (result: string) => byResult.find((r) => r.key === result)?.count ?? 0;
  const coverage = caseExecutionCoverage(caseRows, executions);
  const canonicalOpenBugRows = bugRows.filter((r) => isBugOpenEffective(r.demand.status, r.bugStatus));
  const aging = bugAging(canonicalOpenBugRows.map((r) => r.demand), new Date(), BUG_AGING_STALE_DAYS);
  const linkedBugs = new Set(executions.map((e) => e.demandId).filter((id): id is string => !!id)).size;
  return {
    projects: Number(projectCount[0]?.value ?? 0),
    demands: Number(demandCount[0]?.value ?? 0),
    executions: executions.length,
    approvalRate: qaApprovalRate(resultCount("APROVADO"), resultCount("REPROVADO"), resultCount("BLOQUEADO")),
    completedTasks: Number(completedCount[0]?.value ?? 0),
    overdueTasks: Number(overdueCount[0]?.value ?? 0),
    totalCases: coverage.totalCases,
    coveredCases: coverage.coveredCases,
    uncoveredCases: coverage.uncoveredCases,
    coverageRate: coverage.coverageRate,
    oldBugs: aging.stale,
    openBugs: canonicalOpenBugRows.length,
    retests: retestExecutions(executions).length,
    retestRate: retestRate(executions),
    linkedBugs,
  };
}

export async function getProjectsReport(f: ReportFilters = {}) {
  const [allProjects, allDemands] = await Promise.all([
    db.select().from(projects).where(projectConditions(f)),
    db.select().from(demands).where(demandConditions(f)),
  ]);
  const demandsByProject = new Map<string, typeof allDemands>();
  for (const demand of allDemands) {
    const key = demand.projectId ?? "";
    const list = demandsByProject.get(key) ?? [];
    list.push(demand);
    demandsByProject.set(key, list);
  }
  const byStatus = fillCounts(countBy(allProjects, (p) => p.status), ["active", "paused", "completed", "archived"]);
  const byPriority = fillCounts(countBy(allDemands, (d) => d.priority), [...DEMAND_PRIORITY_ORDER]);
  const byProject = allProjects.map((p) => ({ name: p.name, count: demandsByProject.get(p.id)?.length ?? 0 })).sort((a, b) => b.count - a.count);
  const evolution = groupByDay(allDemands, (d) => d.createdAt);
  const table = allProjects.map((p) => {
    const rel = demandsByProject.get(p.id) ?? [];
    return { id: p.id, name: p.name, status: p.status, demands: rel.length, open: rel.filter((d) => isDemandOpen(d.status)).length, bugs: rel.filter((d) => d.type === "BUG").length };
  });
  return { byStatus, byPriority, byProject, evolution, table };
}

export async function getBugsReport(f: ReportFilters = {}) {
  const rows = await db.select({ demand: demands, project: projects }).from(demands)
    .leftJoin(projects, eq(demands.projectId, projects.id))
    .where(demandConditions(f));
  const nowStart = new Date();
  nowStart.setHours(0, 0, 0, 0);
  const resolvedBugs = rows.map((r) => r.demand).filter((d) => d.type === "BUG" && (d.completedAt ?? d.resolvedAt));
  const resolutionDays = resolvedBugs.map((d) => Math.max(0, (d.completedAt ?? d.resolvedAt)!.getTime() - d.createdAt.getTime()) / 86_400_000);
  return {
    resolvedCount: resolvedBugs.length,
    avgResolutionDays: resolutionDays.length ? Math.round((resolutionDays.reduce((s, v) => s + v, 0) / resolutionDays.length) * 10) / 10 : null,
    byStatus: fillCounts(countBy(rows.map((r) => r.demand), (d) => d.status), ["BACKLOG", "A_FAZER", "EM_ANDAMENTO", "EM_REVISAO", "CONCLUIDA", "CANCELADA"]),
    byType: fillCounts(countBy(rows.map((r) => r.demand), (d) => d.type), ["BUG", "MELHORIA", "IMPLEMENTACAO", "TAREFA"]),
    bugsByPriority: fillCounts(countBy(rows.map((r) => r.demand).filter((d) => d.type === "BUG"), (d) => d.priority), [...DEMAND_PRIORITY_ORDER]),
    byProject: countBy(rows, (r) => r.project?.name ?? "Sem projeto").sort((a, b) => b.count - a.count),
    overdue: rows.filter(({ demand }) => demand.dueDate && demand.dueDate < nowStart && !["CONCLUIDA", "CANCELADA"].includes(demand.status)).map(({ demand, project }) => ({ id: demand.id, title: demand.title, project: project?.name ?? "—", priority: demand.priority, dueDate: demand.dueDate, status: demand.status })),
    table: rows.map(({ demand, project }) => ({ id: demand.id, title: demand.title, project: project?.name ?? "—", type: demand.type, priority: demand.priority, status: demand.status, dueDate: demand.dueDate })),
  };
}

export async function getQaReport(f: ReportFilters = {}) {
  const whereExec = qaExecutionConditions(f);
  const [execRows, caseRows, bugRows] = await Promise.all([
    db.select({ execution: qaExecutions, case: qaCases, project: projects, plan: qaPlans, suite: qaSuites, version: projectVersions, demand: demands }).from(qaExecutions)
      .leftJoin(qaCases, eq(qaExecutions.caseId, qaCases.id))
      .leftJoin(projects, eq(qaCases.projectId, projects.id))
      .leftJoin(qaPlans, eq(qaExecutions.planId, qaPlans.id))
      .leftJoin(qaSuites, eq(qaExecutions.suiteId, qaSuites.id))
      .leftJoin(projectVersions, eq(qaExecutions.projectVersionId, projectVersions.id))
      .leftJoin(demands, eq(qaExecutions.demandId, demands.id))
      .where(whereExec),
    db.select({ case: qaCases, project: projects }).from(qaCases)
      .leftJoin(projects, eq(qaCases.projectId, projects.id))
      .where(qaCaseConditions(f)),
    db.select({ demand: demands, bugStatus: bugDetails.status })
      .from(demands)
      .leftJoin(bugDetails, eq(bugDetails.demandId, demands.id))
      .where(demandConditions({ ...f, type: "BUG" })),
  ]);
  const executions = execRows.map((e) => e.execution);
  const tableRows = [...execRows]
    .sort((a, b) => (b.execution.executedAt?.getTime() ?? 0) - (a.execution.executedAt?.getTime() ?? 0))
    .slice(0, 200);
  const byResult = fillCounts(countBy(executions, (e) => e.result), ["APROVADO", "REPROVADO", "BLOQUEADO", "NAO_EXECUTADO"]);
  const approved = executions.filter((e) => e.result === "APROVADO").length;
  const reproved = executions.filter((e) => e.result === "REPROVADO").length;
  const blocked = executions.filter((e) => e.result === "BLOQUEADO").length;
  const approvalRate = qaApprovalRate(approved, reproved, blocked);
  const byDay = groupByDay(executions, (e) => e.executedAt);
  const byProject = countBy(execRows, (e) => e.project?.name ?? "Sem projeto").sort((a, b) => b.count - a.count);

  const lastByCase = new Map<string, typeof execRows[number]>();
  for (const e of execRows) {
    const prev = lastByCase.get(e.execution.caseId);
    if (!prev || e.execution.executedAt > prev.execution.executedAt) lastByCase.set(e.execution.caseId, e);
  }
  const lastResults = fillCounts(countBy([...lastByCase.values()].map((e) => e.execution), (e) => e.result), ["APROVADO", "REPROVADO", "BLOQUEADO", "NAO_EXECUTADO"]);
  const mostFailed = countBy(execRows.filter((e) => e.execution.result === "REPROVADO"), (e) => e.case?.code ?? e.execution.caseId).sort((a, b) => b.count - a.count).slice(0, 10);

  const coverage = caseExecutionCoverage(caseRows.map((r) => r.case), executions);
  const now = new Date();
  const canonicalOpenBugRowsQa = bugRows.filter((r) => isBugOpenEffective(r.demand.status, r.bugStatus));
  const aging = bugAging(canonicalOpenBugRowsQa.map((r) => r.demand), now, BUG_AGING_STALE_DAYS);
  const oldBugRows = canonicalOpenBugRowsQa.map(({ demand }) => ({ id: demand.id, title: demand.title, ageDays: bugAgeDays(demand, now) }))
    .filter((b) => b.ageDays >= BUG_AGING_STALE_DAYS).sort((a, b) => b.ageDays - a.ageDays);
  const retests = retestExecutions(executions);
  const retestIds = new Set(retests.map((r) => r.id));
  const linkedBugs = new Set(executions.map((e) => e.demandId).filter((id): id is string => !!id)).size;

  return {
    totalCases: coverage.totalCases,
    coveredCases: coverage.coveredCases,
    uncoveredCases: coverage.uncoveredCases,
    coverageRate: coverage.coverageRate,
    coverage,
    totalExecutions: execRows.length,
    APROVADO: byResult.find((r) => r.key === "APROVADO")?.count ?? 0,
    REPROVADO: byResult.find((r) => r.key === "REPROVADO")?.count ?? 0,
    BLOQUEADO: byResult.find((r) => r.key === "BLOQUEADO")?.count ?? 0,
    NAO_EXECUTADO: byResult.find((r) => r.key === "NAO_EXECUTADO")?.count ?? 0,
    approvalRate,
    bugsFromTests: executions.filter((e) => !!e.demandId).length,
    linkedBugs,
    oldBugs: aging.stale,
    openBugs: canonicalOpenBugRowsQa.length,
    bugsAging: aging,
    oldBugRows,
    retests: retests.length,
    retestRate: retestRate(executions),
    byResult, byDay, byProject, lastResults, mostFailed,
    table: tableRows.map(({ execution, case: c, project, plan, suite, version, demand }) => ({
      id: execution.id,
      caseCode: c?.code ?? "—",
      project: project?.name ?? "—",
      result: execution.result,
      executedAt: execution.executedAt,
      bug: !!execution.demandId,
      plan: plan?.name ?? "—",
      suite: suite?.name ?? "—",
      version: version?.name ?? execution.testedVersion ?? "—",
      platform: execution.platform,
      demand: demand?.title ?? "—",
      retest: retestIds.has(execution.id),
    })),
  };
}

export async function getProductivityReport(f: ReportFilters = {}) {
  const rows = await db.select({ task: tasks, category: categories, project: projects, assignee: users }).from(tasks)
    .leftJoin(categories, eq(tasks.categoryId, categories.id))
    .leftJoin(projects, eq(tasks.projectId, projects.id))
    .leftJoin(users, eq(tasks.assigneeId, users.id))
    .where(taskConditions(f));
  const nowStart = new Date();
  nowStart.setHours(0, 0, 0, 0);
  const completed = rows.filter((r) => r.task.status === "CONCLUIDA");
  return {
    completedByPeriod: groupByDay(completed.map((r) => r.task), (t) => t.completedAt ?? t.updatedAt),
    overdue: rows.filter((r) => r.task.dueDate && r.task.dueDate < nowStart && !["CONCLUIDA", "CANCELADA"].includes(r.task.status)).length,
    byCategory: countBy(rows, (r) => r.category?.name ?? "Sem categoria").sort((a, b) => b.count - a.count),
    byPriority: fillCounts(countBy(rows.map((r) => r.task), (t) => t.priority), ["BAIXA", "MEDIA", "ALTA", "CRITICA"]),
    byAssignee: (() => {
      const byKey = new Map<string, { assignee: string; completed: number; open: number; overdue: number }>();
      for (const r of rows) {
        const name = r.assignee?.name ?? "Sem responsável";
        const entry = byKey.get(name) ?? { assignee: name, completed: 0, open: 0, overdue: 0 };
        if (r.task.status === "CONCLUIDA") entry.completed += 1;
        else if (r.task.status !== "CANCELADA") {
          entry.open += 1;
          if (r.task.dueDate && r.task.dueDate < nowStart) entry.overdue += 1;
        }
        byKey.set(name, entry);
      }
      return [...byKey.values()].sort((a, b) => b.completed - a.completed);
    })(),
    table: rows.map(({ task, category, project }) => ({ id: task.id, title: task.title, project: project?.name ?? "—", category: category?.name ?? "—", priority: task.priority, status: task.status, dueDate: task.dueDate })),
  };
}

export type RecentActivity = {
  id: string;
  date: Date;
  text: string;
  href?: string;
  entityType: string;
  action: string;
};

const ACTIVITY_PHRASES: Record<string, Record<string, string>> = {
  project: { created: "Projeto criado", updated: "Projeto atualizado", archived: "Projeto arquivado", deleted: "Projeto excluído" },
  milestone: { created: "Marco criado", updated: "Marco atualizado", deleted: "Marco excluído" },
  demand: {
    created: "Bug criada",
    updated: "Bug atualizada",
    status_changed: "Status de bug atualizado",
    bug_created_from_qa: "Bug registrado a partir de um teste",
    deleted: "Bug excluída",
  },
  task: {
    created: "Tarefa criada",
    updated: "Tarefa atualizada",
    completed: "Tarefa concluída",
    status_changed: "Status de tarefa atualizado",
    deleted: "Tarefa excluída",
  },
  task_dependency: { created: "Dependência adicionada", deleted: "Dependência removida" },
  qa_execution: { qa_executed: "Teste executado" },
  qa_run: { qa_batch_executed: "Rodada de testes executada" },
  inbox_item: { created: "Item adicionado à caixa de entrada", converted: "Item da caixa de entrada convertido" },
  task_recurrence: { configured: "Recorrência configurada" },
  task_occurrences: { generated: "Tarefas recorrentes geradas" },
  timer: { started: "Cronômetro iniciado" },
  time_entry: { created: "Tempo registrado" },
  release: { created: "Versão criada", updated: "Versão atualizada" },
  bug: { created: "Bug registrado", updated: "Bug atualizado" },
  workflow_stage: { created: "Etapa de workflow criada" },
  template: { created: "Modelo criado", instantiated: "Modelo aplicado" },
};

const QA_RESULT_PHRASE: Record<string, string> = {
  APROVADO: "Teste aprovado",
  REPROVADO: "Teste reprovado",
  BLOQUEADO: "Teste bloqueado",
  NAO_EXECUTADO: "Teste não executado",
};

function readMetadata(metadata: unknown, keys: string[]): string | null {
  if (!metadata || typeof metadata !== "object") return null;
  const record = metadata as Record<string, unknown>;
  for (const key of keys) {
    const value = record[key];
    if (typeof value === "string" && value.trim()) return value;
  }
  return null;
}

function describeActivity(log: { action: string; entityType: string; metadata: unknown }) {
  const { action, entityType } = log;
  if (action.startsWith("settings.")) return "Configurações atualizadas.";
  if (action.startsWith("backup.")) return "Backup iniciado.";
  if (action === "qa_executed") {
    const result = readMetadata(log.metadata, ["result"]);
    const isRetest = log.metadata && typeof log.metadata === "object" && Boolean((log.metadata as Record<string, unknown>).isRetest);
    return `${isRetest ? "Reteste: " : ""}${QA_RESULT_PHRASE[result ?? ""] ?? "Teste executado."}`;
  }
  if (action === "qa_batch_executed") {
    const total = log.metadata && typeof log.metadata === "object" ? (log.metadata as Record<string, unknown>).totalCases : null;
    return typeof total === "number" ? `Rodada de testes executada com ${total} caso(s).` : "Rodada de testes executada.";
  }

  const phrase = ACTIVITY_PHRASES[entityType]?.[action];
  if (!phrase) {
    const entity = entityType.replaceAll("_", " ");
    return `Atividade registrada em ${entity}.`;
  }
  const name = readMetadata(log.metadata, ["name", "title"]);
  return `${phrase}${name ? `: ${name}` : ""}.`;
}

export async function getRecentActivities(limit = 12, f: ReportFilters = {}): Promise<RecentActivity[]> {
  const logCond: SQL[] = [];
  if (f.from) logCond.push(gte(activityLogs.createdAt, f.from));
  if (f.to) logCond.push(lte(activityLogs.createdAt, f.to));

  const rangeCond = (column:
    | typeof projects.createdAt
    | typeof demands.updatedAt
    | typeof qaExecutions.executedAt
    | typeof tasks.updatedAt
    | typeof activityLogs.createdAt): SQL[] => {
    const cond: SQL[] = [];
    if (f.from) cond.push(gte(column, f.from));
    if (f.to) cond.push(lte(column, f.to));
    return cond;
  };

  const logs = await db.select().from(activityLogs).where(and(...logCond)).orderBy(desc(activityLogs.createdAt)).limit(Math.max(limit, 12));
  const items: RecentActivity[] = [];
  if (logs.length > 0) {
    for (const l of logs) {
      items.push({
        id: `log-${l.id}`,
        date: l.createdAt,
        text: describeActivity(l),
        href: l.action === "deleted" ? undefined : hrefFor(l.entityType, l.entityId),
        entityType: l.entityType,
        action: l.action,
      });
    }
  } else {
    const [recentProjects, recentDemands, recentExecs, recentTasks] = await Promise.all([
      db.select().from(projects).where(and(f.projectId ? eq(projects.id, f.projectId) : undefined, ...rangeCond(projects.createdAt))).orderBy(desc(projects.createdAt)).limit(10),
      db.select().from(demands).where(and(f.projectId ? eq(demands.projectId, f.projectId) : undefined, ...rangeCond(demands.updatedAt))).orderBy(desc(demands.updatedAt)).limit(10),
      db.select({ execution: qaExecutions, case: qaCases }).from(qaExecutions)
        .leftJoin(qaCases, eq(qaExecutions.caseId, qaCases.id))
        .where(and(f.projectId ? eq(qaCases.projectId, f.projectId) : undefined, ...rangeCond(qaExecutions.executedAt)))
        .orderBy(desc(qaExecutions.executedAt)).limit(10),
      db.select().from(tasks).where(and(f.projectId ? eq(tasks.projectId, f.projectId) : undefined, ...rangeCond(tasks.updatedAt))).orderBy(desc(tasks.updatedAt)).limit(10),
    ]);
    for (const p of recentProjects) items.push({ id: `p-${p.id}`, date: p.createdAt, text: `Projeto criado: ${p.name}.`, href: `/projects/${p.id}`, entityType: "project", action: "created" });
    for (const d of recentDemands) items.push({ id: `d-${d.id}`, date: d.updatedAt, text: `Demanda atualizada: ${d.title}.`, href: `/demands/${d.id}`, entityType: "demand", action: "updated" });
    for (const e of recentExecs) items.push({ id: `qe-${e.execution.id}`, date: e.execution.executedAt, text: QA_RESULT_PHRASE[e.execution.result] ?? "Teste executado.", href: `/qa/executions/${e.execution.id}`, entityType: "qa_execution", action: "qa_executed" });
    for (const t of recentTasks) if (t.status === "CONCLUIDA") items.push({ id: `t-${t.id}`, date: t.updatedAt, text: `Tarefa concluída: ${t.title}.`, href: `/tasks/${t.id}`, entityType: "task", action: "completed" });
  }
  return items.sort((a, b) => b.date.getTime() - a.date.getTime()).slice(0, limit);
}

function hrefFor(entityType: string, entityId: string | null) {
  if (!entityId) return undefined;
  if (entityType === "project") return `/projects/${entityId}`;
  if (entityType === "demand" || entityType === "bug") return `/demands/${entityId}`; // /demands/[id] redireciona BUGs para /bugs/[id]
  if (entityType === "task") return `/tasks/${entityId}`;
  if (entityType === "qa_execution") return `/qa/executions/${entityId}`;
  if (entityType === "inbox_item") return `/inbox`;
  if (entityType === "time_entry" || entityType === "timer") return `/time`;
  if (entityType === "release") return `/releases`;
  if (entityType === "template") return `/templates`;
  if (entityType === "qa_run") return `/qa`;
  if (entityType === "task_occurrences") return `/tasks`;
  return undefined;
}
