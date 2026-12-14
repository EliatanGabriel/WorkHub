import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";
import { existsSync, mkdirSync, rmSync } from "node:fs";
import path from "node:path";
import { freshTestDb, resetModules } from "../helpers/db";

let db: typeof import("@/lib/db/client").db;
let schema: typeof import("@/lib/db/schema");
let attachments: typeof import("@/modules/attachments/service");
let projectsSvc: typeof import("@/modules/projects/service");
let tasksSvc: typeof import("@/modules/tasks/service");
let qaSvc: typeof import("@/modules/qa/service");
let storageMod: typeof import("@/lib/storage");
const uploadsDir = path.resolve("./data/test-uploads-cleanup");

beforeAll(async () => {
  freshTestDb("attachments-cleanup");
  rmSync(uploadsDir, { recursive: true, force: true });
  mkdirSync(uploadsDir, { recursive: true });
  await resetModules();
  storageMod = await import("@/lib/storage");
  storageMod.setStorageProvider(new storageMod.LocalStorageProvider(uploadsDir));
  db = (await import("@/lib/db/client")).db;
  await (await import("@/lib/db/client")).dbReady;
  schema = await import("@/lib/db/schema");
  attachments = await import("@/modules/attachments/service");
  projectsSvc = await import("@/modules/projects/service");
  tasksSvc = await import("@/modules/tasks/service");
  qaSvc = await import("@/modules/qa/service");
});

afterAll(async () => {
  (await import("@/lib/db/client")).libsqlClient.close();
});

function makeFile(name: string, content = "hello") {
  return new File([Buffer.from(content)], name, { type: "text/plain" });
}

async function seedProject(id: string) {
  const now = new Date();
  await db.insert(schema.projects).values({ id, name: `P-${id}`, identifier: id.toUpperCase(), status: "active", technologies: [], createdAt: now, updatedAt: now });
}

async function seedTask(id: string) {
  const now = new Date();
  await db.insert(schema.tasks).values({ id, title: `T-${id}`, type: "PROFISSIONAL", priority: "MEDIA", status: "A_FAZER", createdAt: now, updatedAt: now });
}

describe("entity deletion cleans attachments (files + rows)", () => {
  beforeEach(async () => {
    rmSync(uploadsDir, { recursive: true, force: true });
    mkdirSync(uploadsDir, { recursive: true });
    await db.delete(schema.storageOperations);
    await db.delete(schema.attachments);
    await db.delete(schema.tasks);
    await db.delete(schema.qaExecutions);
    await db.delete(schema.qaCases);
    await db.delete(schema.qaSuites);
    await db.delete(schema.qaPlans);
    await db.delete(schema.projects);
  });

  it("deleting a project removes its attachment files and rows, preserving other projects'", async () => {
    await seedProject("proj-a");
    await seedProject("proj-b");
    const upA = await attachments.uploadAttachment({ entityType: "project", entityId: "proj-a", file: makeFile("a.txt", "aaa") });
    const upB = await attachments.uploadAttachment({ entityType: "project", entityId: "proj-b", file: makeFile("b.txt", "bbb") });
    expect(existsSync(path.join(uploadsDir, upA.storagePath))).toBe(true);

    await projectsSvc.deleteProject("proj-a");

    expect(await attachments.listAttachments("project", "proj-a")).toHaveLength(0);
    expect(existsSync(path.join(uploadsDir, upA.storagePath))).toBe(false);
    // Outro projeto intacto.
    expect(await attachments.listAttachments("project", "proj-b")).toHaveLength(1);
    expect(existsSync(path.join(uploadsDir, upB.storagePath))).toBe(true);
  });

  it("deleting a task removes its attachments", async () => {
    await seedTask("task-1");
    const up = await attachments.uploadAttachment({ entityType: "task", entityId: "task-1", file: makeFile("t.txt") });
    await tasksSvc.deleteTask("task-1");
    expect(await attachments.listAttachments("task", "task-1")).toHaveLength(0);
    expect(existsSync(path.join(uploadsDir, up.storagePath))).toBe(false);
  });

  it("deleting a QA plan removes plan, case and execution attachments", async () => {
    const now = new Date();
    await seedProject("proj-qa");
    await db.insert(schema.qaPlans).values({ id: "plan-1", projectId: "proj-qa", name: "QA", status: "RASCUNHO", createdAt: now, updatedAt: now });
    await db.insert(schema.qaCases).values({ id: "case-1", code: "QA-1", title: "Case", projectId: "proj-qa", planId: "plan-1", suiteId: null, steps: [], checklist: [], priority: "MEDIA", status: "ATIVO", createdAt: now, updatedAt: now });
    await db.insert(schema.qaExecutions).values({ id: "exec-1", caseId: "case-1", planId: "plan-1", executedAt: now, result: "REPROVADO", platform: "WEB", checklistResult: [], isRetest: false, createdAt: now });

    const upPlan = await attachments.uploadAttachment({ entityType: "qa_plan", entityId: "plan-1", file: makeFile("plan.txt") });
    const upCase = await attachments.uploadAttachment({ entityType: "qa_case", entityId: "case-1", file: makeFile("case.txt") });
    const upExec = await attachments.uploadAttachment({ entityType: "test_result", entityId: "exec-1", file: makeFile("exec.txt") });

    await qaSvc.deleteQaPlan("plan-1");

    expect(await attachments.listAttachments("qa_plan", "plan-1")).toHaveLength(0);
    expect(await attachments.listAttachments("qa_case", "case-1")).toHaveLength(0);
    expect(await attachments.listAttachments("test_result", "exec-1")).toHaveLength(0);
    for (const up of [upPlan, upCase, upExec]) {
      expect(existsSync(path.join(uploadsDir, up.storagePath))).toBe(false);
    }
  });
});
