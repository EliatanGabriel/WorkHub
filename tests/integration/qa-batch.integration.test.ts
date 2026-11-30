import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";
import { randomUUID } from "node:crypto";
import { eq } from "drizzle-orm";
import { freshTestDb, resetModules } from "../helpers/db";

let db: typeof import("@/lib/db/client").db;
let schema: typeof import("@/lib/db/schema");
let service: typeof import("@/modules/qa/service");

const now = new Date();

beforeAll(async () => {
  freshTestDb("qa-batch");
  await resetModules();
  db = (await import("@/lib/db/client")).db;
  await (await import("@/lib/db/client")).dbReady;
  schema = await import("@/lib/db/schema");
  service = await import("@/modules/qa/service");
});

afterAll(async () => { (await import("@/lib/db/client")).libsqlClient.close(); });

beforeEach(async () => {
  await db.delete(schema.qaExecutions);
  await db.delete(schema.qaRuns);
  await db.delete(schema.qaCases);
  await db.delete(schema.qaSuites);
  await db.delete(schema.qaPlans);
  await db.delete(schema.demandChecklists);
  await db.delete(schema.demands);
  await db.delete(schema.projectVersions);
  await db.delete(schema.projects);
});

async function seedProject(id = randomUUID()) {
  await db.insert(schema.projects).values({
    id, name: "QA batch", identifier: `QB${id.slice(0, 6)}`, category: null,
    status: "active", technologies: [], repositoryUrl: null, startDate: null,
    endDate: null, notes: null, createdById: null, createdAt: now, updatedAt: now,
  });
  return id;
}

async function seedPlan(projectId: string, id = randomUUID()) {
  await db.insert(schema.qaPlans).values({
    id, projectId, name: "Plano batch", description: null, objective: null,
    scope: null, preconditions: null, status: "ATIVO", createdAt: now, updatedAt: now,
  });
  return id;
}

async function seedSuite(planId: string, id = randomUUID(), name = "Suíte A") {
  await db.insert(schema.qaSuites).values({ id, planId, name, description: null, sortOrder: 0, createdAt: now, updatedAt: now });
  return id;
}

async function seedCase(input: {
  projectId: string; planId: string; suiteId?: string | null; demandId?: string | null;
  code?: string; status?: "ATIVO" | "ARQUIVADO"; acceptanceCriteria?: string | null;
  checklist?: { title: string; done: boolean }[];
}) {
  const id = randomUUID();
  await db.insert(schema.qaCases).values({
    id, code: input.code ?? `TC-${id.slice(0, 8)}`, title: `Caso ${id.slice(0, 4)}`,
    description: null, projectId: input.projectId, planId: input.planId,
    suiteId: input.suiteId ?? null, demandId: input.demandId ?? null,
    preconditions: null, steps: [], expectedResult: null,
    acceptanceCriteria: input.acceptanceCriteria ?? null,
    checklist: input.checklist ?? [], priority: "MEDIA", category: "Fluxo",
    status: input.status ?? "ATIVO", createdAt: now, updatedAt: now,
  });
  return id;
}

