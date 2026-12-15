import { relations, sql } from "drizzle-orm";
import { integer, sqliteTable, text, index } from "drizzle-orm/sqlite-core";
import { users } from "./auth";

export const attachmentEntityValues = ["project", "demand", "test_result", "task", "qa_plan", "qa_case", "activity_report"] as const;
export type AttachmentEntityType = (typeof attachmentEntityValues)[number];

export const storageOperationTypeValues = ["UPLOAD", "DELETE"] as const;
export const storageOperationStatusValues = ["PENDING_UPLOAD", "PENDING_DELETE", "COMPLETED", "FAILED"] as const;
export type StorageOperationType = (typeof storageOperationTypeValues)[number];
export type StorageOperationStatus = (typeof storageOperationStatusValues)[number];

export const attachments = sqliteTable("attachments", {
  id: text("id").primaryKey(),
  entityType: text("entity_type", { enum: attachmentEntityValues }).notNull(),
  entityId: text("entity_id").notNull(),
  fileName: text("file_name").notNull(),
  originalName: text("original_name").notNull(),
  mimeType: text("mime_type").notNull(),
  size: integer("size").notNull(),
  storagePath: text("storage_path").notNull(),
  uploadedById: text("uploaded_by_id").references(() => users.id, { onDelete: "set null" }),
  createdAt: integer("created_at", { mode: "timestamp_ms" }).notNull().default(sql`(unixepoch() * 1000)`),
}, (t) => [index("attachments_entity_idx").on(t.entityType, t.entityId), index("attachments_storage_path_idx").on(t.storagePath)]);

export const storageOperations = sqliteTable("storage_operations", {
  id: text("id").primaryKey(),
  operationType: text("operation_type", { enum: storageOperationTypeValues }).notNull(),
  status: text("status", { enum: storageOperationStatusValues }).notNull(),
  attachmentId: text("attachment_id"),
  entityType: text("entity_type"),
  entityId: text("entity_id"),
  storagePath: text("storage_path").notNull(),
  provider: text("provider").notNull(),
  errorMessage: text("error_message"),
  details: text("details", { mode: "json" }).$type<Record<string, unknown> | null>(),
  createdAt: integer("created_at", { mode: "timestamp_ms" }).notNull().default(sql`(unixepoch() * 1000)`),
  updatedAt: integer("updated_at", { mode: "timestamp_ms" }).notNull().default(sql`(unixepoch() * 1000)`),
  completedAt: integer("completed_at", { mode: "timestamp_ms" }),
}, (t) => [
  index("storage_operations_status_idx").on(t.status),
  index("storage_operations_attachment_idx").on(t.attachmentId),
  index("storage_operations_storage_path_idx").on(t.storagePath),
]);

export const attachmentsRelations = relations(attachments, ({ one }) => ({
  uploadedBy: one(users, { fields: [attachments.uploadedById], references: [users.id] }),
}));
