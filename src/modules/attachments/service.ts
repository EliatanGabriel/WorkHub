import { and, desc, eq, inArray } from "drizzle-orm";
import path from "node:path";
import { randomUUID } from "node:crypto";
import { db } from "@/lib/db/client";
import { attachments, storageOperations, type AttachmentEntityType, type StorageOperationStatus } from "@/lib/db/schema";
import { getStorageProvider } from "@/lib/storage";
import { attachmentEntitySchema, validateAttachmentFile } from "@/lib/validations/attachment";
import { projects } from "@/lib/db/schema/projects";
import { demands } from "@/lib/db/schema/demands";
import { qaCases, qaExecutions, qaPlans } from "@/lib/db/schema/qa";
import { tasks } from "@/lib/db/schema/organization";
import { activityReports } from "@/lib/db/schema/spaces";

const pendingStatuses: StorageOperationStatus[] = ["PENDING_UPLOAD", "PENDING_DELETE", "FAILED"];

function safeErrorMessage(err: unknown) {
  const msg = err instanceof Error ? err.message : String(err);
  return msg.slice(0, 500);
}

function sanitizeStorageName(name: string) {
  return name.replace(/[^a-zA-Z0-9._-]/g, "_").slice(0, 120) || "file";
}

async function assertEntityExists(entityType: AttachmentEntityType, entityId: string) {
  const checks = {
    project: () => db.select({ id: projects.id }).from(projects).where(eq(projects.id, entityId)).limit(1),
    demand: () => db.select({ id: demands.id }).from(demands).where(eq(demands.id, entityId)).limit(1),
    test_result: () => db.select({ id: qaExecutions.id }).from(qaExecutions).where(eq(qaExecutions.id, entityId)).limit(1),
    task: () => db.select({ id: tasks.id }).from(tasks).where(eq(tasks.id, entityId)).limit(1),
    qa_plan: () => db.select({ id: qaPlans.id }).from(qaPlans).where(eq(qaPlans.id, entityId)).limit(1),
    qa_case: () => db.select({ id: qaCases.id }).from(qaCases).where(eq(qaCases.id, entityId)).limit(1),
    activity_report: () => db.select({ id: activityReports.id }).from(activityReports).where(eq(activityReports.id, entityId)).limit(1),
  } as const;
  const rows = await checks[entityType]();
  if (!rows[0]) throw new Error("Entidade de anexo não encontrada");
}

async function createStorageOperation(input: {
  id: string;
  operationType: "UPLOAD" | "DELETE";
  status: StorageOperationStatus;
  attachmentId?: string | null;
  entityType?: string | null;
  entityId?: string | null;
  storagePath: string;
  provider: string;
  errorMessage?: string | null;
  details?: Record<string, unknown> | null;
  completedAt?: Date | null;
}) {
  const now = new Date();
  await db.insert(storageOperations).values({
    id: input.id,
    operationType: input.operationType,
    status: input.status,
    attachmentId: input.attachmentId ?? null,
    entityType: input.entityType ?? null,
    entityId: input.entityId ?? null,
    storagePath: input.storagePath,
    provider: input.provider,
    errorMessage: input.errorMessage ?? null,
    details: input.details ?? null,
    createdAt: now,
    updatedAt: now,
    completedAt: input.completedAt ?? null,
  });
}

async function updateStorageOperation(id: string, patch: {
  status: StorageOperationStatus;
  errorMessage?: string | null;
  details?: Record<string, unknown> | null;
  completedAt?: Date | null;
  attachmentId?: string | null;
}) {
  await db.update(storageOperations).set({
    status: patch.status,
    errorMessage: patch.errorMessage ?? null,
    details: patch.details ?? null,
    completedAt: patch.completedAt ?? null,
    ...(patch.attachmentId !== undefined ? { attachmentId: patch.attachmentId } : {}),
    updatedAt: new Date(),
  }).where(eq(storageOperations.id, id));
}

export async function listAttachments(entityType: AttachmentEntityType, entityId: string) {
  return db.select().from(attachments)
    .where(and(eq(attachments.entityType, entityType), eq(attachments.entityId, entityId)))
    .orderBy(desc(attachments.createdAt));
}

