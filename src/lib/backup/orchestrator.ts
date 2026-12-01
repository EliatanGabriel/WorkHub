import { existsSync, mkdirSync, readFileSync, writeFileSync, renameSync, rmSync } from "node:fs";
import path from "node:path";
import type { StorageProvider } from "@/lib/storage/types";
import { sha256Buffer } from "./checksum";
import { exportLogicalDatabase, type LogicalExportResult } from "./export-logical";
import { inventoryAttachments } from "./inventory";
import { backupSqliteDatabase } from "./sqlite";
import { validateBackupManifest, type BackupManifest, type BackupFileEntry } from "./manifest";
import { getAppVersion, getGitCommit, safeBackupId, utcNowIso } from "./utils";

export interface OrchestrateBackupOptions {
  databaseUrl?: string;
  origin: "local" | "turso";
  outputRootDir: string;
  provider?: StorageProvider | null;
  includeLogicalExport?: boolean;
  copyAttachmentBlobs?: boolean;
  cwd?: string;
  allowPersonalDbSource?: boolean;
  backupId?: string;
}

function readMigrationJournal(cwd: string): { migrations: BackupManifest["migrations"]; hash: string | null; raw: unknown } {
  const journalPath = path.join(cwd, "drizzle", "meta", "_journal.json");
  if (!existsSync(journalPath)) return { migrations: [], hash: null, raw: null };
  const rawText = readFileSync(journalPath, "utf8");
  const raw = JSON.parse(rawText) as { entries?: BackupManifest["migrations"] };
  return {
    migrations: Array.isArray(raw.entries) ? raw.entries : [],
    hash: sha256Buffer(rawText),
    raw,
  };
}

/**
 * Calcula o hash SHA-256 do arquivo de manifesto gravado.
 * Esta função deve ser chamada APÓS todo o conteúdo do manifesto ter sido finalizado,
 * para garantir que o hash corresponde exatamente aos bytes no disco.
 */
