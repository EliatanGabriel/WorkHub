import { beforeEach, describe, expect, it, vi } from "vitest";

const { selectQueue, inserts, updates } = vi.hoisted(() => ({
  selectQueue: [] as unknown[][],
  inserts: [] as unknown[],
  updates: [] as unknown[],
}));

vi.mock("@/lib/db/client", () => {
  const makeSelect = (rows: unknown[]) => {
    const q: any = { // eslint-disable-line @typescript-eslint/no-explicit-any
      from() { return q; }, leftJoin() { return q; }, where() { return q; },
      groupBy() { return q; }, orderBy() { return q; },
      limit() { return Promise.resolve(rows.slice(0, 1)); },
      then(res: (v: unknown) => unknown, rej: (e: unknown) => unknown) { return Promise.resolve(rows).then(res, rej); },
    };
    return q;
  };
  const db: any = { // eslint-disable-line @typescript-eslint/no-explicit-any
    select: () => makeSelect((selectQueue.shift() as unknown[]) ?? []),
    insert: () => ({ values: async (v: unknown) => { inserts.push(v); } }),
    update: () => ({ set: (v: unknown) => ({ where: async () => { updates.push(v); } }) }),
    delete: () => ({ where: async () => {} }),
  };
  db.transaction = async (fn: (tx: typeof db) => Promise<unknown>) => fn(db);
  return { db };
});
vi.mock("drizzle-orm", async (o) => {
  const a = await o() as Record<string, unknown>;
  return { ...a, eq: () => true, like: () => true, and: () => true, desc: (v: unknown) => v, gte: () => true, lte: () => true, sql: () => 0 };
});

import { createBugFromExecution, createQaCase, createQaExecutionBatch, getQaDashboard } from "@/modules/qa/service";

const ids = {
  plan: "11111111-1111-4111-8111-111111111111",
  suite: "22222222-2222-4222-8222-222222222222",
  project: "33333333-3333-4333-8333-333333333333",
  demand: "44444444-4444-4444-8444-444444444444",
};

beforeEach(() => {
  selectQueue.length = 0;
  inserts.length = 0;
  updates.length = 0;
});

describe("QA batch execution", () => {
  it("creates a run and one execution per active case with shared metadata", async () => {
    selectQueue.push(
      [{ id: ids.plan, projectId: ids.project }],
      [{ id: ids.suite }],
      [
        { case: { id: "case-1", planId: ids.plan, suiteId: ids.suite, status: "ATIVO", demandId: null, checklist: [{ title: "item", done: true }] } },
        { case: { id: "case-2", planId: ids.plan, suiteId: ids.suite, status: "ATIVO", demandId: null, checklist: [] } },
        { case: { id: "case-3", planId: ids.plan, suiteId: ids.suite, status: "ARQUIVADO", demandId: null, checklist: [] } },
      ],
    );
    const res = await createQaExecutionBatch({
      planId: ids.plan, suiteId: ids.suite, testedVersion: "v1.0.0",
      gitBranch: "main", environment: "homologacao", platform: "WEB",
    });
    expect(res).toMatchObject({ totalCases: 2, executedCases: 0 });
    expect(res.runId).toBeTruthy();
    const run = inserts.find((v) => (v as Record<string, unknown>).projectId === ids.project) as Record<string, unknown>;
    expect(run).toMatchObject({ planId: ids.plan, suiteId: ids.suite, status: "EM_ANDAMENTO", testedVersion: "v1.0.0", gitBranch: "main" });
    const batch = inserts.find((v) => Array.isArray(v)) as Record<string, unknown>[];
    expect(batch).toHaveLength(2);
    expect(batch.every((e) => e.runId === res.runId && e.result === "NAO_EXECUTADO" && e.testedVersion === "v1.0.0")).toBe(true);
    expect(batch[0].checklistResult).toEqual([{ title: "item", done: false }]);
    expect(updates.some((u) => (u as Record<string, unknown>).status === "EM_ANDAMENTO" && (u as Record<string, unknown>).totalCases === 2 && (u as Record<string, unknown>).executedCases === 0)).toBe(true);
  });
});

describe("QA traceability", () => {
  it("copies demand criteria and checklist into a new case when fields are empty", async () => {
    selectQueue.push(
      [{ identifier: "PRJ" }],
      [{ count: 0 }],
      [{ acceptanceCriteria: "critério da demanda" }],
      [{ title: "aceito", done: true }, { title: "segundo", done: false }],
    );
    await createQaCase({
      projectId: ids.project, planId: ids.plan, title: "Caso vinculado",
      steps: [], priority: "MEDIA", status: "ATIVO", demandId: ids.demand,
    });
    const row = inserts.at(-1) as Record<string, unknown>;
    expect(row.acceptanceCriteria).toBe("critério da demanda");
    expect(row.checklist).toEqual([{ title: "aceito", done: true }, { title: "segundo", done: false }]);
    expect(row.demandId).toBe(ids.demand);
  });

  it("keeps explicit case checklist instead of copying the demand", async () => {
    selectQueue.push([{ identifier: "PRJ" }], [{ count: 0 }], [{ acceptanceCriteria: "da demanda" }]);
    await createQaCase({
      projectId: ids.project, planId: ids.plan, title: "Caso com checklist próprio",
      steps: [], priority: "MEDIA", status: "ATIVO", demandId: ids.demand,
      acceptanceCriteria: "próprio", checklist: [{ title: "próprio", done: false }],
    });
    const row = inserts.at(-1) as Record<string, unknown>;
    expect(row.acceptanceCriteria).toBe("próprio");
    expect(row.checklist).toEqual([{ title: "próprio", done: false }]);
  });

  it("copies case acceptance data to the bug demand and keeps dedupe", async () => {
    selectQueue.push([{
      execution: { id: "exec-1", result: "REPROVADO", demandId: null },
      case: {
        id: "case-1", code: "PRJ-TC-001", projectId: ids.project,
        acceptanceCriteria: "critério do caso",
        checklist: [{ title: "item do caso", done: true }],
      },
    }]);
    const first = await createBugFromExecution("exec-1", { title: "Bug", priority: "ALTA" });
    expect(first.duplicate).toBe(false);
    const demand = inserts.find((v) => (v as Record<string, unknown>).type === "BUG") as Record<string, unknown>;
    expect(demand.acceptanceCriteria).toBe("critério do caso");
    const checklist = inserts.find((v) => Array.isArray(v)) as Record<string, unknown>[];
    expect(checklist[0]).toMatchObject({ title: "item do caso", done: true });
    expect(updates.some((u) => (u as Record<string, unknown>).demandId === first.demandId)).toBe(true);

    selectQueue.push([{
      execution: { id: "exec-1", result: "REPROVADO", demandId: first.demandId },
      case: { id: "case-1", code: "PRJ-TC-001", projectId: ids.project },
    }]);
    const second = await createBugFromExecution("exec-1", { title: "Bug", priority: "ALTA" });
    expect(second).toEqual({ demandId: first.demandId, duplicate: true });
  });
});

describe("QA dashboard approval rate", () => {
  it("excludes not executed results from the denominator", async () => {
    selectQueue.push(
      [{ total: 1 }],
      [
        { result: "APROVADO", count: 1 },
        { result: "REPROVADO", count: 1 },
        { result: "NAO_EXECUTADO", count: 4 },
      ],
      [{ count: 1 }],
    );
    const dash = await getQaDashboard();
    expect(dash.approvalRate).toBe(50);
    expect(dash.executedCases).toBe(2);
    expect(dash.totalExecutions).toBe(6);
  });
});