export async function listStorageOperations(filter?: { status?: StorageOperationStatus | StorageOperationStatus[]; pendingOnly?: boolean }) {
  const statuses = filter?.pendingOnly
    ? pendingStatuses
    : filter?.status
      ? Array.isArray(filter.status) ? filter.status : [filter.status]
      : null;
  const query = db.select().from(storageOperations);
  if (statuses) return query.where(inArray(storageOperations.status, statuses)).orderBy(desc(storageOperations.createdAt));
  return query.orderBy(desc(storageOperations.createdAt));
}

export type AttachmentUploadResult = { id: string; storagePath: string; operationId: string };

export async function uploadAttachment(input: { entityType: string; entityId: string; file: File }): Promise<AttachmentUploadResult> {
  const entityType = attachmentEntitySchema.parse(input.entityType) as AttachmentEntityType;
  const file = input.file;
  validateAttachmentFile(file);
  await assertEntityExists(entityType, input.entityId);
  const buffer = Buffer.from(await file.arrayBuffer());
  const storage = getStorageProvider();
  const provider = storage.constructor.name;
  const operationId = crypto.randomUUID();
  const attachmentId = crypto.randomUUID();
  const folder = `${entityType}/${input.entityId}`;
  const fileName = `${randomUUID()}-${sanitizeStorageName(file.name)}`;
  const storagePath = path.posix.join(folder, fileName).replace(/^\/+/, "");

  await createStorageOperation({
    id: operationId,
    operationType: "UPLOAD",
    status: "PENDING_UPLOAD",
    attachmentId,
    entityType,
    entityId: input.entityId,
    storagePath,
    provider,
    details: { originalName: file.name, mimeType: file.type, size: file.size, phase: "before_storage_save" },
  });

  let stored: { storagePath: string; fileName: string };
  try {
    stored = await storage.save({ buffer, originalName: file.name, mimeType: file.type, folder, storagePath, fileName });
  } catch (err) {
    const storageError = safeErrorMessage(err);
    await updateStorageOperation(operationId, {
      status: "FAILED",
      errorMessage: storageError,
      details: { originalName: file.name, mimeType: file.type, size: file.size, phase: "storage_save" },
      completedAt: new Date(),
      attachmentId,
    }).catch(() => undefined);
    throw err;
  }

  try {
    await db.transaction(async (tx) => {
      await tx.insert(attachments).values({
        id: attachmentId,
        entityType,
        entityId: input.entityId,
        fileName: stored.fileName,
        originalName: file.name,
        mimeType: file.type,
        size: file.size,
        storagePath: stored.storagePath,
        uploadedById: null,
        createdAt: new Date(),
      });
      await tx.update(storageOperations).set({
        status: "COMPLETED",
        attachmentId,
        details: { originalName: file.name, mimeType: file.type, size: file.size, phase: "completed" },
        completedAt: new Date(),
        updatedAt: new Date(),
      }).where(eq(storageOperations.id, operationId));
    });
  } catch (err) {
    const dbError = safeErrorMessage(err);
    try {
      await storage.delete(stored.storagePath);
      await updateStorageOperation(operationId, {
        status: "FAILED",
        errorMessage: dbError,
        details: { originalName: file.name, mimeType: file.type, size: file.size, compensation: "completed", phase: "db_insert" },
        completedAt: new Date(),
        attachmentId,
      });
    } catch (compensationErr) {
      const compensationError = safeErrorMessage(compensationErr);
      console.error("[attachments] compensation failed after db insert error", { storagePath: stored.storagePath, compensationError });
      await updateStorageOperation(operationId, {
        status: "FAILED",
        errorMessage: `DB insert falhou: ${dbError}; compensação falhou: ${compensationError}`,
        details: { originalName: file.name, mimeType: file.type, size: file.size, compensation: "failed", phase: "db_insert" },
        completedAt: new Date(),
        attachmentId,
      }).catch(() => undefined);
      throw new Error(`Falha ao salvar metadados do anexo; compensação de storage também falhou: ${dbError}`);
    }
    throw err;
  }
  return { id: attachmentId, storagePath: stored.storagePath, operationId };
}

export type AttachmentDeleteResult = { deleted: boolean; reason?: "not_found"; storagePath?: string; operationId?: string };

