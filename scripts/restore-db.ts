#!/usr/bin/env tsx
import path from "node:path";
import { existsSync, readFileSync } from "node:fs";
import { restoreSqliteDatabase } from "../src/lib/backup/sqlite";
import { safeValidateBackupManifest } from "../src/lib/backup/manifest";

function argValue(name: string): string | undefined {
  const prefix = `--${name}=`;
  const hit = process.argv.find((a) => a.startsWith(prefix));
  return hit ? hit.slice(prefix.length) : undefined;
}
function hasFlag(name: string): boolean { return process.argv.includes(`--${name}`); }

async function main() {
  const backupArg = process.argv[2] && !process.argv[2].startsWith("--") ? process.argv[2] : argValue("backup");
  if (!backupArg) {
    console.error("Usage: tsx scripts/restore-db.ts <backup-db-or-manifest> [--target=file:./data/test.db|--target-db=./data/test.db] [--dry-run] [--confirm=RESTORE]");
    process.exit(1);
  }
  const input = path.resolve(backupArg);
  if (!existsSync(input)) throw new Error(`Backup not found: ${input}`);

  let backupPath = input;
  let expectedSha256: string | undefined;
  if (input.endsWith("manifest.json")) {
    const manifest = safeValidateBackupManifest(JSON.parse(readFileSync(input, "utf8")));
    if (!manifest.success) throw new Error(`Invalid manifest: ${manifest.error.message}`);
    const dbFile = manifest.data.database.backupFile;
    if (!dbFile) throw new Error("Manifest has no database backup file; use the logical export/Turso rehydration procedure instead");
    backupPath = path.resolve(path.dirname(input), dbFile.path);
    expectedSha256 = dbFile.sha256;
  }

  const targetDb = argValue("target-db");
  const targetUrl = argValue("target") ?? process.env.DATABASE_URL ?? "file:./data/workhub.db";
  const dryRun = hasFlag("dry-run") || !hasFlag("execute");
  const confirm = argValue("confirm");

  const result = await restoreSqliteDatabase({
    backupPath,
    targetDatabaseUrl: targetDb ? undefined : targetUrl,
    targetDbPath: targetDb,
    dryRun,
    confirm,
    expectedSha256,
  });
  console.log(JSON.stringify({
    executed: result.executed,
    dryRun: result.plan.dryRun,
    sourceBackupPath: result.plan.sourceBackupPath,
    targetDbPath: result.plan.targetDbPath,
    blockedReason: result.plan.blockedReason,
    preRestoreBackupPath: result.preRestoreBackupPath,
    integrityCheck: result.integrityCheck,
    sha256: result.sha256,
  }, null, 2));
  if (!result.executed && result.plan.blockedReason && !result.plan.dryRun) process.exit(1);
}

main().catch((e) => { console.error(e instanceof Error ? e.message : String(e)); process.exit(1); });
