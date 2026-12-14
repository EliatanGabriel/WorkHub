import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";
import { freshTestDb, resetModules } from "../helpers/db";

let db: typeof import("@/lib/db/client").db;
let schema: typeof import("@/lib/db/schema");
let metrics: typeof import("@/modules/metrics/service");
let dashboard: typeof import("@/modules/dashboard/service");
let reports: typeof import("@/modules/reports/service");
let assistant: typeof import("@/modules/assistant/service");

beforeAll(async () => {
  freshTestDb("metrics-consistency");
  await resetModules();
  db = (await import("@/lib/db/client")).db;
  await (await import("@/lib/db/client")).dbReady;
  schema = await import("@/lib/db/schema");
  metrics = await import("@/modules/metrics/service");
  dashboard = await import("@/modules/dashboard/service");
  reports = await import("@/modules/reports/service");
  assistant = await import("@/modules/assistant/service");
});

afterAll(async () => {
  (await import("@/lib/db/client")).libsqlClient.close();
});

async function seed() {
  const now = new Date();
  const day = 86_400_000;
  await db.insert(schema.projects).values([
    { id: "mp1", name: "Active", identifier: "MP1", status: "active", technologies: [], createdAt: now, updatedAt: now },
    { id: "mp2", name: "Done", identifier: "MP2", status: "completed", technologies: [], createdAt: now, updatedAt: now },
  ]);
  await db.insert(schema.demands).values([
    { id: "bug-urgente", title: "Bug urgente", type: "BUG", priority: "URGENTE", status: "BACKLOG", createdAt: now, updatedAt: now },
    { id: "bug-critica", title: "Bug crítica", type: "BUG", priority: "CRITICA", status: "EM_ANDAMENTO", createdAt: now, updatedAt: new Date(now.getTime() - 20 * day) },
    { id: "bug-stale", title: "Bug parado", type: "BUG", priority: "MEDIA", status: "EM_ANDAMENTO", createdAt: now, updatedAt: new Date(now.getTime() - 20 * day) },
    { id: "bug-concluido", title: "Bug concluído", type: "BUG", priority: "ALTA", status: "CONCLUIDA", createdAt: now, updatedAt: now, completedAt: now },
    { id: "bug-fechado", title: "Bug fechado via detalhes", type: "BUG", priority: "ALTA", status: "BACKLOG", createdAt: now, updatedAt: now },
    { id: "dem-melhoria", title: "Melhoria aberta", type: "MELHORIA", priority: "ALTA", status: "A_FAZER", createdAt: now, updatedAt: now },
    { id: "dem-impl", title: "Impl concluída", type: "IMPLEMENTACAO", priority: "BAIXA", status: "CONCLUIDA", createdAt: now, updatedAt: now, completedAt: now },
    { id: "dem-tarefa", title: "Tarefa demanda", type: "TAREFA", priority: "BAIXA", status: "EM_ANDAMENTO", createdAt: now, updatedAt: new Date(now.getTime() - 20 * day) },
  ]);
  await db.insert(schema.bugDetails).values({
    demandId: "bug-fechado",
    status: "FECHADO",
    createdAt: now,
    updatedAt: now,
  });
  const spToday = metrics.metricsTodayKey(now);
  const [y, m, d] = spToday.split("-").map(Number);
  const todayStart = new Date(Date.UTC(y, m - 1, d, 12));
  await db.insert(schema.tasks).values([
    { id: "task-overdue", title: "Atrasada", type: "PROFISSIONAL", priority: "ALTA", status: "A_FAZER", dueDate: new Date(todayStart.getTime() - day), createdAt: now, updatedAt: now },
    { id: "task-today", title: "Hoje", type: "PROFISSIONAL", priority: "MEDIA", status: "EM_ANDAMENTO", dueDate: todayStart, createdAt: now, updatedAt: now },
    { id: "task-done", title: "Concluída ontem", type: "PROFISSIONAL", priority: "MEDIA", status: "CONCLUIDA", dueDate: new Date(todayStart.getTime() - day), completedAt: now, createdAt: now, updatedAt: now },
  ]);
  await db.insert(schema.qaPlans).values({ id: "qp1", projectId: "mp1", name: "Plano", status: "RASCUNHO", createdAt: now, updatedAt: now });
  await db.insert(schema.qaCases).values({ id: "qc1", code: "QC-1", title: "Caso", projectId: "mp1", planId: "qp1", suiteId: null, steps: [], checklist: [], priority: "MEDIA", status: "ATIVO", createdAt: now, updatedAt: now });
  await db.insert(schema.qaExecutions).values([
    { id: "qe1", caseId: "qc1", planId: "qp1", executedAt: now, result: "APROVADO", platform: "WEB", checklistResult: [], isRetest: false, createdAt: now },
    { id: "qe2", caseId: "qc1", planId: "qp1", executedAt: now, result: "APROVADO", platform: "WEB", checklistResult: [], isRetest: false, createdAt: now },
    { id: "qe3", caseId: "qc1", planId: "qp1", executedAt: now, result: "REPROVADO", platform: "WEB", checklistResult: [], isRetest: false, createdAt: now },
    { id: "qe4", caseId: "qc1", planId: "qp1", executedAt: now, result: "NAO_EXECUTADO", platform: "WEB", checklistResult: [], isRetest: false, createdAt: now },
  ]);
}

