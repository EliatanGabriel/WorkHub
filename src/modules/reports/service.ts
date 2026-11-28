import { desc, eq, gte } from "drizzle-orm";
import { db } from "@/lib/db/client";
import { activityLogs, calendarEvents, categories, demands, knowledgeNotes, projects, qaCases, qaExecutions, tasks } from "@/lib/db/schema";
import type { ReportFilters } from "./filters";
import { countBy, fillCounts, groupByDay, inDateRange , qaApprovalRate } from "./calculations";

export async function getDashboardData(f: ReportFilters = {}) {
  const now = new Date();
  const [allProjects, allDemands, allTasks, allEvents, qa] = await Promise.all([
    db.select().from(projects),
    db.select().from(demands),
    db.select({ task: tasks, category: categories }).from(tasks).leftJoin(categories, eq(tasks.categoryId, categories.id)),
    db.select({ event: calendarEvents, project: projects }).from(calendarEvents).leftJoin(projects, eq(calendarEvents.projectId, projects.id)).where(gte(calendarEvents.startAt, now)).orderBy(calendarEvents.startAt).limit(5),
    getQaReport(f),
  ]);

  const projectsF = allProjects.filter((p) => (!f.projectId || p.id === f.projectId) && inDateRange(p.createdAt, f));
  const demandsF = allDemands.filter((d) => (!f.projectId || d.projectId === f.projectId) && (!f.status || d.status === f.status) && (!f.priority || d.priority === f.priority) && (!f.type || d.type === f.type) && inDateRange(d.createdAt, f));
  const tasksF = allTasks.filter(({ task }) => (!f.projectId || task.projectId === f.projectId) && (!f.status || task.status === f.status) && (!f.priority || task.priority === f.priority) && (!f.type || task.type === f.type) && inDateRange(task.createdAt, f));
  const todayStart = new Date(); todayStart.setHours(0,0,0,0);

  const proj = {
    total: projectsF.length,
    active: projectsF.filter((p) => p.status === "active").length,
    completed: projectsF.filter((p) => p.status === "completed").length,
    archived: projectsF.filter((p) => p.status === "archived").length,
  };
  const dem = {
    total: demandsF.length,
    open: demandsF.filter((d) => !["CONCLUIDA","CANCELADA"].includes(d.status)).length,
    inProgress: demandsF.filter((d) => d.status === "EM_ANDAMENTO").length,
    review: demandsF.filter((d) => d.status === "EM_REVISAO").length,
    completed: demandsF.filter((d) => d.status === "CONCLUIDA").length,
    bugs: demandsF.filter((d) => d.type === "BUG").length,
    byPriority: fillCounts(countBy(demandsF, (d) => d.priority), ["BAIXA","MEDIA","ALTA","CRITICA"]),
  };
  const org = {
    pending: tasksF.filter((t) => ["A_FAZER","EM_ANDAMENTO"].includes(t.task.status)).length,
    completed: tasksF.filter((t) => t.task.status === "CONCLUIDA").length,
    overdue: tasksF.filter((t) => t.task.dueDate && t.task.dueDate < todayStart && !["CONCLUIDA","CANCELADA"].includes(t.task.status)).length,
    upcoming: tasksF.filter((t) => t.task.dueDate && t.task.dueDate >= now && !["CONCLUIDA","CANCELADA"].includes(t.task.status)).slice(0,5).map(({task, category})=>({id:task.id,title:task.title,dueDate:task.dueDate,dueTime:task.dueTime,category:category?.name ?? null})),
    nextEvents: allEvents.filter((e) => !f.projectId || e.event.projectId === f.projectId).map(({event,project})=>({id:event.id,title:event.title,startAt:event.startAt,project:project?.name ?? null})),
  };

  const recent = await getRecentActivities(12, f);
  return { projects: proj, demands: dem, qa, organization: org, recent };
}


export async function getProjectsReport(f: ReportFilters = {}) {
  const [allProjects, allDemands] = await Promise.all([db.select().from(projects), db.select({ demand: demands, project: projects }).from(demands).leftJoin(projects, eq(demands.projectId, projects.id))]);
  const ps = allProjects.filter((p) => (!f.projectId || p.id === f.projectId));
  const ds = allDemands.filter(({ demand }) => (!f.projectId || demand.projectId === f.projectId) && (!f.status || demand.status === f.status) && (!f.priority || demand.priority === f.priority) && (!f.type || demand.type === f.type) && inDateRange(demand.createdAt, f));
  const byStatus = fillCounts(countBy(ps, (p) => p.status), ["active","paused","completed","archived"]);
  const byPriority = fillCounts(countBy(ds.map(d=>d.demand), (d) => d.priority), ["BAIXA","MEDIA","ALTA","CRITICA"]);
  const byProject = ps.map((p) => ({ name: p.name, count: ds.filter((d) => d.demand.projectId === p.id).length })).sort((a,b)=>b.count-a.count);
  const evolution = groupByDay(ds.map(d=>d.demand), (d) => d.createdAt, f);
  const table = ps.map((p) => {
    const rel = ds.filter((d) => d.demand.projectId === p.id).map((d) => d.demand);
    return { id: p.id, name: p.name, status: p.status, demands: rel.length, open: rel.filter(d=>!["CONCLUIDA","CANCELADA"].includes(d.status)).length, bugs: rel.filter(d=>d.type==="BUG").length };
  });
  return { byStatus, byPriority, byProject, evolution, table };
}

