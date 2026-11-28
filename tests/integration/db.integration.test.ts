import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { freshTestDb, resetModules } from "../helpers/db";

let db: typeof import("@/lib/db/client").db;
let schema: typeof import("@/lib/db/schema");

beforeAll(async () => {
  freshTestDb("integration");
  await resetModules();
  const clientMod = await import("@/lib/db/client"); await clientMod.dbReady; db = clientMod.db; await db.$client.execute("PRAGMA foreign_keys = ON");
  schema = await import("@/lib/db/schema");
});

afterAll(async () => {
  const { libsqlClient } = await import("@/lib/db/client");
  libsqlClient.close();
});

describe("db integration", () => {
  it("applies migrations and has core tables", async () => {
    const tables = await db.$client.execute("SELECT name FROM sqlite_master WHERE type='table' ORDER BY name");
    const names = tables.rows.map((r: Record<string, unknown> | unknown[]) => String((r as Record<string, unknown>).name ?? (r as unknown[])[0]));
    expect(names).toEqual(expect.arrayContaining(["projects","demands","qa_cases","qa_executions","tasks","attachments","activity_logs"]));
  });

  it("enforces FK integrity for demand project", async () => {
    await expect(db.insert(schema.demands).values({
      id:"d1", title:"t", type:"BUG", projectId:"missing", priority:"MEDIA", status:"BACKLOG", acceptanceCriteria:null, technicalNotes:null, createdById:null, createdAt:new Date(), updatedAt:new Date()
    })).rejects.toThrow();
  });

  it("applies project FK behavior and preserves demand history on project delete", async () => {
    const now = new Date();
    await db.insert(schema.projects).values({ id:"p1", name:"P", description:null, identifier:"P1", category:null, status:"active", technologies:[], repositoryUrl:null, startDate:null, endDate:null, notes:null, createdById:null, createdAt:now, updatedAt:now });
    await db.insert(schema.demands).values({ id:"dm1", title:"D", type:"TAREFA", projectId:"p1", priority:"MEDIA", status:"BACKLOG", acceptanceCriteria:null, technicalNotes:null, createdById:null, createdAt:now, updatedAt:now });
    await db.insert(schema.demandHistory).values({ id:"h1", demandId:"dm1", userId:null, action:"created", field:null, oldValue:null, newValue:null, createdAt:now });
    await db.delete(schema.projects).where((await import("drizzle-orm")).eq(schema.projects.id,"p1"));
    const demands = await db.select().from(schema.demands);
    const hist = await db.select().from(schema.demandHistory);
    expect(demands).toHaveLength(1);
    expect(demands[0].projectId).toBeNull();
    expect(hist).toHaveLength(1);
  });

  it("keeps QA executions append-only by service design and prevents duplicate bug linkage", async () => {
    const now = new Date();
    await db.insert(schema.projects).values({ id:"p2", name:"P2", description:null, identifier:"P2", category:null, status:"active", technologies:[], repositoryUrl:null, startDate:null, endDate:null, notes:null, createdById:null, createdAt:now, updatedAt:now });
    await db.insert(schema.qaPlans).values({ id:"plan1", projectId:"p2", name:"Plan", description:null, objective:null, scope:null, preconditions:null, status:"ATIVO", createdAt:now, updatedAt:now });
    await db.insert(schema.qaCases).values({ id:"c1", projectId:"p2", planId:"plan1", suiteId:null, code:"QA-001", title:"Case", description:null, preconditions:null, steps:[{order:1,action:"a",expected:"e"}], expectedResult:"ok", priority:"MEDIA", category:null, status:"ATIVO", createdAt:now, updatedAt:now });
    await db.insert(schema.qaExecutions).values({ id:"e1", caseId:"c1", planId:"plan1", suiteId:null, executedAt:now, testedVersion:null, gitBranch:null, environment:null, platform:"WEB", observations:null, result:"REPROVADO", demandId:null, createdAt:now });
    const { createBugFromExecution } = await import("@/modules/qa/service");
    const r1 = await createBugFromExecution("e1", { title:"Bug QA", priority:"ALTA" });
    const r2 = await createBugFromExecution("e1", { title:"Bug QA 2", priority:"ALTA" });
    expect(r1.duplicate).toBe(false);
    expect(r2.duplicate).toBe(true);
    expect(r2.demandId).toBe(r1.demandId);
    const execs = await db.select().from(schema.qaExecutions);
    expect(execs).toHaveLength(1);
    expect(execs[0].demandId).toBe(r1.demandId);
  });
});