describe("centralized metrics consistency", () => {
  beforeEach(async () => {
    await db.delete(schema.qaExecutions);
    await db.delete(schema.qaCases);
    await db.delete(schema.qaSuites);
    await db.delete(schema.qaPlans);
    await db.delete(schema.tasks);
    await db.delete(schema.bugDetails);
    await db.delete(schema.demands);
    await db.delete(schema.projects);
    await seed();
  });

  it("bugs abertos contam exclusivamente BUG abertos (status efetivo)", async () => {
    const m = await metrics.getDemandMetrics();
    // Com bug_details manda o status efetivo; sem detalhes vale o legado (CONCLUIDA = encerrado).
    expect(m.openBugs).toBe(3); // urgente + crítica + stale
    expect(m.closedBugs).toBe(2); // concluído (legado) + fechado via bug_details
    expect(m.openBugsByPriority[0]).toEqual({ key: "URGENTE", label: "Urgente", count: 1 });
  });

  it("demandas abertas incluem todos os tipos válidos, separados por tipo", async () => {
    const m = await metrics.getDemandMetrics();
    expect(m.openDemands).toBe(6);
    expect(m.openByType).toEqual({ BUG: 4, MELHORIA: 1, IMPLEMENTACAO: 0, TAREFA: 1 });
    expect(m.openByPriority.find((b) => b.key === "URGENTE")?.count).toBe(1);
  });

  it("tarefas pendentes/atrasadas seguem as definições canônicas", async () => {
    const t = await metrics.getTaskMetrics();
    expect(t.pending).toBe(2);
    expect(t.inProgress).toBe(1);
    expect(t.overdue).toBe(1);
    expect(t.dueToday).toBe(1);
  });

  it("dashboard snapshot e reports usam os mesmos números da camada central", async () => {
    const core = await metrics.getCoreMetrics();
    const snapshot = await dashboard.getDashboardSnapshot();
    expect(snapshot.kpis.work.activeProjects).toBe(core.projects.active);
    expect(snapshot.kpis.work.openDemands).toBe(core.demands.openDemands);
    expect(snapshot.kpis.work.inProgressDemands).toBe(core.demands.inProgressDemands);
    expect(snapshot.kpis.quality.openBugs).toBe(core.demands.openBugs);
    expect(snapshot.kpis.productivity.pending).toBe(core.tasks.pending);
    expect(snapshot.kpis.productivity.overdue).toBe(core.tasks.overdue);
    expect(snapshot.kpis.quality.approvalRate).toBe(core.qa.approvalRate);
    expect(snapshot.analytics.quality.bugsOpen).toBe(core.demands.openBugs);

    const overview = await reports.getOverviewSummary();
    expect(overview.openBugs).toBe(core.demands.openBugs);

    const dash = await reports.getDashboardData();
    expect(dash.demands.open).toBe(core.demands.openDemands);
    expect(dash.demands.byPriority.find((b) => b.key === "URGENTE")?.count).toBe(1);
  });

  it("assistente usa a camada central e não rotula demanda parada como bug", async () => {
    const core = await metrics.getCoreMetrics();
    const snap = await assistant.getAssistantSnapshot();
    expect(snap.openBugs).toBe(core.demands.openBugs);
    expect(snap.activeProjects).toBe(core.projects.active);
    expect(snap.overdueTasks).toBe(core.tasks.overdue);
    expect(snap.approvalRate).toBe(core.qa.approvalRate);
    // 3 demandas EM_ANDAMENTO com update há 20 dias (2 bugs + 1 TAREFA)
    expect(snap.staleDemands).toBe(3);
    const staleInsight = snap.insights.find((i) => i.id === "stale");
    expect(staleInsight?.title).toContain("demanda");
    expect(staleInsight?.title.toLowerCase()).not.toContain("bug");

    const answer = await assistant.answerAssistantQuestion("Quais demandas estão paradas?");
    expect(answer.answer).toContain("demanda(s) em andamento");
  });
});
