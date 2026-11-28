import { createClient } from "@libsql/client";
import { copyFileSync, existsSync, mkdirSync, rmSync, statSync } from "node:fs";
import path from "node:path";
import { sha256File } from "./checksum";
import { assertNotPersonalDb, resolveDatabasePath } from "./utils";

export type SqliteIntegrityResult = { ok: boolean; details: string[] };

export async function sqliteIntegrityCheck(dbPath: string): Promise<SqliteIntegrityResult> {
  const client = createClient({ url: `file:${dbPath}` });
  try {
    const res = await client.execute("PRAGMA integrity_check");
    const details = res.rows.map((r) => String(r[0] ?? ""));
    const ok = details.length === 1 && details[0].toLowerCase() === "ok";
    return { ok, details };
  } finally {
    client.close();
  }
}

export async function sqliteForeignKeysEnabled(dbPath: string): Promise<boolean | null> {
  const client = createClient({ url: `file:${dbPath}` });
  try {
    const res = await client.execute("PRAGMA foreign_keys");
    const val = res.rows[0]?.[0];
    return Number(val) === 1;
  } catch {
    return null;
  } finally {
    client.close();
  }
}

function quoteSqlitePath(p: string): string {
  // VACUUM INTO accepts a string literal; escape single quotes.
  return `'${p.replace(/'/g, "''")}'`;
}

export interface SqliteBackupOptions {
  sourceDatabaseUrl?: string;
  sourceDbPath?: string;
  outputDir: string;
  fileName?: string;
  cwd?: string;
  allowPersonalDbSource?: boolean;
}

export interface SqliteBackupResult {
  sourceDbPath: string;
  backupDbPath: string;
  sizeBytes: number;
  sha256: string;
  integrityCheck: SqliteIntegrityResult;
  foreignKeysEnabled: boolean | null;
}

export async function backupSqliteDatabase(opts: SqliteBackupOptions): Promise<SqliteBackupResult> {
  const cwd = opts.cwd ?? process.cwd();
  const sourceDbPath = path.resolve(opts.sourceDbPath ?? resolveDatabasePath(opts.sourceDatabaseUrl ?? process.env.DATABASE_URL) ?? "");
  if (!sourceDbPath || !sourceDbPath.startsWith("/")) throw new Error("Invalid source database path");
  if (!sourceDbPath.endsWith(".db") && !existsSync(sourceDbPath)) throw new Error(`Source database not found: ${sourceDbPath}`);
  if (!existsSync(sourceDbPath)) throw new Error(`Source database not found: ${sourceDbPath}`);
  if (!opts.allowPersonalDbSource) {
    // Reading/copying personal DB as source is also blocked by phase rules.
    assertNotPersonalDb(sourceDbPath, cwd, "backup source");
  }

  const outDir = path.resolve(opts.outputDir);
  mkdirSync(outDir, { recursive: true });
  const fileName = opts.fileName ?? `database.db`;
  const backupDbPath = path.join(outDir, fileName);
  if (existsSync(backupDbPath)) throw new Error(`Backup target already exists: ${backupDbPath}`);

  const sourceIntegrity = await sqliteIntegrityCheck(sourceDbPath);
  if (!sourceIntegrity.ok) {
    throw new Error(`Source database integrity check failed: ${sourceIntegrity.details.join("; ")}`);
  }

  const client = createClient({ url: `file:${sourceDbPath}` });
  try {
    await client.execute("PRAGMA busy_timeout = 5000");
    // VACUUM INTO creates a consistent compact copy; safer than raw file copy with WAL.
    await client.execute(`VACUUM INTO ${quoteSqlitePath(backupDbPath)}`);
  } finally {
    client.close();
  }

  if (!existsSync(backupDbPath)) throw new Error(`Backup file was not created: ${backupDbPath}`);
  const backupIntegrity = await sqliteIntegrityCheck(backupDbPath);
  if (!backupIntegrity.ok) {
    try { rmSync(backupDbPath, { force: true }); } catch {}
    throw new Error(`Backup integrity check failed: ${backupIntegrity.details.join("; ")}`);
  }

  const sizeBytes = statSync(backupDbPath).size;
  const sha256 = await sha256File(backupDbPath);
  const foreignKeysEnabled = await sqliteForeignKeysEnabled(backupDbPath);
  return { sourceDbPath, backupDbPath, sizeBytes, sha256, integrityCheck: backupIntegrity, foreignKeysEnabled };
}

export interface SqliteRestorePlan {
  sourceBackupPath: string;
  targetDbPath: string;
  targetExists: boolean;
  preRestoreBackupPath: string | null;
  walPath: string;
  shmPath: string;
  willRemoveWalShm: boolean;
  dryRun: boolean;
  confirmed: boolean;
  blockedReason: string | null;
}

export interface SqliteRestoreOptions {
  backupPath: string;
  targetDatabaseUrl?: string;
  targetDbPath?: string;
  dryRun?: boolean;
  confirm?: string;
  cwd?: string;
  preRestoreBackupDir?: string;
  expectedSha256?: string;
  allowPersonalDbTarget?: false; // explicit future extension point; always blocked now
}