describe("QA batch integration", () => {
  it("creates a run with shared metadata and one execution per active case of the suite", async () => {
    const projectId = await seedProject();
    const planId = await seedPlan(projectId);
    const suiteA = await seedSuite(planId);
    const suiteB = await seedSuite(planId, randomUUID(), "Suíte B");
    const versionId = randomUUID();
    await db.insert(schema.projectVersions).values({ id: versionId, projectId, name: "v2.0.0", description: null, createdAt: now });
    await seedCase({ projectId, planId, suiteId: suiteA });
    await seedCase({ projectId, planId, suiteId: suiteA });
    await seedCase({ projectId, planId, suiteId: suiteB });
    await seedCase({ projectId, planId, suiteId: suiteA, status: "ARQUIVADO" });

    const res = await service.createQaExecutionBatch({
      planId, suiteId: suiteA, projectVersionId: versionId,
      gitBranch: "release/2.0", environment: "homologacao", platform: "ANDROID",
    });
    expect(res.totalCases).toBe(2);
    expect(res.executedCases).toBe(2);
    const run = await service.getQaRunById(res.runId);
    expect(run).toMatchObject({ status: "CONCLUIDA", totalCases: 2, executedCases: 2, testedVersion: "v2.0.0", gitBranch: "release/2.0" });
    const executions = await db.select().from(schema.qaExecutions).where(eq(schema.qaExecutions.runId, res.runId));
    expect(executions).toHaveLength(2);
    expect(executions.every((e) => e.projectVersionId === versionId && e.testedVersion === "v2.0.0" && e.platform === "ANDROID")).toBe(true);

    const all = await service.createQaExecutionBatch({ planId, testedVersion: "v3", platform: "WEB" });
    expect(all.totalCases).toBe(3);
  });

  it("copies demand acceptance criteria and checklist to cases and filters by demandId", async () => {
    const projectId = await seedProject();
    const planId = await seedPlan(projectId);
    const demandId = randomUUID();
    await db.insert(schema.demands).values({
      id: demandId, title: "Demanda origem", description: null, type: "BUG", projectId,
      priority: "ALTA", status: "BACKLOG", acceptanceCriteria: "critério original",
      technicalNotes: null, createdById: null, createdAt: now, updatedAt: now,
    });
    await db.insert(schema.demandChecklists).values([
      { id: randomUUID(), demandId, title: "item um", done: true, position: 0, createdAt: now, updatedAt: now },
      { id: randomUUID(), demandId, title: "item dois", done: false, position: 1, createdAt: now, updatedAt: now },
    ]);

    const caseId = await service.createQaCase({
      projectId, planId, title: "Caso rastreável", steps: [], priority: "MEDIA", status: "ATIVO", demandId,
    });
    const [created] = await service.listQaCases({ demandId });
    expect(created.case.id).toBe(caseId);
    expect(created.case.acceptanceCriteria).toBe("critério original");
    expect(created.case.checklist).toEqual([{ title: "item um", done: true }, { title: "item dois", done: false }]);

    await service.updateQaCase(caseId, {
      projectId, planId, title: "Caso rastreável atualizado", steps: [], priority: "ALTA", status: "ATIVO", demandId,
    });
    const [updated] = await service.listQaCases({ demandId });
    expect(updated.case.acceptanceCriteria).toBe("critério original");
    expect(updated.case.checklist).toHaveLength(2);
  });

  it("copies case acceptance data into the bug demand and deduplicates by execution", async () => {
    const projectId = await seedProject();
    const planId = await seedPlan(projectId);
    const caseId = await seedCase({
      projectId, planId, acceptanceCriteria: "aceite do caso",
      checklist: [{ title: "critério do caso", done: true }],
    });
    const executionId = await service.createQaExecution({
      caseId, executedAt: now.toISOString(), result: "REPROVADO", platform: "WEB",
      checklistResult: [{ title: "critério do caso", done: true }], isRetest: false,
    });
    const first = await service.createBugFromExecution(executionId, { title: "Bug QA", priority: "ALTA" });
    const second = await service.createBugFromExecution(executionId, { title: "Bug QA", priority: "ALTA" });
    expect(first.duplicate).toBe(false);
    expect(second).toEqual({ demandId: first.demandId, duplicate: true });
    const [bug] = await db.select().from(schema.demands).where(eq(schema.demands.id, first.demandId));
    expect(bug.acceptanceCriteria).toBe("aceite do caso");
    const checklist = await db.select().from(schema.demandChecklists).where(eq(schema.demandChecklists.demandId, first.demandId));
    expect(checklist).toMatchObject([{ title: "critério do caso", done: true }]);
    const [execution] = await db.select().from(schema.qaExecutions).where(eq(schema.qaExecutions.id, executionId));
    expect(execution.demandId).toBe(first.demandId);
  });

  it("computes approval rate excluding not executed executions", async () => {
    const projectId = await seedProject();
    const planId = await seedPlan(projectId);
    const caseIds = [
      await seedCase({ projectId, planId }),
      await seedCase({ projectId, planId }),
      await seedCase({ projectId, planId }),
    ];
    for (const [index, result] of ["APROVADO", "REPROVADO", "NAO_EXECUTADO"].entries()) {
      await db.insert(schema.qaExecutions).values({
        id: randomUUID(), caseId: caseIds[index], planId, executedAt: now,
        result: result as "APROVADO" | "REPROVADO" | "NAO_EXECUTADO",
        platform: "WEB", checklistResult: [], isRetest: false, createdAt: now,
      });
    }
    const dash = await service.getQaDashboard({ projectId });
    expect(dash.totalExecutions).toBe(3);
    expect(dash.executedCases).toBe(2);
    expect(dash.approvalRate).toBe(50);
  });
});
