import { createClient } from "@libsql/client";
import type { StorageProvider } from "@/lib/storage/types";
import type { AttachmentInventoryItem, StorageOperationSummary } from "./manifest";
import { sha256Buffer } from "./checksum";

export interface AttachmentInventoryResult {
  expected: number;
  found: number;
  copied: number;
  notBackedUp: number;
  missing: number;
  orphanBlobs: number;
  items: AttachmentInventoryItem[];
  orphanPaths: string[];
  storageOperationsPendingOrFailed: number;
  storageOperations: StorageOperationSummary[];
}

type AttachmentRow = {
  id: string;
  entity_type: string;
  entity_id: string;
  file_name: string;
  original_name: string;
  mime_type: string;
  size: number | bigint;
  storage_path: string;
  created_at: number | bigint | null;
};

type StorageOpRow = {
  id: string;
  operation_type: string;
  status: string;
  attachment_id: string | null;
  storage_path: string;
  created_at: number | bigint | null;
  error_message: string | null;
};

function toIso(value: number | bigint | null): string | null {
  if (value == null) return null;
  const n = typeof value === "bigint" ? Number(value) : value;
  if (!Number.isFinite(n)) return null;
  return new Date(n).toISOString();
}

async function listProviderPaths(provider: StorageProvider): Promise<string[] | null> {
  const maybe = provider as StorageProvider & { list?: (prefix?: string) => Promise<string[]> };
  if (typeof maybe.list !== "function") return null;
  const paths = await maybe.list("");
  return Array.from(new Set(paths)).sort();
}

export async function inventoryAttachments(opts: {
  databaseUrl?: string;
  provider: StorageProvider | null;
  copyBlobs?: boolean;
  backupAttachmentsDir?: string;
  writeBlob?: (storagePath: string, buffer: Buffer) => Promise<string>;
}): Promise<AttachmentInventoryResult> {
  const databaseUrl = opts.databaseUrl ?? process.env.DATABASE_URL ?? "file:./data/workhub.db";
  const client = createClient({
    url: databaseUrl,
    ...(process.env.DATABASE_AUTH_TOKEN ? { authToken: process.env.DATABASE_AUTH_TOKEN } : {}),
  });
  try {
    const attRes = await client.execute(
      "SELECT id, entity_type, entity_id, file_name, original_name, mime_type, size, storage_path, created_at FROM attachments ORDER BY created_at ASC"
    );
    const attachments = attRes.rows.map((r) => {
      const row = r as unknown as Record<string, unknown>;
      return {
        id: String(row.id),
        entity_type: String(row.entity_type),
        entity_id: String(row.entity_id),
        file_name: String(row.file_name),
        original_name: String(row.original_name),
        mime_type: String(row.mime_type),
        size: Number(row.size),
        storage_path: String(row.storage_path),
        created_at: row.created_at == null ? null : Number(row.created_at),
      } as AttachmentRow;
    });

    const opRes = await client.execute(
      "SELECT id, operation_type, status, attachment_id, storage_path, created_at, error_message FROM storage_operations WHERE status IN ('PENDING_UPLOAD','PENDING_DELETE','FAILED') ORDER BY created_at ASC"
    );
    const storageOperations = opRes.rows.map((r) => {
      const row = r as unknown as Record<string, unknown>;
      return {
        id: String(row.id),
        operation_type: String(row.operation_type),
        status: String(row.status),
        attachment_id: row.attachment_id == null ? null : String(row.attachment_id),
        storage_path: String(row.storage_path),
        created_at: row.created_at == null ? null : Number(row.created_at),
        error_message: row.error_message == null ? null : String(row.error_message),
      } as StorageOpRow;
    });

    const items: AttachmentInventoryItem[] = [];
    let found = 0;
    let copied = 0;
    let notBackedUp = 0;
    let missing = 0;

    for (const att of attachments) {
      let existsInStorage = false;
      let checksumSha256: string | null = null;
      let backupObjectPath: string | null = null;
      let status: AttachmentInventoryItem["status"] = "not_copied";
      let error: string | null = null;

      if (!opts.provider) {
        // Provider unavailable: mark as "storage_unavailable" rather than "missing_file".
        // We cannot verify file existence without a provider, so we do NOT increment "missing".
        status = "storage_unavailable";
        error = "Storage provider unavailable";
        // Note: we do NOT increment "missing" here since we cannot verify file existence.
      } else {
        try {
          const buffer = await opts.provider.read(att.storage_path);
          existsInStorage = true;
          found++;
          checksumSha256 = sha256Buffer(buffer);
          if (opts.copyBlobs && opts.writeBlob) {
            try {
              backupObjectPath = await opts.writeBlob(att.storage_path, buffer);
              copied++;
              status = "copied";
            } catch (copyErr) {
              status = "copy_failed";
              error = copyErr instanceof Error ? copyErr.message : String(copyErr);
            }
          } else {
            status = "not_backed_up";
            notBackedUp++;
          }
        } catch (readErr) {
          // Provider read error: file may exist but could not be read.
          // Differentiate from "missing_file" which implies verified absence.
          // We mark as "missing_file" only when the error clearly indicates the file is gone,
          // otherwise we use a more neutral status. Here we'll treat as missing since read failed.
          existsInStorage = false;
          missing++;
          status = "missing_file";
          error = readErr instanceof Error ? readErr.message : String(readErr);
        }
      }

      items.push({
        attachmentId: att.id,
        entityType: att.entity_type,
        entityId: att.entity_id,
        storagePath: att.storage_path,
        fileName: att.file_name,
        originalName: att.original_name,
        mimeType: att.mime_type,
        size: Number(att.size),
        createdAt: toIso(att.created_at),
        existsInStorage,
        backupObjectPath,
        checksumSha256,
        status,
        error,
      });
    }

    const providerPaths = opts.provider ? await listProviderPaths(opts.provider) : null;
    const knownPaths = new Set(attachments.map((a) => a.storage_path));
    const orphanPaths = providerPaths ? providerPaths.filter((p) => !knownPaths.has(p)) : [];

    return {
      expected: attachments.length,
      found,
      copied,
      notBackedUp,
      missing,
      orphanBlobs: orphanPaths.length,
      items,
      orphanPaths,
      storageOperationsPendingOrFailed: storageOperations.length,
      storageOperations: storageOperations.map((op) => ({
        id: op.id,
        operationType: op.operation_type,
        status: op.status,
        attachmentId: op.attachment_id,
        storagePath: op.storage_path,
        createdAt: toIso(op.created_at),
        errorMessage: op.error_message,
      })),
    };
  } finally {
    client.close();
  }
}