export async function getDemandsReport(f: ReportFilters = {}) {
  const rows = await db.select({ demand: demands, project: projects }).from(demands).leftJoin(projects, eq(demands.projectId, projects.id));
  const filtered = rows.filter(({ demand }) => (!f.projectId || demand.projectId === f.projectId) && (!f.status || demand.status === f.status) && (!f.priority || demand.priority === f.priority) && (!f.type || demand.type === f.type) && inDateRange(demand.createdAt, f));
  const ds = filtered.map((r) => r.demand);
  const nowStart = new Date(); nowStart.setHours(0,0,0,0);
  return {
    byStatus: fillCounts(countBy(ds, d=>d.status), ["BACKLOG","A_FAZER","EM_ANDAMENTO","EM_REVISAO","CONCLUIDA","CANCELADA"]),
    byType: fillCounts(countBy(ds, d=>d.type), ["BUG","MELHORIA","IMPLEMENTACAO","TAREFA"]),
    bugsByPriority: fillCounts(countBy(ds.filter(d=>d.type==="BUG"), d=>d.priority), ["BAIXA","MEDIA","ALTA","CRITICA"]),
    byProject: countBy(filtered, r=>r.project?.name ?? "Sem projeto").sort((a,b)=>b.count-a.count),
    overdue: filtered.filter(({demand}) => demand.dueDate && demand.dueDate < nowStart && !["CONCLUIDA","CANCELADA"].includes(demand.status)).map(({demand, project}) => ({ id:demand.id, title:demand.title, project:project?.name ?? "—", priority:demand.priority, dueDate:demand.dueDate, status:demand.status })),
    table: filtered.map(({demand,project}) => ({ id:demand.id, title:demand.title, project:project?.name ?? "—", type:demand.type, priority:demand.priority, status:demand.status, dueDate:demand.dueDate })),
  };
}

export async function getQaReport(f: ReportFilters = {}) {
  const [execRows, caseRows] = await Promise.all([
    db.select({ execution: qaExecutions, case: qaCases, project: projects }).from(qaExecutions).leftJoin(qaCases, eq(qaExecutions.caseId, qaCases.id)).leftJoin(projects, eq(qaCases.projectId, projects.id)),
    db.select({ case: qaCases, project: projects }).from(qaCases).leftJoin(projects, eq(qaCases.projectId, projects.id)),
  ]);
  const execs = execRows.filter(({ execution, case: c }) => (!f.projectId || c?.projectId === f.projectId) && inDateRange(execution.executedAt, f));
  const cases = caseRows.filter(({ case: c }) => (!f.projectId || c.projectId === f.projectId));
  const byResult = fillCounts(countBy(execs.map(e=>e.execution), e=>e.result), ["APROVADO","REPROVADO","BLOQUEADO","NAO_EXECUTADO"]);
  const totalExecutions = execs.length;
  const approved = execs.filter(e=>e.execution.result==="APROVADO").length;
  const reproved = execs.filter(e=>e.execution.result==="REPROVADO").length; const blocked = execs.filter(e=>e.execution.result==="BLOQUEADO").length;
  const approvalRate = qaApprovalRate(approved, reproved, blocked);
  const byDay = groupByDay(execs.map(e=>e.execution), e=>e.executedAt, f);
  const byProject = countBy(execs, e=>e.project?.name ?? "Sem projeto").sort((a,b)=>b.count-a.count);

  const lastByCase = new Map<string, typeof execs[number]>();
  for (const e of execs) { const prev = lastByCase.get(e.execution.caseId); if (!prev || e.execution.executedAt > prev.execution.executedAt) lastByCase.set(e.execution.caseId, e); }
  const lastResults = fillCounts(countBy([...lastByCase.values()].map(e=>e.execution), e=>e.result), ["APROVADO","REPROVADO","BLOQUEADO","NAO_EXECUTADO"]);
  const mostFailed = countBy(execs.filter(e=>e.execution.result==="REPROVADO"), e=>e.case?.code ?? e.execution.caseId).sort((a,b)=>b.count-a.count).slice(0,10);

  return {
    totalCases: cases.length,
    totalExecutions,
    APROVADO: byResult.find(r=>r.key==="APROVADO")?.count ?? 0,
    REPROVADO: byResult.find(r=>r.key==="REPROVADO")?.count ?? 0,
    BLOQUEADO: byResult.find(r=>r.key==="BLOQUEADO")?.count ?? 0,
    NAO_EXECUTADO: byResult.find(r=>r.key==="NAO_EXECUTADO")?.count ?? 0,
    approvalRate,
    bugsFromTests: execs.filter(e=>!!e.execution.demandId).length,
    byResult, byDay, byProject, lastResults, mostFailed,
    table: execs.slice(0,200).map(({execution, case: c, project}) => ({ id: execution.id, caseCode: c?.code ?? "—", project: project?.name ?? "—", result: execution.result, executedAt: execution.executedAt, bug: !!execution.demandId })),
  };
}

