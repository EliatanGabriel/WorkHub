import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";
import { mkdirSync, rmSync } from "node:fs";
import path from "node:path";
import { freshTestDb, resetModules } from "../helpers/db";
import type { AttachmentEntityType } from "@/lib/db/schema";

let db: typeof import("@/lib/db/client").db; let schema: typeof import("@/lib/db/schema"); let service: typeof import("@/modules/attachments/service"); let storageMod: typeof import("@/lib/storage");
const uploadsDir = path.resolve("./data/test-uploads-att");

beforeAll(async () => {
  freshTestDb("attachments");
  rmSync(uploadsDir, { recursive: true, force: true });
  mkdirSync(uploadsDir, { recursive: true });
  await resetModules();
  storageMod = await import("@/lib/storage");
  storageMod.setStorageProvider(new storageMod.LocalStorageProvider(uploadsDir));
  db = (await import("@/lib/db/client")).db;
  await (await import("@/lib/db/client")).dbReady;
  schema = await import("@/lib/db/schema");
  service = await import("@/modules/attachments/service");
});

afterAll(async () => { (await import("@/lib/db/client")).libsqlClient.close(); });

function makeFile(name: string, type: string, content = "hello", sizeOverride?: number) {
  const buf = Buffer.from(content);
  return new File([sizeOverride ? Buffer.alloc(sizeOverride, 1) : buf], name, { type });
}

async function seedProject(id = "p1") {
  const now = new Date();
  await db.insert(schema.projects).values({ id, name: "P", description: null, identifier: id.toUpperCase(), category: null, status: "active", technologies: [], repositoryUrl: null, startDate: null, endDate: null, notes: null, createdById: null, createdAt: now, updatedAt: now });
}

async function seedNote(id = "n1") {
  const now = new Date();
  await db.insert(schema.knowledgeNotes).values({ id, title: "Note", content: "content", tags: [], isFavorite: false, archivedAt: null, categoryId: null, projectId: null, createdAt: now, updatedAt: now });
}

async function seedTask(id = "t1") {
  const now = new Date();
  await db.insert(schema.tasks).values({ id, title: "Task", description: null, categoryId: null, type: "PROFISSIONAL", projectId: null, demandId: null, milestoneId: null, assigneeId: null, parentTaskId: null, priority: "MEDIA", status: "A_FAZER", startDate: null, dueDate: null, dueTime: null, estimatedMinutes: null, notes: null, completedAt: null, createdAt: now, updatedAt: now });
}

async function seedQaEntities(planId = "qa-plan-1", caseId = "qa-case-1") {
  const now = new Date();
  await seedProject("p-qa");
  await db.insert(schema.qaPlans).values({ id: planId, projectId: "p-qa", name: "QA Plan", description: null, objective: null, scope: null, preconditions: null, status: "RASCUNHO", createdAt: now, updatedAt: now });
  await db.insert(schema.qaCases).values({ id: caseId, code: `QA-${caseId}`, title: "QA Case", description: null, projectId: "p-qa", planId, suiteId: null, demandId: null, preconditions: null, steps: [], expectedResult: null, acceptanceCriteria: null, checklist: [], priority: "MEDIA", category: null, status: "ATIVO", createdAt: now, updatedAt: now });
}