export async function planSqliteRestore(opts: SqliteRestoreOptions): Promise<SqliteRestorePlan> {
  const cwd = opts.cwd ?? process.cwd();
  const sourceBackupPath = path.resolve(opts.backupPath);
  const targetDbPath = path.resolve(opts.targetDbPath ?? resolveDatabasePath(opts.targetDatabaseUrl ?? process.env.DATABASE_URL) ?? "");
  if (!targetDbPath) throw new Error("Invalid target database path");
  if (!existsSync(sourceBackupPath)) throw new Error(`Backup file not found: ${sourceBackupPath}`);

  const dryRun = opts.dryRun !== false;
  const confirmed = opts.confirm === "RESTORE";
  let blockedReason: string | null = null;
  if (isPersonalDbTarget(targetDbPath, cwd)) {
    blockedReason = `Target is personal database (${path.resolve(cwd, "data", "workhub.db")}); restore blocked in this phase.`;
  }
  if (!dryRun && !confirmed) {
    blockedReason = blockedReason ?? "Restore execution requires --confirm RESTORE.";
  }
  if (!dryRun && opts.allowPersonalDbTarget === false && isPersonalDbTarget(targetDbPath, cwd)) {
    blockedReason = `Target is personal database (${path.resolve(cwd, "data", "workhub.db")}); restore blocked in this phase.`;
  }

  const targetExists = existsSync(targetDbPath);
  const preRestoreBackupPath = targetExists
    ? path.join(path.resolve(opts.preRestoreBackupDir ?? path.dirname(targetDbPath)), `pre-restore-${Date.now()}-${path.basename(targetDbPath)}`)
    : null;
  return {
    sourceBackupPath,
    targetDbPath,
    targetExists,
    preRestoreBackupPath,
    walPath: `${targetDbPath}-wal`,
    shmPath: `${targetDbPath}-shm`,
    willRemoveWalShm: targetExists,
    dryRun,
    confirmed,
    blockedReason,
  };
}

function isPersonalDbTarget(dbPath: string, cwd: string): boolean {
  return path.resolve(dbPath) === path.resolve(cwd, "data", "workhub.db");
}

export interface SqliteRestoreResult {
  plan: SqliteRestorePlan;
  executed: boolean;
  preRestoreBackupPath: string | null;
  integrityCheck: SqliteIntegrityResult | null;
  sha256: string | null;
}

export async function restoreSqliteDatabase(opts: SqliteRestoreOptions): Promise<SqliteRestoreResult> {
  const plan = await planSqliteRestore(opts);
  if (plan.dryRun) {
    return { plan, executed: false, preRestoreBackupPath: null, integrityCheck: null, sha256: null };
  }
  if (plan.blockedReason) throw new Error(plan.blockedReason);

  const sourceIntegrity = await sqliteIntegrityCheck(plan.sourceBackupPath);
  if (!sourceIntegrity.ok) throw new Error(`Backup integrity check failed: ${sourceIntegrity.details.join("; ")}`);

  if (opts.expectedSha256) {
    const actual = await sha256File(plan.sourceBackupPath);
    if (actual !== opts.expectedSha256) {
      throw new Error(`Backup checksum mismatch: expected ${opts.expectedSha256}, got ${actual}`);
    }
  }

  mkdirSync(path.dirname(plan.targetDbPath), { recursive: true });
  let preRestoreBackupPath: string | null = null;
  if (plan.targetExists && plan.preRestoreBackupPath) {
    mkdirSync(path.dirname(plan.preRestoreBackupPath), { recursive: true });
    // Use VACUUM INTO for pre-restore backup when possible for consistency.
    try {
      const pre = await backupSqliteDatabase({
        sourceDbPath: plan.targetDbPath,
        outputDir: path.dirname(plan.preRestoreBackupPath),
        fileName: path.basename(plan.preRestoreBackupPath),
        cwd: opts.cwd,
        allowPersonalDbSource: false,
      });
      preRestoreBackupPath = pre.backupDbPath;
    } catch {
      // If target is not a valid sqlite db, fallback to file copy for forensic preservation.
      copyFileSync(plan.targetDbPath, plan.preRestoreBackupPath);
      preRestoreBackupPath = plan.preRestoreBackupPath;
    }
  }

  // Replace target. Remove WAL/SHM to avoid stale state.
  for (const p of [plan.targetDbPath, plan.walPath, plan.shmPath]) {
    if (existsSync(p)) rmSync(p, { force: true });
  }
  copyFileSync(plan.sourceBackupPath, plan.targetDbPath);

  const integrityCheck = await sqliteIntegrityCheck(plan.targetDbPath);
  if (!integrityCheck.ok) {
    throw new Error(`Restored database integrity check failed: ${integrityCheck.details.join("; ")}`);
  }
  const sha256 = await sha256File(plan.targetDbPath);
  return { plan, executed: true, preRestoreBackupPath, integrityCheck, sha256 };
}