export async function deleteAttachment(
  id: string,
  expected?: { entityType: AttachmentEntityType; entityId: string },
): Promise<AttachmentDeleteResult> {
  const [row] = await db.select().from(attachments).where(eq(attachments.id, id)).limit(1);
  if (!row || (expected && (row.entityType !== expected.entityType || row.entityId !== expected.entityId))) {
    return { deleted: false, reason: "not_found" };
  }
  const storage = getStorageProvider();
  const provider = storage.constructor.name;
  const operationId = crypto.randomUUID();
  await createStorageOperation({
    id: operationId,
    operationType: "DELETE",
    status: "PENDING_DELETE",
    attachmentId: row.id,
    entityType: row.entityType,
    entityId: row.entityId,
    storagePath: row.storagePath,
    provider,
    details: { originalName: row.originalName },
  });
  try {
    await storage.delete(row.storagePath);
    await db.transaction(async (tx) => {
      const deleted = await tx.delete(attachments).where(eq(attachments.id, id)).returning({ id: attachments.id });
      if (!deleted.length) throw new Error("Anexo não encontrado ao concluir a exclusão");
      await tx.update(storageOperations).set({
        status: "COMPLETED",
        completedAt: new Date(),
        updatedAt: new Date(),
      }).where(eq(storageOperations.id, operationId));
    });
  } catch (err) {
    const errorMessage = safeErrorMessage(err);
    console.error("[attachments] delete failed; metadata was kept", { id, storagePath: row.storagePath, errorMessage });
    await updateStorageOperation(operationId, {
      status: "FAILED",
      errorMessage,
      details: { originalName: row.originalName, phase: "storage_delete_or_metadata_delete" },
      completedAt: new Date(),
    }).catch(() => undefined);
    throw new Error("Falha ao excluir anexo; metadados mantidos e operação registrada como FAILED.");
  }
  return { deleted: true, storagePath: row.storagePath, operationId };
}

export type AttachmentCleanupResult = {
  deleted: number;
  failed: number;
  failures: Array<{ attachmentId: string; storagePath: string; error: string }>;
};

/**
 * Remove arquivos e metadados de anexos de UMA entidade antes da exclusão dela.
 * Estratégia: exclui o arquivo no storage primeiro e só então remove o registro
 * (deleteAttachment); falhas por arquivo ficam registradas como FAILED em
 * storage_operations para limpeza posterior/retry — nunca lança, para não
 * travar a exclusão da entidade, mas os órfãos ficam rastreáveis.
 */
export async function deleteAttachmentsForEntity(
  entityType: AttachmentEntityType,
  entityId: string,
): Promise<AttachmentCleanupResult> {
  const rows = await listAttachments(entityType, entityId);
  const result: AttachmentCleanupResult = { deleted: 0, failed: 0, failures: [] };
  for (const row of rows) {
    try {
      const res = await deleteAttachment(row.id, { entityType, entityId });
      if (res.deleted) result.deleted += 1;
      else {
        result.failed += 1;
        result.failures.push({ attachmentId: row.id, storagePath: row.storagePath, error: res.reason ?? "not_found" });
      }
    } catch (err) {
      result.failed += 1;
      result.failures.push({
        attachmentId: row.id,
        storagePath: row.storagePath,
        error: safeErrorMessage(err),
      });
    }
  }
  if (result.failed > 0) {
    console.error("[attachments] limpeza na exclusão da entidade deixou pendências", {
      entityType,
      entityId,
      deleted: result.deleted,
      failures: result.failures.length,
    });
  }
  return result;
}

/** Remove anexos de várias entidades (ex.: plano QA + seus casos/execuções). */
export async function deleteAttachmentsForEntities(
  pairs: Array<{ entityType: AttachmentEntityType; entityId: string }>,
): Promise<AttachmentCleanupResult> {
  const total: AttachmentCleanupResult = { deleted: 0, failed: 0, failures: [] };
  for (const pair of pairs) {
    const part = await deleteAttachmentsForEntity(pair.entityType, pair.entityId);
    total.deleted += part.deleted;
    total.failed += part.failed;
    total.failures.push(...part.failures);
  }
  return total;
}

export async function getAttachmentById(id: string) {
  const [row] = await db.select().from(attachments).where(eq(attachments.id, id)).limit(1);
  return row ?? null;
}

export async function getStorageOperationById(id: string) {
  const [row] = await db.select().from(storageOperations).where(eq(storageOperations.id, id)).limit(1);
  return row ?? null;
}