describe("attachments integration", () => {
  beforeEach(async () => {
    rmSync(uploadsDir, { recursive: true, force: true });
    mkdirSync(uploadsDir, { recursive: true });
    await db.delete(schema.storageOperations);
    await db.delete(schema.attachments);
    await db.delete(schema.knowledgeNotes);
    await db.delete(schema.tasks);
    await db.delete(schema.qaExecutions);
    await db.delete(schema.qaCases);
    await db.delete(schema.qaSuites);
    await db.delete(schema.qaPlans);
    await db.delete(schema.demands);
    await db.delete(schema.projects);
  });

  it("uploads, lists, reads and deletes with real db and records COMPLETED operations", async () => {
    await seedProject();
    const res = await service.uploadAttachment({ entityType: "project", entityId: "p1", file: makeFile("a.txt", "text/plain", "content") });
    const rows = await service.listAttachments("project", "p1");
    expect(rows).toHaveLength(1);
    expect(rows[0].id).toBe(res.id);
    expect(rows[0].storagePath).toBe(res.storagePath);
    const stored = await storageMod.getStorageProvider().read(rows[0].storagePath);
    expect(stored.toString()).toBe("content");
    const uploadOp = await service.getStorageOperationById(res.operationId);
    expect(uploadOp?.status).toBe("COMPLETED");
    expect(uploadOp?.operationType).toBe("UPLOAD");
    expect(uploadOp?.storagePath).toBe(res.storagePath);

    const del = await service.deleteAttachment(rows[0].id);
    expect(del.deleted).toBe(true);
    expect(await service.listAttachments("project", "p1")).toHaveLength(0);
    await expect(storageMod.getStorageProvider().read(rows[0].storagePath)).rejects.toThrow();
    const delOp = await service.getStorageOperationById(del.operationId!);
    expect(delOp?.status).toBe("COMPLETED");
    expect(delOp?.operationType).toBe("DELETE");
    expect(delOp?.storagePath).toBe(res.storagePath);
  });

  it("keeps interrupted upload operation as PENDING_UPLOAD with storagePath (simulated crash before completion)", async () => {
    await seedProject();
    const opId = "op-interrupted";
    const storagePath = "project/p1/interrupted.txt";
    await db.insert(schema.storageOperations).values({
      id: opId,
      operationType: "UPLOAD",
      status: "PENDING_UPLOAD",
      attachmentId: "att-int",
      entityType: "project",
      entityId: "p1",
      storagePath,
      provider: "LocalStorageProvider",
      errorMessage: null,
      details: { phase: "before_storage_save" },
      createdAt: new Date(),
      updatedAt: new Date(),
      completedAt: null,
    });
    const pending = await service.listStorageOperations({ pendingOnly: true });
    expect(pending.find((p) => p.id === opId)?.status).toBe("PENDING_UPLOAD");
    expect(pending.find((p) => p.id === opId)?.storagePath).toBe(storagePath);
  });

  it("rejects upload for nonexistent entity", async () => {
    await expect(service.uploadAttachment({ entityType: "project", entityId: "missing", file: makeFile("a.txt", "text/plain", "x") })).rejects.toThrow(/Entidade de anexo não encontrada/);
  });

  it("rejects invalid entity type", async () => {
    await expect(service.uploadAttachment({ entityType: "bogus", entityId: "p1", file: makeFile("a.txt", "text/plain", "x") })).rejects.toThrow();
  });

  it("rejects oversize file", async () => {
    await seedProject();
    await expect(service.uploadAttachment({ entityType: "project", entityId: "p1", file: makeFile("big.bin", "text/plain", "x", 11 * 1024 * 1024) })).rejects.toThrow();
  });

  it("rejects invalid mime type", async () => {
    await seedProject();
    await expect(service.uploadAttachment({ entityType: "project", entityId: "p1", file: makeFile("a.exe", "application/x-msdownload", "x") })).rejects.toThrow();
  });

  it("blocks path traversal in storage read", async () => {
    await expect(storageMod.getStorageProvider().read("../../etc/passwd")).rejects.toThrow();
  });

  it("delete is idempotent for missing metadata", async () => {
    await expect(service.deleteAttachment("missing")).resolves.toEqual({ deleted: false, reason: "not_found" });
  });

  it("lists pending/failed operations for reconciliation", async () => {
    await seedProject();
    await db.insert(schema.storageOperations).values({
      id: "op-fail",
      operationType: "UPLOAD",
      status: "FAILED",
      attachmentId: "att-x",
      entityType: "project",
      entityId: "p1",
      storagePath: "project/p1/orphan.txt",
      provider: "LocalStorageProvider",
      errorMessage: "DB insert falhou; compensação falhou: blob down",
      details: { compensation: "failed" },
      createdAt: new Date(),
      updatedAt: new Date(),
      completedAt: new Date(),
    });
    const pending = await service.listStorageOperations({ pendingOnly: true });
    expect(pending.some((p) => p.id === "op-fail" && p.status === "FAILED" && p.storagePath === "project/p1/orphan.txt")).toBe(true);
  });

  it("repeated completed delete on missing metadata does not create duplicate metadata", async () => {
    await seedProject();
    const res = await service.uploadAttachment({ entityType: "project", entityId: "p1", file: makeFile("a.txt", "text/plain", "content") });
    await service.deleteAttachment(res.id);
    await expect(service.deleteAttachment(res.id)).resolves.toEqual({ deleted: false, reason: "not_found" });
    const rows = await service.listAttachments("project", "p1");
    expect(rows).toHaveLength(0);
  });

  it.each([
    ["application/zip", "archive.zip"],
    ["application/vnd.openxmlformats-officedocument.spreadsheetml.sheet", "sheet.xlsx"],
    ["application/vnd.openxmlformats-officedocument.wordprocessingml.document", "document.docx"],
    ["application/yaml", "config.yaml"],
    ["application/x-yaml", "config.yaml"],
    ["text/yaml", "config.yaml"],
    ["text/x-yaml", "config.yaml"],
  ])("accepts and stores MIME type %s", async (mimeType, fileName) => {
    await seedProject();
    const res = await service.uploadAttachment({ entityType: "project", entityId: "p1", file: makeFile(fileName, mimeType, "payload") });
    const [row] = await service.listAttachments("project", "p1");
    expect(row.mimeType).toBe(mimeType);
    expect(row.originalName).toBe(fileName);
    expect(row.storagePath.startsWith("project/p1/")).toBe(true);
    expect((await storageMod.getStorageProvider().read(row.storagePath)).toString()).toBe("payload");
    expect((await service.getStorageOperationById(res.operationId))?.status).toBe("COMPLETED");
  });

  it("uploads, lists and deletes attachments for task, note, qa_plan and qa_case entities", async () => {
    await seedProject();
    await seedTask();
    await seedNote();
    await seedQaEntities();
    const entityCases: { entityType: AttachmentEntityType; entityId: string }[] = [
      { entityType: "task", entityId: "t1" },
      { entityType: "note", entityId: "n1" },
      { entityType: "qa_plan", entityId: "qa-plan-1" },
      { entityType: "qa_case", entityId: "qa-case-1" },
    ];
    for (const { entityType, entityId } of entityCases) {
      const res = await service.uploadAttachment({ entityType, entityId, file: makeFile(`${entityType}.zip`, "application/zip", `${entityType} payload`) });
      const rows = await service.listAttachments(entityType, entityId);
      expect(rows).toHaveLength(1);
      expect(rows[0].id).toBe(res.id);
      expect(rows[0].mimeType).toBe("application/zip");
      expect(rows[0].storagePath.startsWith(`${entityType}/${entityId}/`)).toBe(true);
      expect((await storageMod.getStorageProvider().read(rows[0].storagePath)).toString()).toBe(`${entityType} payload`);
      expect(await service.deleteAttachment(res.id)).toMatchObject({ deleted: true });
      expect(await service.listAttachments(entityType, entityId)).toHaveLength(0);
    }
  });
});
