import { z } from "zod";

export const BACKUP_MANIFEST_VERSION = "1" as const;

export const backupConsistencySchema = z.enum([
  "consistent_strict",
  "consistent_best_effort",
  "incomplete",
  "failed",
]);
export type BackupConsistency = z.infer<typeof backupConsistencySchema>;

export const backupStatusSchema = z.enum(["completed", "partial", "failed"]);
export type BackupStatus = z.infer<typeof backupStatusSchema>;

export const backupOriginSchema = z.enum(["local", "turso"]);
export type BackupOrigin = z.infer<typeof backupOriginSchema>;

export const backupScopeSchema = z.enum(["db_only", "db_and_attachments", "attachments_only"]);
export type BackupScope = z.infer<typeof backupScopeSchema>;

export const backupFileSchema = z.object({
  path: z.string().min(1),
  sha256: z.string().regex(/^[a-f0-9]{64}$/),
  sizeBytes: z.number().int().nonnegative(),
  kind: z.enum(["database", "export", "manifest", "attachment", "other"]),
});
export type BackupFileEntry = z.infer<typeof backupFileSchema>;

export const backupMigrationSchema = z.object({
  idx: z.number().int().nonnegative(),
  version: z.string(),
  when: z.number().int(),
  tag: z.string(),
  breakpoints: z.boolean().optional(),
});
export type BackupMigrationEntry = z.infer<typeof backupMigrationSchema>;

export const attachmentInventoryItemSchema = z.object({
  attachmentId: z.string().min(1),
  entityType: z.string().min(1),
  entityId: z.string().min(1),
  storagePath: z.string().min(1),
  fileName: z.string(),
  originalName: z.string(),
  mimeType: z.string(),
  size: z.number().int().nonnegative(),
  createdAt: z.string().nullable(),
  existsInStorage: z.boolean(),
  backupObjectPath: z.string().nullable(),
  checksumSha256: z.string().regex(/^[a-f0-9]{64}$/).nullable(),
  status: z.enum(["present", "missing_file", "copied", "copy_failed", "not_backed_up", "not_copied", "storage_unavailable"]),
  error: z.string().nullable(),
});
export type AttachmentInventoryItem = z.infer<typeof attachmentInventoryItemSchema>;

export const storageOperationSummarySchema = z.object({
  id: z.string(),
  operationType: z.string(),
  status: z.string(),
  attachmentId: z.string().nullable(),
  storagePath: z.string(),
  createdAt: z.string().nullable(),
  errorMessage: z.string().nullable(),
});
export type StorageOperationSummary = z.infer<typeof storageOperationSummarySchema>;

export const backupManifestSchema = z.object({
  manifestVersion: z.literal(BACKUP_MANIFEST_VERSION),
  backupId: z.string().min(1),
  createdAtUtc: z.string().datetime(),
  appVersion: z.string().nullable(),
  gitCommit: z.string().nullable(),
  origin: backupOriginSchema,
  backupType: z.enum(["full", "db", "inventory"]),
  scope: backupScopeSchema,
  includesAttachmentBlobs: z.boolean().default(false),
  migrationJournalHash: z.string().regex(/^[a-f0-9]{64}$/).nullable(),
  migrations: z.array(backupMigrationSchema),
  tableCounts: z.record(z.string(), z.number().int().nonnegative()),
  database: z.object({
    engine: z.enum(["sqlite", "libsql"]),
    source: z.string(),
    backupFile: backupFileSchema.nullable(),
    integrityCheck: z.enum(["ok", "failed", "skipped"]),
    foreignKeysEnabled: z.boolean().nullable(),
  }),
  attachments: z.object({
    provider: z.string().nullable(),
    inventoryPerformed: z.boolean(),
    blobsIncludedInBackup: z.boolean().default(false),
    expected: z.number().int().nonnegative(),
    found: z.number().int().nonnegative(),
    copied: z.number().int().nonnegative(),
    notBackedUp: z.number().int().nonnegative().default(0),
    missing: z.number().int().nonnegative(),
    orphanBlobs: z.number().int().nonnegative(),
    items: z.array(attachmentInventoryItemSchema),
    orphanPaths: z.array(z.string()),
  }),
  storageOperations: z.object({
    pendingOrFailed: z.number().int().nonnegative(),
    items: z.array(storageOperationSummarySchema),
  }),
  files: z.array(backupFileSchema),
  consistency: backupConsistencySchema,
  status: backupStatusSchema,
  warnings: z.array(z.string()),
  errors: z.array(z.string()),
});
export type BackupManifest = z.infer<typeof backupManifestSchema>;

export function validateBackupManifest(input: unknown): BackupManifest {
  return backupManifestSchema.parse(input);
}

export function safeValidateBackupManifest(input: unknown) {
  return backupManifestSchema.safeParse(input);
}
