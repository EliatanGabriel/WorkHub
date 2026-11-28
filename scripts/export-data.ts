#!/usr/bin/env tsx
import path from "node:path";
import { existsSync, readFileSync } from "node:fs";
import { exportLogicalDatabase } from "../src/lib/backup/export-logical";
import { sha256Buffer } from "../src/lib/backup/checksum";

async function main() {
  const dbUrl = process.env.DATABASE_URL ?? "file:./data/workhub.db";
  const outDir = path.resolve(process.argv[2] ?? "./backups");
  const journalPath = path.resolve("./drizzle/meta/_journal.json");
  const journal = existsSync(journalPath) ? JSON.parse(readFileSync(journalPath, "utf8")) : null;
  const journalHash = journal ? sha256Buffer(readFileSync(journalPath, "utf8")) : null;
  const res = await exportLogicalDatabase({
    databaseUrl: dbUrl,
    outputDir: outDir,
    fileName: `workhub-export-${new Date().toISOString().replace(/[:.]/g, "-")}.json`,
    migrationJournal: journal,
    migrationJournalHash: journalHash,
  });
  console.log(JSON.stringify({ filePath: res.filePath, sha256: res.sha256, tableCounts: res.manifest.tableCounts }));
}

main().catch((e) => { console.error(e instanceof Error ? e.message : String(e)); process.exit(1); });
