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
    update: () => ({ set: (v: unknown) => ({ where: () => { updates.push(v); return { returning: async () => [{ id: "c1" }] }; } }) }),
    delete: () => ({ where: () => ({ returning: async () => [{ id: "c1" }] }) }),
  };
  db.transaction = async (fn: (tx: typeof db) => Promise<unknown>) => fn(db);
  return { db };
});
vi.mock("drizzle-orm", async (o) => { const a = await o() as Record<string, unknown>; return { ...a, eq:()=>true, like:()=>true, and:()=>true, desc:(v:unknown)=>v, sql:()=>0 }; });
vi.mock("node:crypto", () => ({ randomUUID: () => "uuid-1" }));

import { getProjectDemandSummary } from "@/modules/projects/service";
import { addChecklistItem, toggleChecklistItem, updateDemandStatus } from "@/modules/demands/service";

describe("project-demand relations", () => {
  it("computes demand summary indicators", async () => {
    (selectQueue as unknown[]).push([{ status: "BACKLOG", count: 2 }, { status: "CONCLUIDA", count: 1 }, { status: "EM_ANDAMENTO", count: 3 }]);
    const s = await getProjectDemandSummary("p1");
    expect(s.total).toBe(6);
    expect(s.open).toBe(5);
    expect(s.CONCLUIDA).toBe(1);
  });

  it("records status change history", async () => {
    inserts.length = 0; updates.length = 0;
    (selectQueue as unknown[]).push([{ status: "BACKLOG" }]);
    await updateDemandStatus("d1", "EM_ANDAMENTO");
    expect(updates.length).toBeGreaterThan(0);
    expect(inserts.length).toBeGreaterThan(0);
  });

  it("handles checklist add/toggle", async () => {
    inserts.length = 0; updates.length = 0;
    await addChecklistItem("d1", "Item");
    await toggleChecklistItem("d1", "c1", true);
    expect(inserts.length).toBeGreaterThan(0);
    expect(updates.length).toBeGreaterThan(0);
  });
});
