#!/usr/bin/env tsx
import path from "node:path";
import { mkdirSync, writeFileSync } from "node:fs";
import { backupSqliteDatabase } from "../src/lib/backup/sqlite";
import { sha256Buffer } from "../src/lib/backup/checksum";
import { getAppVersion, getGitCommit, safeBackupId, utcNowIso } from "../src/lib/backup/utils";

async function main() {
  const databaseUrl = process.env.DATABASE_URL ?? "file:./data/workhub.db";
  const outRoot = path.resolve(process.argv[2] ?? "./backups");
  const backupId = safeBackupId();
  const dir = path.join(outRoot, backupId);
  mkdirSync(dir, { recursive: true });
  const result = await backupSqliteDatabase({
    sourceDatabaseUrl: databaseUrl,
    outputDir: dir,
    fileName: "database.db",
  });
  const manifest = {
    manifestVersion: "1",
    backupId,
    createdAtUtc: utcNowIso(),
    appVersion: getAppVersion(),
    gitCommit: getGitCommit(),
    origin: "local",
    backupType: "db",
    scope: "db_only",
    database: {
      engine: "sqlite",
      source: databaseUrl.startsWith("file:") ? databaseUrl : "[REDACTED_REMOTE_URL]",
      backupFile: { path: "database.db", sha256: result.sha256, sizeBytes: result.sizeBytes, kind: "database" },
      integrityCheck: result.integrityCheck.ok ? "ok" : "failed",
      foreignKeysEnabled: result.foreignKeysEnabled,
    },
    status: result.integrityCheck.ok ? "completed" : "failed",
    consistency: result.integrityCheck.ok ? "consistent_best_effort" : "failed",
  };
  const json = JSON.stringify(manifest, null, 2);
  writeFileSync(path.join(dir, "manifest.json"), json, "utf8");
  console.log(JSON.stringify({ backupDir: dir, db: result.backupDbPath, sha256: result.sha256, manifestSha256: sha256Buffer(json) }));
}

main().catch((e) => { console.error(e instanceof Error ? e.message : String(e)); process.exit(1); });
