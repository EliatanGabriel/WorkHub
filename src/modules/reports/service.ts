import { and, desc, eq, gte, lte, ne, sql, type SQL } from "drizzle-orm";
import { db } from "@/lib/db/client";
import { activityLogs, calendarEvents, categories, demands, knowledgeNotes, projects, qaCases, qaExecutions, tasks } from "@/lib/db/schema";
import { demandPriorityValues, demandStatusValues, demandTypeValues } from "@/lib/db/schema/demands";
import { projectStatusValues } from "@/lib/db/schema/projects";
import { taskPriorityValues, taskStatusValues, taskTypeValues } from "@/lib/db/schema/organization";
import type { ReportFilters } from "./filters";
import { countBy, fillCounts, groupByDay, qaApprovalRate } from "./calculations";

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
  if (f.from) cond.push(gte(qaExecutions.executedAt, f.from));
  if (f.to) cond.push(lte(qaExecutions.executedAt, f.to));
  return cond.length ? and(...cond) : undefined;
}

function qaCaseConditions(f: ReportFilters): SQL | undefined {
  return f.projectId ? eq(qaCases.projectId, f.projectId) : undefined;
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
    open: allDemands.filter((d) => !["CONCLUIDA", "CANCELADA"].includes(d.status)).length,
    inProgress: allDemands.filter((d) => d.status === "EM_ANDAMENTO").length,
    review: allDemands.filter((d) => d.status === "EM_REVISAO").length,
    completed: allDemands.filter((d) => d.status === "CONCLUIDA").length,
    bugs: allDemands.filter((d) => d.type === "BUG").length,
    byPriority: fillCounts(countBy(allDemands, (d) => d.priority), ["BAIXA", "MEDIA", "ALTA", "CRITICA"]),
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
  const [projectCount, demandCount, qaCounts, completedCount, overdueCount] = await Promise.all([
    db.select({ value: sql<number>`count(*)` }).from(projects).where(projectConditions(f)),
    db.select({ value: sql<number>`count(*)` }).from(demands).where(demandConditions(f)),
    db.select({ result: qaExecutions.result, value: sql<number>`count(*)` }).from(qaExecutions)
      .leftJoin(qaCases, eq(qaExecutions.caseId, qaCases.id))
      .where(qaExecutionConditions(f))
      .groupBy(qaExecutions.result),
    db.select({ value: sql<number>`count(*)` }).from(tasks).where(and(taskConditions(f), eq(tasks.status, "CONCLUIDA"))),
    db.select({ value: sql<number>`count(*)` }).from(tasks)
      .where(and(taskConditions(f), sql`${tasks.dueDate} < ${nowStart.getTime()}`, ne(tasks.status, "CONCLUIDA"), ne(tasks.status, "CANCELADA"))),
  ]);
  const qaByResult = new Map(qaCounts.map((r) => [r.result, Number(r.value ?? 0)]));
  return {
    projects: Number(projectCount[0]?.value ?? 0),
    demands: Number(demandCount[0]?.value ?? 0),
    executions: qaCounts.reduce((sum, r) => sum + Number(r.value ?? 0), 0),
    approvalRate: qaApprovalRate(qaByResult.get("APROVADO") ?? 0, qaByResult.get("REPROVADO") ?? 0, qaByResult.get("BLOQUEADO") ?? 0),
    completedTasks: Number(completedCount[0]?.value ?? 0),
    overdueTasks: Number(overdueCount[0]?.value ?? 0),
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
  const byPriority = fillCounts(countBy(allDemands, (d) => d.priority), ["BAIXA", "MEDIA", "ALTA", "CRITICA"]);
  const byProject = allProjects.map((p) => ({ name: p.name, count: demandsByProject.get(p.id)?.length ?? 0 })).sort((a, b) => b.count - a.count);
  const evolution = groupByDay(allDemands, (d) => d.createdAt);
  const table = allProjects.map((p) => {
    const rel = demandsByProject.get(p.id) ?? [];
    return { id: p.id, name: p.name, status: p.status, demands: rel.length, open: rel.filter((d) => !["CONCLUIDA", "CANCELADA"].includes(d.status)).length, bugs: rel.filter((d) => d.type === "BUG").length };
  });
  return { byStatus, byPriority, byProject, evolution, table };
}

export async function getDemandsReport(f: ReportFilters = {}) {
  const rows = await db.select({ demand: demands, project: projects }).from(demands)
    .leftJoin(projects, eq(demands.projectId, projects.id))
    .where(demandConditions(f));
  const nowStart = new Date();
  nowStart.setHours(0, 0, 0, 0);
  return {
    byStatus: fillCounts(countBy(rows.map((r) => r.demand), (d) => d.status), ["BACKLOG", "A_FAZER", "EM_ANDAMENTO", "EM_REVISAO", "CONCLUIDA", "CANCELADA"]),
    byType: fillCounts(countBy(rows.map((r) => r.demand), (d) => d.type), ["BUG", "MELHORIA", "IMPLEMENTACAO", "TAREFA"]),
    bugsByPriority: fillCounts(countBy(rows.map((r) => r.demand).filter((d) => d.type === "BUG"), (d) => d.priority), ["BAIXA", "MEDIA", "ALTA", "CRITICA"]),
    byProject: countBy(rows, (r) => r.project?.name ?? "Sem projeto").sort((a, b) => b.count - a.count),
    overdue: rows.filter(({ demand }) => demand.dueDate && demand.dueDate < nowStart && !["CONCLUIDA", "CANCELADA"].includes(demand.status)).map(({ demand, project }) => ({ id: demand.id, title: demand.title, project: project?.name ?? "—", priority: demand.priority, dueDate: demand.dueDate, status: demand.status })),
    table: rows.map(({ demand, project }) => ({ id: demand.id, title: demand.title, project: project?.name ?? "—", type: demand.type, priority: demand.priority, status: demand.status, dueDate: demand.dueDate })),
  };
}

export async function getQaReport(f: ReportFilters = {}) {
  const whereExec = qaExecutionConditions(f);
  const [execRows, caseRows] = await Promise.all([
    db.select({ execution: qaExecutions, case: qaCases, project: projects }).from(qaExecutions)
      .leftJoin(qaCases, eq(qaExecutions.caseId, qaCases.id))
      .leftJoin(projects, eq(qaCases.projectId, projects.id))
      .where(whereExec),
    db.select({ case: qaCases, project: projects }).from(qaCases)
      .leftJoin(projects, eq(qaCases.projectId, projects.id))
      .where(qaCaseConditions(f)),
  ]);
  const tableRows = [...execRows]
    .sort((a, b) => (b.execution.executedAt?.getTime() ?? 0) - (a.execution.executedAt?.getTime() ?? 0))
    .slice(0, 200);
  const byResult = fillCounts(countBy(execRows.map((e) => e.execution), (e) => e.result), ["APROVADO", "REPROVADO", "BLOQUEADO", "NAO_EXECUTADO"]);
  const approved = execRows.filter((e) => e.execution.result === "APROVADO").length;
  const reproved = execRows.filter((e) => e.execution.result === "REPROVADO").length;
  const blocked = execRows.filter((e) => e.execution.result === "BLOQUEADO").length;
  const approvalRate = qaApprovalRate(approved, reproved, blocked);
  const byDay = groupByDay(execRows.map((e) => e.execution), (e) => e.executedAt);
  const byProject = countBy(execRows, (e) => e.project?.name ?? "Sem projeto").sort((a, b) => b.count - a.count);

  const lastByCase = new Map<string, typeof execRows[number]>();
  for (const e of execRows) {
    const prev = lastByCase.get(e.execution.caseId);
    if (!prev || e.execution.executedAt > prev.execution.executedAt) lastByCase.set(e.execution.caseId, e);
  }
  const lastResults = fillCounts(countBy([...lastByCase.values()].map((e) => e.execution), (e) => e.result), ["APROVADO", "REPROVADO", "BLOQUEADO", "NAO_EXECUTADO"]);
  const mostFailed = countBy(execRows.filter((e) => e.execution.result === "REPROVADO"), (e) => e.case?.code ?? e.execution.caseId).sort((a, b) => b.count - a.count).slice(0, 10);

  return {
    totalCases: caseRows.length,
    totalExecutions: execRows.length,
    APROVADO: byResult.find((r) => r.key === "APROVADO")?.count ?? 0,
    REPROVADO: byResult.find((r) => r.key === "REPROVADO")?.count ?? 0,
    BLOQUEADO: byResult.find((r) => r.key === "BLOQUEADO")?.count ?? 0,
    NAO_EXECUTADO: byResult.find((r) => r.key === "NAO_EXECUTADO")?.count ?? 0,
    approvalRate,
    bugsFromTests: execRows.filter((e) => !!e.execution.demandId).length,
    byResult, byDay, byProject, lastResults, mostFailed,
    table: tableRows.map(({ execution, case: c, project }) => ({ id: execution.id, caseCode: c?.code ?? "—", project: project?.name ?? "—", result: execution.result, executedAt: execution.executedAt, bug: !!execution.demandId })),
  };
}

export async function getProductivityReport(f: ReportFilters = {}) {
  const rows = await db.select({ task: tasks, category: categories, project: projects }).from(tasks)
    .leftJoin(categories, eq(tasks.categoryId, categories.id))
    .leftJoin(projects, eq(tasks.projectId, projects.id))
    .where(taskConditions(f));
  const nowStart = new Date();
  nowStart.setHours(0, 0, 0, 0);
  const completed = rows.filter((r) => r.task.status === "CONCLUIDA");
  return {
    completedByPeriod: groupByDay(completed.map((r) => r.task), (t) => t.completedAt ?? t.updatedAt),
    overdue: rows.filter((r) => r.task.dueDate && r.task.dueDate < nowStart && !["CONCLUIDA", "CANCELADA"].includes(r.task.status)).length,
    byCategory: countBy(rows, (r) => r.category?.name ?? "Sem categoria").sort((a, b) => b.count - a.count),
    byPriority: fillCounts(countBy(rows.map((r) => r.task), (t) => t.priority), ["BAIXA", "MEDIA", "ALTA", "CRITICA"]),
    table: rows.map(({ task, category, project }) => ({ id: task.id, title: task.title, project: project?.name ?? "—", category: category?.name ?? "—", priority: task.priority, status: task.status, dueDate: task.dueDate })),
  };
}

export async function getRecentActivities(limit = 12, f: ReportFilters = {}) {
  const logCond: SQL[] = [];
  if (f.from) logCond.push(gte(activityLogs.createdAt, f.from));
  if (f.to) logCond.push(lte(activityLogs.createdAt, f.to));

  const rangeCond = (column:
    | typeof projects.createdAt
    | typeof demands.updatedAt
    | typeof qaExecutions.executedAt
    | typeof tasks.updatedAt
    | typeof knowledgeNotes.createdAt
    | typeof activityLogs.createdAt): SQL[] => {
    const cond: SQL[] = [];
    if (f.from) cond.push(gte(column, f.from));
    if (f.to) cond.push(lte(column, f.to));
    return cond;
  };

  const logs = await db.select().from(activityLogs).where(and(...logCond)).orderBy(desc(activityLogs.createdAt)).limit(Math.max(limit, 12));
  const items: { id: string; date: Date; text: string; href?: string }[] = [];
  for (const l of logs) items.push({ id: `log-${l.id}`, date: l.createdAt, text: `${l.action} · ${l.entityType}`, href: hrefFor(l.entityType, l.entityId) });
  if (items.length === 0) {
    const [recentProjects, recentDemands, recentExecs, recentTasks, recentNotes] = await Promise.all([
      db.select().from(projects).where(and(f.projectId ? eq(projects.id, f.projectId) : undefined, ...rangeCond(projects.createdAt))).orderBy(desc(projects.createdAt)).limit(10),
      db.select().from(demands).where(and(f.projectId ? eq(demands.projectId, f.projectId) : undefined, ...rangeCond(demands.updatedAt))).orderBy(desc(demands.updatedAt)).limit(10),
      db.select({ execution: qaExecutions, case: qaCases }).from(qaExecutions)
        .leftJoin(qaCases, eq(qaExecutions.caseId, qaCases.id))
        .where(and(f.projectId ? eq(qaCases.projectId, f.projectId) : undefined, ...rangeCond(qaExecutions.executedAt)))
        .orderBy(desc(qaExecutions.executedAt)).limit(10),
      db.select().from(tasks).where(and(f.projectId ? eq(tasks.projectId, f.projectId) : undefined, ...rangeCond(tasks.updatedAt))).orderBy(desc(tasks.updatedAt)).limit(10),
      db.select().from(knowledgeNotes).where(and(...rangeCond(knowledgeNotes.createdAt))).orderBy(desc(knowledgeNotes.createdAt)).limit(10),
    ]);
    for (const p of recentProjects) items.push({ id: `p-${p.id}`, date: p.createdAt, text: `Projeto criado: ${p.name}`, href: `/projects/${p.id}` });
    for (const d of recentDemands) items.push({ id: `d-${d.id}`, date: d.updatedAt, text: `Demanda atualizada: ${d.title}`, href: `/demands/${d.id}` });
    for (const e of recentExecs) items.push({ id: `qe-${e.execution.id}`, date: e.execution.executedAt, text: `Execução QA: ${e.case?.code ?? ""} ${e.execution.result}`, href: `/qa/executions/${e.execution.id}` });
    for (const t of recentTasks) if (t.status === "CONCLUIDA") items.push({ id: `t-${t.id}`, date: t.updatedAt, text: `Tarefa concluída: ${t.title}`, href: `/tasks/${t.id}` });
    for (const n of recentNotes) items.push({ id: `n-${n.id}`, date: n.createdAt, text: `Nota criada: ${n.title}`, href: `/knowledge/${n.id}` });
  }
  return items.sort((a, b) => b.date.getTime() - a.date.getTime()).slice(0, limit);
}

function hrefFor(entityType: string, entityId: string | null) {
  if (!entityId) return undefined;
  if (entityType === "project") return `/projects/${entityId}`;
  if (entityType === "demand") return `/demands/${entityId}`;
  if (entityType === "task") return `/tasks/${entityId}`;
  if (entityType === "qa_execution") return `/qa/executions/${entityId}`;
  if (entityType === "knowledge_note") return `/knowledge/${entityId}`;
  return undefined;
}
