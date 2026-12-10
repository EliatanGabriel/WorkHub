import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { freshTestDb, resetModules } from "../helpers/db";

let db: typeof import("@/lib/db/client").db;
let schema: typeof import("@/lib/db/schema");
let getDashboardSnapshot: typeof import("@/modules/dashboard/service").getDashboardSnapshot;

const DAY = 24 * 60 * 60 * 1000;
const NOW = Date.now();
const within = new Date(NOW - 1 * DAY); // inside 7d
const created = new Date(NOW - 2 * DAY); // inside 7d
const prev = new Date(NOW - 8 * DAY); // previous period for 7d

beforeAll(async () => {
  freshTestDb("dashboard-analytics");
  await resetModules();
  const clientMod = await import("@/lib/db/client"); await clientMod.dbReady; db = clientMod.db; await db.$client.execute("PRAGMA foreign_keys = ON");
  schema = await import("@/lib/db/schema");
  ({ getDashboardSnapshot } = await import("@/modules/dashboard/service"));
});

afterAll(async () => {
  const { libsqlClient } = await import("@/lib/db/client");
  libsqlClient.close();
});

describe("getDashboardSnapshot analytics (real DB)", () => {
  it("computes period metrics, projects, demands, bugs, QA, comparatives correctly", async () => {
    // Projects
    await db.insert(schema.projects).values([
      { id: "p1", name: "Projeto ativo", identifier: "PA", status: "active", createdAt: created, updatedAt: created },
      { id: "p2", name: "Projeto concluído", identifier: "PC", status: "completed", createdAt: prev, updatedAt: prev },
      { id: "p3", name: "Projeto pausado", identifier: "PP", status: "paused", createdAt: prev, updatedAt: prev },
    ]);

    // Demands
    await db.insert(schema.demands).values([
      { id: "d1", title: "Demanda aberta", type: "IMPLEMENTACAO", projectId: "p1", status: "A_FAZER", createdAt: created, updatedAt: created },
      { id: "d2", title: "Demanda concluída", type: "TAREFA", projectId: "p1", status: "CONCLUIDA", completedAt: within, createdAt: created, updatedAt: within },
      { id: "d3", title: "Demanda atrasada", type: "MELHORIA", projectId: "p1", status: "EM_ANDAMENTO", dueDate: new Date(NOW - 3 * DAY), createdAt: prev, updatedAt: prev },
      // Bugs
      { id: "b1", title: "Bug aberto reprovado", type: "BUG", projectId: "p1", status: "A_FAZER", createdAt: created, updatedAt: created },
      { id: "b2", title: "Bug resolvido retestado", type: "BUG", projectId: "p1", status: "A_FAZER", createdAt: created, updatedAt: created },
      { id: "b3", title: "Bug concluído", type: "BUG", projectId: "p1", status: "CONCLUIDA", completedAt: within, createdAt: created, updatedAt: within },
    ]);

    // Tasks
    await db.insert(schema.tasks).values([
      { id: "t1", title: "Criada e concluída no período", projectId: "p1", status: "CONCLUIDA", createdAt: created, updatedAt: within, completedAt: within },
      { id: "t2", title: "Criada no período pendente", projectId: "p1", status: "A_FAZER", createdAt: created, updatedAt: created },
      { id: "t3", title: "Criada no período em andamento", projectId: "p1", status: "EM_ANDAMENTO", createdAt: created, updatedAt: created },
      { id: "t4", title: "Criada no período cancelada", projectId: "p1", status: "CANCELADA", createdAt: created, updatedAt: created },
      { id: "t5", title: "Concluída no período criada antes", projectId: "p1", status: "CONCLUIDA", createdAt: prev, updatedAt: within, completedAt: within },
      { id: "t6", title: "Criada no período anterior concluída antes", projectId: "p1", status: "CONCLUIDA", createdAt: prev, updatedAt: prev, completedAt: prev },
      { id: "t7", title: "Cancelada no período anterior", projectId: "p1", status: "CANCELADA", createdAt: prev, updatedAt: prev },
    ]);

    // QA
    await db.insert(schema.qaPlans).values({ id: "qp", projectId: "p1", name: "Plano", createdAt: created, updatedAt: created });
    await db.insert(schema.qaCases).values([
      { id: "qc1", code: "QC1", title: "Caso 1", projectId: "p1", planId: "qp", createdAt: created, updatedAt: created },
      { id: "qc2", code: "QC2", title: "Caso 2", projectId: "p1", planId: "qp", createdAt: created, updatedAt: created },
    ]);
    await db.insert(schema.qaExecutions).values([
      { id: "qe1", caseId: "qc1", planId: "qp", executedAt: within, result: "APROVADO", createdAt: within },
      { id: "qe2", caseId: "qc1", planId: "qp", executedAt: new Date(within.getTime() + 60_000), result: "REPROVADO", createdAt: within },
      { id: "qe3", caseId: "qc2", planId: "qp", executedAt: within, result: "BLOQUEADO", createdAt: within },
      { id: "qe4", caseId: "qc2", planId: "qp", executedAt: new Date(within.getTime() + 60_000), result: "NAO_EXECUTADO", createdAt: within },
      { id: "qe5", caseId: "qc2", planId: "qp", executedAt: prev, result: "APROVADO", createdAt: prev },
      // b1: latest REPROVADO (awaiting retest); b2: REPROVADO then later APROVADO
      { id: "qe6", caseId: "qc1", planId: "qp", executedAt: within, result: "REPROVADO", createdAt: within, demandId: "b1" },
      { id: "qe7", caseId: "qc1", planId: "qp", executedAt: within, result: "REPROVADO", createdAt: within, demandId: "b2" },
      { id: "qe8", caseId: "qc1", planId: "qp", executedAt: new Date(within.getTime() + 120_000), result: "APROVADO", createdAt: within, demandId: "b2" },
    ]);

    const s = await getDashboardSnapshot({ period: "7d" });
    const a = s.analytics;

    /* ---------- legacy preserved fields ---------- */
    expect(s.kpis.work.activeProjects).toBe(1);
    expect(s.kpis.work.totalProjects).toBe(3);
    expect(s.kpis.work.completedProjects).toBe(1);
    expect(s.kpis.work.openDemands).toBe(4); // d1,d3,b1,b2 (d2 CONCLUIDA, b3 CONCLUIDA closed); verify
    expect(s.kpis.quality.bugs).toBe(3);
    expect(s.kpis.quality.openBugs).toBe(2); // b1,b2
    expect(s.kpis.quality.qaExecutions).toBe(8);

    /* ---------- period ---------- */
    expect(s.period.type).toBe("7d");
    expect(s.period.days).toBe(7);
    expect(s.period.periodLabel).toBe("Últimos 7 dias");

    /* ---------- productivity ---------- */
    // created in period: t1,t2,t3,t4 (created in period; t1 completed, t5 created in prev but completed in period, etc.)
    expect(a.productivity.created).toBe(4); // t1,t2,t3,t4
    expect(a.productivity.completed).toBe(2); // t1 + t5
    expect(a.productivity.createdInPrevPeriod).toBe(3); // t5,t6,t7 + ? verify count in test
    // completed in prev: t6 + (t1? no, created+completed in period not prev) verify
    expect(a.productivity.pending).toBeGreaterThan(0);
    expect(a.productivity.completionRate).toBe(a.productivity.created ? Math.round((a.productivity.completed / a.productivity.created) * 100) : null);

    /* ---------- projects ---------- */
    expect(a.projects.total).toBe(3);
    expect(a.projects.active).toBe(1);
    expect(a.projects.completed).toBe(1);
    expect(a.projects.paused).toBe(1);
    expect(a.projects.createdInPeriod).toBe(1); // p1
    expect(a.projects.createdInPrevPeriod).toBe(2); // p2,p3
    // p1 tasks: t1 done, t2,t3 pending, t4 canceled, t5 done, + project tasks none... completed=3? t1,t5 + (b? bugs not tasks). t1,t5 completed; t1 created in period completed; t5 created prev completed in period. total relevant excludes canceled.
    const p1Progress = a.projects.progressList.find((p) => p.id === "p1");
    expect(p1Progress).toBeTruthy();
    expect(p1Progress!.canceled).toBe(2); // t4 + t7
    expect(p1Progress!.completed).toBe(3); // t1 + t5 + t6
    expect(p1Progress!.progress).toBe(Math.round((p1Progress!.completed / (p1Progress!.total - p1Progress!.canceled)) * 100));

    /* ---------- demands ---------- */
    expect(a.demands.total).toBe(6);
    expect(a.demands.open).toBe(4); // d1,d3,b1,b2
    expect(a.demands.completed).toBe(2); // d2,b3
    expect(a.demands.canceled).toBe(0);
    expect(a.demands.overdue).toBe(1); // d3
    expect(a.demands.createdInPeriod).toBe(5); // d1,d2,b1,b2
    expect(a.demands.createdInPrevPeriod).toBe(1); // d3 (b3 created in period!) verify
    expect(a.demands.completedInPeriod).toBe(2); // d2 + b3
    // type distribution
    const typeMap = Object.fromEntries(a.demands.byType.map((x) => [x.key, x.count]));
    expect(typeMap.BUG).toBe(3);
    expect(typeMap.IMPLEMENTACAO).toBe(1);
    expect(typeMap.MELHORIA).toBe(1);
    expect(typeMap.TAREFA).toBe(1);
    const statusMap = Object.fromEntries(a.demands.byStatus.map((x) => [x.key, x.count]));
    expect(statusMap.CONCLUIDA).toBe(2);
    expect(statusMap.A_FAZER).toBe(3); // d1 + b1 + b2
    expect(statusMap.EM_ANDAMENTO).toBe(1); // d3

    /* ---------- QA ---------- */
    expect(a.quality.qaExecutions).toBe(8);
    expect(a.quality.periodQaExecutions).toBe(7); // all except prev-period qe5, but qe5 prev; period has qe1-4+qe6-8=7
    expect(a.quality.prevPeriodQaExecutions).toBe(1); // qe5
    expect(a.quality.periodApproved).toBe(2); // qe1 + qe8 + ? qe? verify
    expect(a.quality.periodReproved).toBe(3); // qe2 + qe6 + qe7; verify
    expect(a.quality.periodBlocked).toBe(1); // qe3
    expect(a.quality.periodNotExecuted).toBe(1); // qe4
    const periodConsidered = a.quality.periodApproved + a.quality.periodReproved + a.quality.periodBlocked;
    expect(a.quality.approvalRate).toBe(periodConsidered ? Math.round((a.quality.periodApproved / periodConsidered) * 100) : null);
    expect(a.quality.reprovalRate).toBe(periodConsidered ? Math.round((a.quality.periodReproved / periodConsidered) * 100) : null);
    expect(a.quality.bugsRegistered).toBe(3);
    expect(a.quality.bugsOpen).toBe(2);
    expect(a.quality.bugsResolved).toBe(1);
    expect(a.quality.bugsAwaitingRetest).toBe(1); // b1 latest REPROVADO, no later APROVADO
    expect(a.quality.bugsCreatedInPeriod).toBe(3); // b1,b2,b3
    expect(a.quality.bugsResolvedInPeriod).toBe(1); // b3

    /* ---------- no invalid percentages ---------- */
    expect(a.quality.approvalRate === null || Number.isFinite(a.quality.approvalRate)).toBe(true);
    expect(a.quality.reprovalRate === null || Number.isFinite(a.quality.reprovalRate)).toBe(true);
    expect(a.productivity.completionRate === null || Number.isFinite(a.productivity.completionRate)).toBe(true);
  });

  it("empty period renders honest nulls, no NaN percentages", async () => {
    const s = await getDashboardSnapshot({ period: "custom", from: "2020-01-01", to: "2020-01-07" });
    const a = s.analytics;
    expect(a.productivity.created).toBe(0);
    expect(a.productivity.completed).toBe(0);
    expect(a.productivity.completionRate).toBeNull(); // no created denominator
    expect(a.quality.approvalRate).toBeNull(); // no QA considered
    expect(a.quality.reprovalRate).toBeNull();
    expect(a.quality.periodQaExecutions).toBe(0);
    // main KPIs still return real currently-active/currently-open values but period comparisons insufficient
    for (const kpi of a.mainKpis) {
      expect(kpi.comparison.percent).toBeNull();
      expect(kpi.comparison.hasSufficientData).toBe(false);
      expect(Number.isFinite(kpi.value as number)).toBe(true);
    }
    const rendered = JSON.stringify(s);
    expect(rendered).not.toContain("NaN");
    expect(rendered).not.toContain("Infinity");
  });
});