export async function orchestrateBackup(opts: OrchestrateBackupOptions): Promise<{ manifestPath: string; manifest: BackupManifest }> {
  const cwd = opts.cwd ?? process.cwd();
  const backupId = opts.backupId ?? safeBackupId();
  const backupDir = path.join(path.resolve(opts.outputRootDir), backupId);
  if (existsSync(backupDir)) throw new Error(`Backup directory already exists: ${backupDir}`);
  mkdirSync(backupDir, { recursive: true });

  const warnings: string[] = [];
  const errors: string[] = [];
  const files: BackupFileEntry[] = [];
  let status: BackupManifest["status"] = "completed";
  let consistency: BackupManifest["consistency"] = "consistent_best_effort";

  const journal = readMigrationJournal(cwd);
  const manifest: BackupManifest = {
    manifestVersion: "1",
    backupId,
    createdAtUtc: utcNowIso(),
    appVersion: getAppVersion(cwd),
    gitCommit: getGitCommit(cwd),
    origin: opts.origin,
    backupType: opts.origin === "turso" ? "db" : "full",
    scope: opts.copyAttachmentBlobs ? "db_and_attachments" : "db_only",
    includesAttachmentBlobs: opts.copyAttachmentBlobs ?? false,
    migrationJournalHash: journal.hash,
    migrations: journal.migrations,
    tableCounts: {},
    database: {
      engine: opts.origin === "turso" ? "libsql" : "sqlite",
      source: opts.databaseUrl?.startsWith("file:") ? opts.databaseUrl : opts.origin === "turso" ? "[REDACTED_REMOTE_URL]" : (opts.databaseUrl ?? "file:./data/workhub.db"),
      backupFile: null,
      integrityCheck: "skipped",
      foreignKeysEnabled: null,
    },
    attachments: {
      provider: opts.provider?.constructor?.name ?? null,
      inventoryPerformed: false,
      blobsIncludedInBackup: opts.copyAttachmentBlobs ?? false,
      expected: 0,
      found: 0,
      copied: 0,
      notBackedUp: 0,
      missing: 0,
      orphanBlobs: 0,
      items: [],
      orphanPaths: [],
    },
    storageOperations: { pendingOrFailed: 0, items: [] },
    files,
    consistency,
    status,
    warnings,
    errors,
  };

  if (opts.origin === "local") {
    try {
      const dbResult = await backupSqliteDatabase({
        sourceDatabaseUrl: opts.databaseUrl,
        outputDir: path.join(backupDir, "db"),
        fileName: "database.db",
        cwd,
        allowPersonalDbSource: opts.allowPersonalDbSource ?? false,
      });
      manifest.database.backupFile = {
        path: path.relative(backupDir, dbResult.backupDbPath).replace(/\\/g, "/"),
        sha256: dbResult.sha256,
        sizeBytes: dbResult.sizeBytes,
        kind: "database",
      };
      manifest.database.integrityCheck = dbResult.integrityCheck.ok ? "ok" : "failed";
      manifest.database.foreignKeysEnabled = dbResult.foreignKeysEnabled;
      files.push(manifest.database.backupFile);
    } catch (err) {
      errors.push(err instanceof Error ? err.message : String(err));
      manifest.database.integrityCheck = "failed";
      status = "failed";
      consistency = "failed";
    }
  } else {
    warnings.push("Turso origin does not provide a binary SQLite snapshot; this manifest contains a logical export only and cannot be used for binary restore.");
    status = "partial";
    consistency = "incomplete";
  }

  if (status !== "failed" && opts.includeLogicalExport !== false) {
    try {
      const exp: LogicalExportResult = await exportLogicalDatabase({
        databaseUrl: opts.databaseUrl,
        outputDir: path.join(backupDir, "export"),
        fileName: "logical-export.json",
        migrationJournal: journal.raw,
        migrationJournalHash: journal.hash,
      });
      manifest.tableCounts = exp.manifest.tableCounts;
      files.push({
        path: path.relative(backupDir, exp.filePath).replace(/\\/g, "/"),
        sha256: exp.sha256,
        sizeBytes: exp.fileSizeBytes, // Use size from export function
        kind: "export",
      });
    } catch (err) {
      warnings.push(`Logical export failed: ${err instanceof Error ? err.message : String(err)}`);
      status = status === "completed" ? "partial" : status;
      consistency = "incomplete";
    }
  }

  try {
    const inv = await inventoryAttachments({
      databaseUrl: opts.databaseUrl,
      provider: opts.provider ?? null,
      copyBlobs: opts.copyAttachmentBlobs ?? false,
      writeBlob: async (storagePath, buffer) => {
        // Validate path: reject absolute paths, prevent directory traversal
        // Only allow relative paths that stay within the attachments directory
        if (storagePath.startsWith("/")) {
          throw new Error(`Invalid storage path: absolute paths are not allowed`);
        }
        // Reject paths containing traversal sequences
        if (storagePath.includes("..")) {
          throw new Error(`Invalid storage path: directory traversal detected (${storagePath})`);
        }
        // Further sanitize: remove any remaining problematic characters
        const safe = storagePath.replace(/[^a-zA-Z0-9._-]/g, "_");
        const dest = path.join(backupDir, "attachments", safe);
        // Verify that the resolved path is within the backup directory
        const resolvedDest = path.resolve(dest);
        const resolvedBackupDir = path.resolve(backupDir);
        if (!resolvedDest.startsWith(resolvedBackupDir + path.sep) && resolvedDest !== resolvedBackupDir) {
          throw new Error(`Path escape detected: ${storagePath} resolves outside backup directory`);
        }
        mkdirSync(path.dirname(dest), { recursive: true });
        // Gravação atômica: escrever em arquivo temporário primeiro, depois renomear
        const tempDest = dest + ".tmp";
        try {
          writeFileSync(tempDest, buffer);
          renameSync(tempDest, dest);
          files.push({
            path: path.relative(backupDir, dest).replace(/\\/g, "/"),
            sha256: sha256Buffer(buffer),
            sizeBytes: buffer.byteLength,
            kind: "attachment",
          });
          return path.relative(backupDir, dest).replace(/\\/g, "/");
        } catch (err) {
          // Limpar arquivo temporário em caso de falha
          try { rmSync(tempDest, { force: true }); } catch {}
          throw err;
        }
      },
    });
    manifest.attachments = {
      provider: opts.provider?.constructor?.name ?? null,
      inventoryPerformed: true,
      blobsIncludedInBackup: opts.copyAttachmentBlobs ?? false,
      expected: inv.expected,
      found: inv.found,
      copied: inv.copied,
      notBackedUp: inv.notBackedUp,
      missing: inv.missing,
      orphanBlobs: inv.orphanBlobs,
      items: inv.items,
      orphanPaths: inv.orphanPaths,
    };
    manifest.storageOperations = { pendingOrFailed: inv.storageOperationsPendingOrFailed, items: inv.storageOperations };
    if (inv.notBackedUp > 0) {
      warnings.push("Attachments were inventoried but binary blobs were not included in backup; backup is not integrally recoverable for attachments.");
      if (status === "completed") status = "partial";
      consistency = "incomplete";
    }
    if (inv.missing > 0 || inv.orphanBlobs > 0 || inv.storageOperationsPendingOrFailed > 0) {
      warnings.push("Attachment/storage inconsistencies detected; backup is not strictly consistent.");
      if (status === "completed") status = "partial";
      if (consistency !== "failed") consistency = "incomplete";
    }
    if (inv.items.some((i) => i.status === "copy_failed")) {
      warnings.push("One or more attachment blobs failed to copy.");
      status = status === "completed" ? "partial" : status;
      consistency = "incomplete";
    }
  } catch (err) {
    warnings.push(`Attachment inventory failed: ${err instanceof Error ? err.message : String(err)}`);
    manifest.attachments.inventoryPerformed = false;
    status = status === "completed" ? "partial" : status;
    consistency = "incomplete";
  }

  manifest.status = status;
  manifest.consistency = consistency;
  manifest.warnings = warnings;
  manifest.errors = errors;

// === LÓGICA DE HASH DO MANIFESTO ===
  // O hash deve corresponder exatamente aos bytes do arquivo final gravado.
  // A estratégia: calcular o hash ANTES de adicionar a self-entry no array files,
  // depois gravar o arquivo, e armazenar o hash em um arquivo separado
  // manifest.sha256 ao lado do manifest.json. Isso evita autorreferência.

  const manifestPath = path.join(backupDir, "manifest.json");
  const sha256Path = path.join(backupDir, "manifest.sha256");

// Build the final manifest JSON content FIRST, before validation or file writing.
  // This ensures the hash is calculated from the exact content that will be written.
  // Adiciona a self-entry do manifesto ao array files ANTES de calcular o hash,
  // para que o hash corresponda exatamente ao conteúdo gravado em disco.
  const manifestJson = JSON.stringify(manifest, null, 2);

// Validate the serialized content.
  const validated = validateBackupManifest(JSON.parse(manifestJson));

// Adiciona a self-entry do manifesto ao array de files antes do hash final.
  const manifestEntryPlaceholder: BackupFileEntry = {
    path: "manifest.json",
    sha256: "",
    sizeBytes: 0,
    kind: "manifest",
  };
  if (!validated.files.some((f) => f.path === "manifest.json")) {
    validated.files.push(manifestEntryPlaceholder);
  }

// Stringify the validated content (this is what will be written to disk).
  const contentToWrite = JSON.stringify(validated, null, 2);

// Calculate the hash from the FINAL content that will be written to disk.
  const manifestHash = sha256Buffer(contentToWrite);

// Atualiza a self-entry com o hash e tamanho reais
  const manifestEntry: BackupFileEntry = {
    path: "manifest.json",
    sha256: manifestHash,
    sizeBytes: Buffer.byteLength(contentToWrite),
    kind: "manifest",
  };
  const manifestIdx = validated.files.findIndex((f) => f.path === "manifest.json");
  if (manifestIdx >= 0) {
    validated.files[manifestIdx] = manifestEntry;
  }

// Conteúdo final com a self-entry completa
  const finalContent = JSON.stringify(validated, null, 2);
  const finalHash = sha256Buffer(finalContent);

// Write the manifest file atomically (temp + rename).
  const manifestTempPath = manifestPath + ".tmp";
  try {
    writeFileSync(manifestTempPath, finalContent, "utf8");
    renameSync(manifestTempPath, manifestPath);
  } catch (err) {
    try { rmSync(manifestTempPath, { force: true }); } catch {}
    throw err;
  }

// Write the separate checksum file atomically (temp + rename).
  const sha256TempPath = sha256Path + ".tmp";
  try {
    writeFileSync(sha256TempPath, finalHash, "utf8");
    renameSync(sha256TempPath, sha256Path);
  } catch (err) {
    try { rmSync(sha256TempPath, { force: true }); } catch {}
    throw err;
  }

  if (manifest.database.integrityCheck === "failed" || errors.length > 0) {
    manifest.status = "failed";
    manifest.consistency = "failed";
  }
  const hasAttachmentCompletenessIssue = manifest.attachments.missing > 0
    || manifest.attachments.notBackedUp > 0
    || manifest.attachments.items.some((i) => i.status === "copy_failed" || i.status === "not_backed_up");
  if (manifest.status === "completed" && hasAttachmentCompletenessIssue) {
    manifest.status = "partial";
    manifest.consistency = "incomplete";
  }
  if (manifest.scope === "db_only" && status !== "failed") {
    manifest.warnings.push("Scope is db_only: backup does not include attachment binaries and does not represent full system recovery.");
  }

  return { manifestPath, manifest: validateBackupManifest(JSON.parse(readFileSync(manifestPath, "utf8"))) };
}