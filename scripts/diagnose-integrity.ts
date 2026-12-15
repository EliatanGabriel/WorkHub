/**
 * Diagnóstico de integridade (somente leitura).
 * Uso: npx tsx scripts/diagnose-integrity.ts [path-do-db]
 * Não altera nenhum dado.
 */
import { createClient } from "@libsql/client";
import { existsSync, readdirSync } from "node:fs";
import path from "node:path";

async function main() {

  const dbPath = process.argv[2] ?? process.env.DATABASE_URL?.replace(/^file:/, "") ?? "./data/workhub.db";
  const resolved = path.resolve(dbPath);
  if (!existsSync(resolved)) {
    console.log(JSON.stringify({ db: resolved, error: "arquivo não encontrado" }, null, 2));
    process.exit(0);
  }
  const client = createClient({ url: `file:${resolved}` });

  type Row = Record<string, unknown>;

  async function q(sqlText: string, args: unknown[] = []): Promise<Row[]> {
    try {
      const result = await client.execute({ sql: sqlText, args: args as never[] });
      return result.rows as unknown as Row[];
    } catch (err) {
      return [{ error: err instanceof Error ? err.message : String(err) }];
    }
  }
  async function one(sqlText: string, args: unknown[] = []): Promise<Row | null> {
    const rows = await q(sqlText, args);
    return rows[0] ?? null;
  }
  async function hasTable(name: string): Promise<boolean> {
    return Boolean(await one("SELECT name FROM sqlite_master WHERE type='table' AND name=?", [name]));
  }
  function num(v: unknown): number {
    return typeof v === "number" ? v : Number(v ?? 0);
  }

  const report: Record<string, unknown> = { db: resolved };

  const entityTables: Record<string, string> = {
    project: "projects",
    demand: "demands",
    task: "tasks",
    test_result: "qa_executions",
    qa_plan: "qa_plans",
    qa_case: "qa_cases",
    activity_report: "activity_reports",
  };
  const orphanAttachments: Record<string, number> = {};
  let totalAttachments = 0;
  if (await hasTable("attachments")) {
    totalAttachments = num((await one("SELECT count(*) AS c FROM attachments"))?.c);
    for (const [entityType, table] of Object.entries(entityTables)) {
      if (!(await hasTable(table))) continue;
      const row = await one(
        `SELECT count(*) AS c FROM attachments a WHERE a.entity_type=? AND NOT EXISTS (SELECT 1 FROM ${table} e WHERE e.id = a.entity_id)`,
        [entityType],
      );
      orphanAttachments[entityType] = num(row?.c);
    }
    const unknown = await one(
      `SELECT count(*) AS c FROM attachments WHERE entity_type NOT IN (${Object.keys(entityTables).map(() => "?").join(",")})`,
      Object.keys(entityTables),
    );
    orphanAttachments._unknown_type = num(unknown?.c);
  }
  report.attachments = { total: totalAttachments, orphanByMissingEntity: orphanAttachments };

  const uploadsRoot = path.resolve(process.cwd(), "data/uploads");
  function walk(dir: string, prefix = ""): string[] {
    if (!existsSync(dir)) return [];
    const out: string[] = [];
    for (const entry of readdirSync(dir, { withFileTypes: true })) {
      const rel = prefix ? `${prefix}/${entry.name}` : entry.name;
      if (entry.isDirectory()) out.push(...walk(path.join(dir, entry.name), rel));
      else if (entry.isFile()) out.push(rel);
    }
    return out;
  }
  if (await hasTable("attachments")) {
    const rows = await q("SELECT storage_path FROM attachments");
    const dbPaths = new Set(rows.map((r) => String(r.storage_path ?? "")));
    const diskPaths = walk(uploadsRoot).filter((p) => !p.startsWith("backups/"));
    const missingOnDisk = [...dbPaths].filter((p) => p && !existsSync(path.join(uploadsRoot, p))).length;
    const diskWithoutRow = diskPaths.filter((p) => !dbPaths.has(p));
    report.storageLocal = {
      uploadsRoot,
      filesOnDisk: diskPaths.length,
      rowsWithoutFile: missingOnDisk,
      filesWithoutRow: diskWithoutRow.length,
      filesWithoutRowSample: diskWithoutRow.slice(0, 10),
    };
  }

  if (await hasTable("demands")) {
    report.bugsWithoutDetails = (await one(
      "SELECT count(*) AS c FROM demands d WHERE d.type='BUG' AND NOT EXISTS (SELECT 1 FROM bug_details b WHERE b.demand_id = d.id)",
    ))?.c;
    report.bugDetailsOrphan = (await one(
      "SELECT count(*) AS c FROM bug_details b WHERE NOT EXISTS (SELECT 1 FROM demands d WHERE d.id = b.demand_id)",
    ))?.c;
    report.demandsDanglingStage = (await one(
      "SELECT count(*) AS c FROM demands d WHERE d.workflow_stage_id IS NOT NULL AND NOT EXISTS (SELECT 1 FROM workflow_stages s WHERE s.id = d.workflow_stage_id)",
    ))?.c;
    report.demandsCrossProjectStage = (await one(
      "SELECT count(*) AS c FROM demands d JOIN workflow_stages s ON s.id = d.workflow_stage_id WHERE s.project_id IS NOT NULL AND d.project_id IS NOT NULL AND s.project_id != d.project_id",
    ))?.c;
  }
  if (await hasTable("tasks")) {
    report.tasksDanglingStage = (await one(
      "SELECT count(*) AS c FROM tasks t WHERE t.workflow_stage_id IS NOT NULL AND NOT EXISTS (SELECT 1 FROM workflow_stages s WHERE s.id = t.workflow_stage_id)",
    ))?.c;
    report.tasksCrossProjectStage = (await one(
      "SELECT count(*) AS c FROM tasks t JOIN workflow_stages s ON s.id = t.workflow_stage_id WHERE s.project_id IS NOT NULL AND t.project_id IS NOT NULL AND s.project_id != t.project_id",
    ))?.c;
    report.tasksDanglingRefs = {
      project: (await one("SELECT count(*) AS c FROM tasks t WHERE t.project_id IS NOT NULL AND NOT EXISTS (SELECT 1 FROM projects p WHERE p.id=t.project_id)"))?.c,
      demand: (await one("SELECT count(*) AS c FROM tasks t WHERE t.demand_id IS NOT NULL AND NOT EXISTS (SELECT 1 FROM demands d WHERE d.id=t.demand_id)"))?.c,
      milestone: (await one("SELECT count(*) AS c FROM tasks t WHERE t.milestone_id IS NOT NULL AND NOT EXISTS (SELECT 1 FROM milestones m WHERE m.id=t.milestone_id)"))?.c,
      parent: (await one("SELECT count(*) AS c FROM tasks t WHERE t.parent_task_id IS NOT NULL AND NOT EXISTS (SELECT 1 FROM tasks p WHERE p.id=t.parent_task_id)"))?.c,
    };
  }
  if (await hasTable("qa_executions")) {
    report.qaExecutionsDangling = {
      case: (await one("SELECT count(*) AS c FROM qa_executions e WHERE NOT EXISTS (SELECT 1 FROM qa_cases c WHERE c.id=e.case_id)"))?.c,
      plan: (await one("SELECT count(*) AS c FROM qa_executions e WHERE NOT EXISTS (SELECT 1 FROM qa_plans p WHERE p.id=e.plan_id)"))?.c,
      demandNonBug: (await one("SELECT count(*) AS c FROM qa_executions e JOIN demands d ON d.id=e.demand_id WHERE d.type != 'BUG'"))?.c,
    };
    report.qaRunsProgressMismatch = (await one(
      `SELECT count(*) AS c FROM qa_runs r WHERE r.total_cases != (SELECT count(*) FROM qa_executions e WHERE e.run_id = r.id)
         OR r.executed_cases != (SELECT count(*) FROM qa_executions e WHERE e.run_id = r.id AND e.result != 'NAO_EXECUTADO')`,
    ))?.c;
  }
  if (await hasTable("storage_operations")) {
    report.storageOperationsPending = await q("SELECT status, count(*) AS c FROM storage_operations GROUP BY status");
  }
  if (await hasTable("calendar_events")) {
    report.calendarEventsDanglingProject = (await one(
      "SELECT count(*) AS c FROM calendar_events e WHERE e.project_id IS NOT NULL AND NOT EXISTS (SELECT 1 FROM projects p WHERE p.id=e.project_id)",
    ))?.c;
  }

  console.log(JSON.stringify(report, null, 2));
  client.close();
}

void main();
