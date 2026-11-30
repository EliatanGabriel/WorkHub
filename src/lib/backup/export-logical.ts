import { createClient } from "@libsql/client";
import { mkdirSync, writeFileSync, statSync } from "node:fs";
import path from "node:path";
import { getTableName } from "drizzle-orm";
import { SQLiteTable } from "drizzle-orm/sqlite-core";
import { is } from "drizzle-orm";
import * as schema from "@/lib/db/schema";
import { sha256Buffer } from "./checksum";
import { getAppVersion, getGitCommit, utcNowIso } from "./utils";

export const LOGICAL_EXPORT_VERSION = "1" as const;

export interface LogicalExportTable {
  table: string;
  rowCount: number;
  rows: Record<string, unknown>[];
}

export interface LogicalExportManifest {
  formatVersion: typeof LOGICAL_EXPORT_VERSION;
  exportedAtUtc: string;
  appVersion: string | null;
  gitCommit: string | null;
  databaseUrl: string;
  migrationJournal: unknown;
  migrationJournalHash: string | null;
  tableOrder: string[];
  tableCounts: Record<string, number>;
  tables: LogicalExportTable[];
}

export interface LogicalExportResult {
  filePath: string;
  sha256: string;
  manifest: LogicalExportManifest;
  fileSizeBytes: number;
}

function getAllSchemaTables(): SQLiteTable[] {
  const tables: SQLiteTable[] = [];
  for (const value of Object.values(schema)) {
    if (is(value, SQLiteTable)) tables.push(value);
  }
  // dedupe by table name
  const seen = new Set<string>();
  return tables.filter((t) => {
    const name = getTableName(t);
    if (seen.has(name)) return false;
    seen.add(name);
    return true;
  });
}

export function getLogicalExportTableOrder(): string[] {
  // Deterministic, dependency-aware-ish order for readability; export itself does not enforce FK disable.
  const preferred = [
    "users", "accounts", "sessions", "verifications",
    "settings", "activity_logs",
    "projects", "project_versions",
    "demands", "demand_checklists", "demand_history",
    "attachments", "storage_operations",
    "qa_plans", "qa_suites", "qa_cases", "qa_executions",
    "categories", "tasks", "task_checklists", "calendar_events", "knowledge_notes",
  ];
  const actual = getAllSchemaTables().map(getTableName);
  const ordered = preferred.filter((t) => actual.includes(t));
  for (const t of actual.sort()) if (!ordered.includes(t)) ordered.push(t);
  return ordered;
}

function normalizeValue(value: unknown): unknown {
  if (value instanceof Date) return value.toISOString();
  if (typeof value === "bigint") return value.toString();
  if (value instanceof Uint8Array) return Buffer.from(value).toString("base64");
  if (Array.isArray(value)) return value.map(normalizeValue);
  if (value && typeof value === "object") {
    const out: Record<string, unknown> = {};
    for (const [k, v] of Object.entries(value as Record<string, unknown>)) out[k] = normalizeValue(v);
    return out;
  }
  return value;
}

export async function exportLogicalDatabase(opts: {
  databaseUrl?: string;
  outputDir: string;
  fileName?: string;
  migrationJournal?: unknown;
  migrationJournalHash?: string | null;
}): Promise<LogicalExportResult> {
  const databaseUrl = opts.databaseUrl ?? process.env.DATABASE_URL ?? "file:./data/workhub.db";
  const client = createClient({
    url: databaseUrl,
    ...(process.env.DATABASE_AUTH_TOKEN ? { authToken: process.env.DATABASE_AUTH_TOKEN } : {}),
  });
  try {
    const tableOrder = getLogicalExportTableOrder();
    const tables: LogicalExportTable[] = [];
    const tableCounts: Record<string, number> = {};
    for (const table of tableOrder) {
      // table names come from trusted schema list
      const res = await client.execute(`SELECT * FROM "${table.replace(/"/g, '""')}"`);
      const rows = res.rows.map((row) => {
        const obj: Record<string, unknown> = {};
        for (const col of res.columns) obj[col] = normalizeValue(row[col]);
        return obj;
      });
      tables.push({ table, rowCount: rows.length, rows });
      tableCounts[table] = rows.length;
    }

    const manifest: LogicalExportManifest = {
      formatVersion: LOGICAL_EXPORT_VERSION,
      exportedAtUtc: utcNowIso(),
      appVersion: getAppVersion(),
      gitCommit: getGitCommit(),
      databaseUrl: databaseUrl.startsWith("file:") ? databaseUrl : "[REDACTED_REMOTE_URL]",
      migrationJournal: opts.migrationJournal ?? null,
      migrationJournalHash: opts.migrationJournalHash ?? null,
      tableOrder,
      tableCounts,
      tables,
    };

    mkdirSync(path.resolve(opts.outputDir), { recursive: true });
    const filePath = path.join(path.resolve(opts.outputDir), opts.fileName ?? "logical-export.json");
    const json = JSON.stringify(manifest, null, 2);
    writeFileSync(filePath, json, "utf8");
    const fileStat = statSync(filePath);
    const sha256 = sha256Buffer(json);
    const result: LogicalExportResult = {
      filePath,
      sha256,
      manifest,
      fileSizeBytes: fileStat.size,
    };
    return result;
  } finally {
    client.close();
  }
}
