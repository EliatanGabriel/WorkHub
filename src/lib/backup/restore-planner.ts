import { existsSync, readFileSync } from "node:fs";
import path from "node:path";
import { sha256File } from "./checksum";
import { validateBackupManifest, type BackupManifest } from "./manifest";
import { sqliteIntegrityCheck } from "./sqlite";

export type RestoreRecoverability = "recoverable" | "partially_recoverable" | "not_recoverable";

export interface RestorePlan {
  manifestPath: string;
  manifest: BackupManifest | null;
  recoverability: RestoreRecoverability;
  checks: Array<{ name: string; ok: boolean; detail: string }>;
  actions: string[];
  missingFiles: string[];
  missingAttachments: string[];
  notBackedUpAttachments: string[];
  orphanAttachments: string[];
  pendingOperations: string[];
  schemaCompatibility: { ok: boolean; detail: string };
  warnings: string[];
  scope: "db_only" | "db_and_attachments" | "attachments_only";
}

export async function planRestoreFromManifest(opts: {
  manifestPath: string;
  backupDir?: string;
  expectedMigrationJournalHash?: string | null;
}): Promise<RestorePlan> {
  const manifestPath = path.resolve(opts.manifestPath);
  const backupDir = path.resolve(opts.backupDir ?? path.dirname(manifestPath));
  const checks: RestorePlan["checks"] = [];
  const actions: string[] = [];
  const missingFiles: string[] = [];
  const missingAttachments: string[] = [];
  const orphanAttachments: string[] = [];
  const pendingOperations: string[] = [];

  if (!existsSync(manifestPath)) {
    const scope = "db_only";
    const warnings: string[] = ["Provide a valid manifest.json path."];
    return {
      manifestPath, manifest: null, recoverability: "not_recoverable",
      checks: [{ name: "manifest_exists", ok: false, detail: "Manifest not found" }],
      actions: warnings,
      missingFiles: [manifestPath], missingAttachments: [], notBackedUpAttachments: [], orphanAttachments: [], pendingOperations: [],
      schemaCompatibility: { ok: false, detail: "Manifest missing" },
      warnings,
      scope,
    };
  }

  let manifest: BackupManifest;
  try {
    manifest = validateBackupManifest(JSON.parse(readFileSync(manifestPath, "utf8")));
    checks.push({ name: "manifest_valid", ok: true, detail: "Manifest schema valid" });
  } catch (err) {
    const scope = "db_only";
    const warnings: string[] = ["Fix or regenerate manifest."];
    return {
      manifestPath, manifest: null, recoverability: "not_recoverable",
      checks: [{ name: "manifest_valid", ok: false, detail: err instanceof Error ? err.message : String(err) }],
      actions: warnings,
      missingFiles: [], missingAttachments: [], notBackedUpAttachments: [], orphanAttachments: [], pendingOperations: [],
      schemaCompatibility: { ok: false, detail: "Invalid manifest" },
      warnings,
      scope,
    };
  }

  for (const f of manifest.files) {
    const abs = path.join(backupDir, f.path);
    if (!existsSync(abs)) {
      checks.push({ name: `file:${f.path}`, ok: false, detail: "Missing file" });
      missingFiles.push(f.path);
      continue;
    }
    const actual = await sha256File(abs);
    const ok = actual === f.sha256;
    checks.push({ name: `checksum:${f.path}`, ok, detail: ok ? "ok" : `expected ${f.sha256} got ${actual}` });
    if (!ok) missingFiles.push(f.path);
  }

  if (manifest.database.backupFile) {
    const dbAbs = path.join(backupDir, manifest.database.backupFile.path);
    if (existsSync(dbAbs)) {
      try {
        const integrity = await sqliteIntegrityCheck(dbAbs);
        checks.push({ name: "database_integrity", ok: integrity.ok, detail: integrity.details.join("; ") });
      } catch (err) {
        checks.push({ name: "database_integrity", ok: false, detail: err instanceof Error ? err.message : String(err) });
      }
    } else {
      checks.push({ name: "database_integrity", ok: false, detail: "Database backup file missing" });
    }
  } else {
    checks.push({ name: "database_backup", ok: false, detail: "Manifest has no database backup file" });
    actions.push("Manifest has no binary database snapshot. For Turso, rehydrate an isolated libSQL database from the logical export and migration journal; this planner cannot restore it directly.");
  }

  const schemaOk = opts.expectedMigrationJournalHash
    ? opts.expectedMigrationJournalHash === manifest.migrationJournalHash
    : true;
  const schemaCompatibility = {
    ok: schemaOk,
    detail: opts.expectedMigrationJournalHash
      ? (schemaOk ? "Migration journal hash matches" : `Expected ${opts.expectedMigrationJournalHash}, got ${manifest.migrationJournalHash}`)
      : "No expected migration journal hash provided; compatibility not fully verified",
  };
  checks.push({ name: "schema_compatibility", ok: schemaCompatibility.ok, detail: schemaCompatibility.detail });

  const notBackedUpAttachments: string[] = [];
  for (const item of manifest.attachments.items) {
    const includedInBackup = item.status === "copied" && !!item.backupObjectPath;
    if (item.status === "not_backed_up" || item.status === "present") {
      notBackedUpAttachments.push(item.storagePath);
      continue;
    }
    if (!item.existsInStorage || item.status === "missing_file" || item.status === "copy_failed" || !includedInBackup) {
      missingAttachments.push(item.storagePath);
    }
  }
  for (const orphan of manifest.attachments.orphanPaths) orphanAttachments.push(orphan);
  for (const op of manifest.storageOperations.items) pendingOperations.push(`${op.status}:${op.operationType}:${op.storagePath}`);

  if (manifest.database.backupFile) actions.push(`Restore database from ${manifest.database.backupFile.path} to an isolated target with --confirm RESTORE.`);
  actions.push("Validate restored DB integrity, foreign keys, and table counts against manifest.");
  if (missingAttachments.length > 0) actions.push("Restore missing attachment blobs by storagePath before declaring recovery complete.");
  if (orphanAttachments.length > 0) actions.push("Quarantine/review orphan blobs; do not auto-create metadata.");
  if (pendingOperations.length > 0) actions.push("Review pending/failed storage_operations before resuming writes.");
  if (manifest.status === "failed") actions.push("Do not use this backup for automatic restore; it is marked failed.");

  const criticalFailures = checks.some((c) => !c.ok && ["manifest_valid", "database_integrity", "database_backup"].includes(c.name))
    || manifest.status === "failed"
    || missingFiles.length > 0;
  const hasPartial = missingAttachments.length > 0 || notBackedUpAttachments.length > 0 || orphanAttachments.length > 0 || pendingOperations.length > 0 || manifest.status === "partial" || manifest.scope === "db_only";
  const recoverability: RestoreRecoverability = criticalFailures ? "not_recoverable" : hasPartial ? "partially_recoverable" : "recoverable";

  if (notBackedUpAttachments.length > 0) {
    checks.push({ name: "attachment_binaries_backed_up", ok: false, detail: `${notBackedUpAttachments.length} attachment(s) present/inventoried but not included in backup` });
    actions.push("Attachment binaries were not included in backup; do not treat backup as full system recovery.");
  } else if (manifest.attachments.expected > 0) {
    checks.push({ name: "attachment_binaries_backed_up", ok: manifest.scope !== "db_only", detail: manifest.scope === "db_only" ? "Scope db_only excludes attachment binaries" : "Attachment binaries included/verified" });
  }
  if (manifest.scope === "db_only") {
    actions.push("Scope is db_only: restore only database; attachment binaries must be recovered separately.");
  }

  const scope = manifest?.scope ?? "db_only";
  const warnings: string[] = [];
  if (manifest?.attachments?.missing > 0) {
    warnings.push(`${manifest.attachments.missing} attachment(s) missing from storage`);
  }
  if (manifest?.attachments?.notBackedUp > 0) {
    warnings.push(`${manifest.attachments.notBackedUp} attachment(s) present but not included in backup`);
  }
  if (manifest.status === "partial") {
    warnings.push("Backup is marked as partial; not all data may be recoverable");
  }
  if (manifest.scope === "db_only") {
    warnings.push("Scope is db_only: backup does not include attachment binaries");
  }

  return {
    manifestPath,
    manifest,
    recoverability,
    checks,
    actions,
    missingFiles,
    missingAttachments: [...missingAttachments, ...notBackedUpAttachments],
    notBackedUpAttachments,
    orphanAttachments,
    pendingOperations,
    schemaCompatibility,
    warnings,
    scope,
  };
}