export async function getProductivityReport(f: ReportFilters = {}) {
  const rows = await db.select({ task: tasks, category: categories, project: projects }).from(tasks).leftJoin(categories, eq(tasks.categoryId, categories.id)).leftJoin(projects, eq(tasks.projectId, projects.id));
  const filtered = rows.filter(({ task }) => (!f.projectId || task.projectId === f.projectId) && (!f.status || task.status === f.status) && (!f.priority || task.priority === f.priority) && (!f.type || task.type === f.type) && inDateRange(task.createdAt, f));
  const nowStart = new Date(); nowStart.setHours(0,0,0,0);
  const completed = filtered.filter(r=>r.task.status==="CONCLUIDA");
  return {
    completedByPeriod: groupByDay(completed.map(r=>r.task), t=>t.completedAt ?? t.updatedAt, f),
    overdue: filtered.filter(r=>r.task.dueDate && r.task.dueDate < nowStart && !["CONCLUIDA","CANCELADA"].includes(r.task.status)).length,
    byCategory: countBy(filtered, r=>r.category?.name ?? "Sem categoria").sort((a,b)=>b.count-a.count),
    byPriority: fillCounts(countBy(filtered.map(r=>r.task), t=>t.priority), ["BAIXA","MEDIA","ALTA","CRITICA"]),
    table: filtered.map(({task, category, project}) => ({ id:task.id, title:task.title, project:project?.name ?? "—", category:category?.name ?? "—", priority:task.priority, status:task.status, dueDate:task.dueDate })),
  };
}

export async function getRecentActivities(limit = 12, f: ReportFilters = {}) {
  const [logs, recentProjects, recentDemands, recentExecs, recentTasks, recentNotes] = await Promise.all([
    db.select().from(activityLogs).orderBy(desc(activityLogs.createdAt)).limit(50),
    db.select().from(projects).orderBy(desc(projects.createdAt)).limit(10),
    db.select().from(demands).orderBy(desc(demands.updatedAt)).limit(10),
    db.select({ execution: qaExecutions, case: qaCases }).from(qaExecutions).leftJoin(qaCases, eq(qaExecutions.caseId, qaCases.id)).orderBy(desc(qaExecutions.executedAt)).limit(10),
    db.select().from(tasks).orderBy(desc(tasks.updatedAt)).limit(10),
    db.select().from(knowledgeNotes).orderBy(desc(knowledgeNotes.createdAt)).limit(10),
  ]);
  const items: { id: string; date: Date; text: string; href?: string }[] = [];
  for (const l of logs) items.push({ id: `log-${l.id}`, date: l.createdAt, text: `${l.action} · ${l.entityType}`, href: hrefFor(l.entityType, l.entityId) });
  if (items.length === 0) {
    for (const p of recentProjects) items.push({ id:`p-${p.id}`, date:p.createdAt, text:`Projeto criado: ${p.name}`, href:`/projects/${p.id}` });
    for (const d of recentDemands) items.push({ id:`d-${d.id}`, date:d.updatedAt, text:`Demanda atualizada: ${d.title}`, href:`/demands/${d.id}` });
    for (const e of recentExecs) items.push({ id:`qe-${e.execution.id}`, date:e.execution.executedAt, text:`Execução QA: ${e.case?.code ?? ""} ${e.execution.result}`, href:`/qa/executions/${e.execution.id}` });
    for (const t of recentTasks) if (t.status === "CONCLUIDA") items.push({ id:`t-${t.id}`, date:t.updatedAt, text:`Tarefa concluída: ${t.title}`, href:`/tasks/${t.id}` });
    for (const n of recentNotes) items.push({ id:`n-${n.id}`, date:n.createdAt, text:`Nota criada: ${n.title}`, href:`/knowledge/${n.id}` });
  }
  return items.filter(i => inDateRange(i.date, f)).sort((a,b)=>b.date.getTime()-a.date.getTime()).slice(0, limit);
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
