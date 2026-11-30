import { describe, expect, it, vi } from "vitest";

const { selectQueue, inserts, updates } = vi.hoisted(() => ({ selectQueue: [] as unknown[], inserts: [] as unknown[], updates: [] as unknown[] }));

vi.mock("@/lib/db/client", () => {
  const makeSelect = (rows: unknown[]) => {
    const q: any = { // eslint-disable-line @typescript-eslint/no-explicit-any
      from() { return q; }, leftJoin() { return q; }, where() { return q; },
      groupBy() { return q; }, orderBy() { return q; }, limit() { return Promise.resolve(rows.slice(0,1)); },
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
vi.mock("drizzle-orm", async (o) => { const a = await o() as Record<string, unknown>; return { ...a, eq:()=>true, like:()=>true, and:()=>true, desc:(v:unknown)=>v, gte:()=>true, lte:()=>true, sql:()=>0 }; });
let idn = 0; vi.mock("node:crypto", () => ({ randomUUID: () => `id-${++idn}` }));

import { createBugFromExecution } from "@/modules/qa/service";

describe("QA bug origin", () => {
  it("creates bug from failed execution and links it", async () => {
    inserts.length = 0; updates.length = 0; idn = 0;
    (selectQueue as unknown[]).push([{ execution: { id: "e1", result: "REPROVADO", demandId: null }, case: { id: "c1", code: "PRJ-TC-001", projectId: "p1" } }]);
    const res = await createBugFromExecution("e1", { title: "Bug", description: "desc", priority: "ALTA" });
    expect(res.duplicate).toBe(false);
    expect(inserts.some((i) => (i as Record<string, unknown>).type === "BUG")).toBe(true);
    expect(updates.some((u) => (u as Record<string, unknown>).demandId)).toBe(true);
  });

  it("prevents duplicate bug for same execution", async () => {
    (selectQueue as unknown[]).push([{ execution: { id: "e1", result: "REPROVADO", demandId: "d-existing" }, case: { id: "c1", code: "PRJ-TC-001", projectId: "p1" } }]);
    const res = await createBugFromExecution("e1", { title: "Bug", priority: "ALTA" });
    expect(res).toEqual({ demandId: "d-existing", duplicate: true });
  });
});
