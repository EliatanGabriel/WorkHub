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
  note?: string; // Problema ou observação sobre esta tabela durante exportação (opcional)
}

export interface LogicalExportConsistency {
  level: "consistent_strict" | "consistent_best_effort" | "incomplete" | "failed";
  notes: string[]; // Problemas detectados por tabela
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
  consistency: LogicalExportConsistency;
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
    "categories", "tasks", "task_checklists",
    "calendar_calendars", "calendar_events", "calendar_event_exceptions", "calendar_reminder_sends", "knowledge_notes",
    "space_settings",
    "personal_categories", "personal_tasks", "personal_subtasks", "personal_habits", "personal_habit_entries",
    "personal_routines", "personal_routine_items", "personal_routine_checks", "personal_notes",
    "growth_goals", "growth_steps", "growth_goal_history", "growth_subjects", "growth_study_sessions", "growth_study_plans",
    "growth_projects", "growth_project_steps", "growth_project_tasks", "growth_topics", "growth_reviews", "growth_readings", "growth_skills", "growth_skill_history", "growth_journal",
    "finance_categories", "finance_subcategories", "finance_accounts", "finance_transactions", "finance_cards", "finance_card_purchases", "finance_card_installments",
    "finance_payables", "finance_receivables", "finance_budgets", "finance_planning", "work_notes", "activity_reports",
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
  batchSize?: number; // Number of rows per table to process at once (for large tables)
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
    const notes: string[] = [];

    for (const table of tableOrder) {
      try {
        const rows: Record<string, unknown>[] = [];
        let remainingCount: number | null = null;
        let offset = 0;

        // Process table in batches if batchSize is specified
        if (opts.batchSize && opts.batchSize > 0) {
          // First, get the total count
          const countRes = await client.execute(
            `SELECT COUNT(*) FROM "${table.replace(/"/g, '""')}"`
          );
          remainingCount = Number(countRes.rows[0][0]);
          // Process in batches
          while (remainingCount > 0) {
            const limit = Math.min(opts.batchSize, remainingCount);
            const batchRes = await client.execute(
              `SELECT * FROM "${table.replace(/"/g, '""')}" LIMIT ${limit} OFFSET ${offset}`
            );
            for (const row of batchRes.rows) {
              const obj: Record<string, unknown> = {};
              for (const col of batchRes.columns) obj[col] = normalizeValue(row[col]);
              rows.push(obj);
            }
            offset += limit;
            remainingCount -= limit;
          }
        } else {
          // Original behavior: fetch all rows at once
          const res = await client.execute(`SELECT * FROM "${table.replace(/"/g, '""')}"`);
          if (res.rows.length === 0) {
            notes.push(`Table "${table}" is empty`);
          }
          for (const row of res.rows) {
            const obj: Record<string, unknown> = {};
            for (const col of res.columns) obj[col] = normalizeValue(row[col]);
            rows.push(obj);
          }
          // Store the total count for the batch-less mode
          // We can't easily get the total without a separate count query,
          // so we just set tableCounts later
        }

        tables.push({ table: table, rowCount: rows.length, rows });
        tableCounts[table] = rows.length;
      } catch (err) {
        const errorMsg = err instanceof Error ? err.message : String(err);
        tables.push({ table, rowCount: 0, rows: [], note: errorMsg });
        tableCounts[table] = 0;
        notes.push(`Table "${table}" failed: ${errorMsg}`);
      }
    }

    const consistencyLevel: LogicalExportConsistency["level"] = notes.length > 0 ? "incomplete" : "consistent_best_effort";
    const consistency: LogicalExportConsistency = {
      level: consistencyLevel,
      notes,
    };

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
      consistency,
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
