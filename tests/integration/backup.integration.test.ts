import { afterEach, describe, expect, it } from "vitest";
import { execSync } from "node:child_process";
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import os from "node:os";
import path from "node:path";
import { createClient } from "@libsql/client";
import { orchestrateBackup } from "@/lib/backup/orchestrator";
import { planRestoreFromManifest } from "@/lib/backup/restore-planner";
import { backupSqliteDatabase, restoreSqliteDatabase } from "@/lib/backup/sqlite";
import { exportLogicalDatabase } from "@/lib/backup/export-logical";
import { LocalStorageProvider } from "@/lib/storage/local";
import { validateBackupManifest } from "@/lib/backup/manifest";

const dirs: string[] = [];
afterEach(() => { for (const d of dirs.splice(0)) rmSync(d, { recursive: true, force: true }); });

function tmp() { const d = mkdtempSync(path.join(os.tmpdir(), "wh-bk-")); dirs.push(d); return d; }

async function makeDb(dir: string, name = "db.db") {
  const dbPath = path.join(dir, name);
  const env = { ...process.env, DATABASE_URL: `file:${dbPath}` };
  execSync("npx drizzle-kit migrate", { stdio: "pipe", env, cwd: process.cwd() });
  const client = createClient({ url: `file:${dbPath}` });
  await client.execute("PRAGMA foreign_keys=ON");
  await client.execute("INSERT INTO projects(id,name,description,identifier,category,status,technologies,repository_url,start_date,end_date,notes,created_by_id,created_at,updated_at) VALUES('p1','Proj',NULL,'P1',NULL,'active','[]',NULL,NULL,NULL,NULL,NULL,1000,1000)");
  await client.execute("INSERT INTO demands(id,title,description,type,project_id,priority,status,due_date,acceptance_criteria,technical_notes,completed_at,created_by_id,created_at,updated_at) VALUES('d1','Dem',NULL,'TAREFA','p1','MEDIA','BACKLOG',NULL,NULL,NULL,NULL,NULL,1000,1000)");
  await client.execute("INSERT INTO attachments(id,entity_type,entity_id,file_name,original_name,mime_type,size,storage_path,uploaded_by_id,created_at) VALUES('a1','project','p1','f.txt','f.txt','text/plain',3,'project/p1/f.txt',NULL,1000)");
  await client.execute("INSERT INTO storage_operations(id,operation_type,status,attachment_id,entity_type,entity_id,storage_path,provider,error_message,details,created_at,updated_at,completed_at) VALUES('op1','UPLOAD','FAILED','a1','project','p1','project/p1/f.txt','LocalStorageProvider','err',NULL,1000,1000,1000)");
  client.close();
  return dbPath;
}

describe("backup/restore local structure", () => {
  it("creates sqlite backup with integrity and sha256", async () => {
    const dir = tmp();
    const dbPath = await makeDb(dir);
    const out = path.join(dir, "out");
    const res = await backupSqliteDatabase({ sourceDbPath: dbPath, outputDir: out, fileName: "database.db", allowPersonalDbSource: true });
    expect(existsSync(res.backupDbPath)).toBe(true);
    expect(res.integrityCheck.ok).toBe(true);
    expect(res.sha256).toMatch(/^[a-f0-9]{64}$/);
  });

  it("restore defaults to dry-run and blocks without confirmation", async () => {
    const dir = tmp();
    const dbPath = await makeDb(dir);
    const backup = await backupSqliteDatabase({ sourceDbPath: dbPath, outputDir: path.join(dir, "b"), fileName: "database.db", allowPersonalDbSource: true });
    const target = path.join(dir, "target.db");
    const dry = await restoreSqliteDatabase({ backupPath: backup.backupDbPath, targetDbPath: target });
    expect(dry.executed).toBe(false);
    expect(existsSync(target)).toBe(false);
    await expect(restoreSqliteDatabase({ backupPath: backup.backupDbPath, targetDbPath: target, dryRun: false })).rejects.toThrow(/--confirm RESTORE/);
  });

  it("restore blocks personal data/workhub.db target", async () => {
    const dir = tmp();
    const dbPath = await makeDb(dir);
    const backup = await backupSqliteDatabase({ sourceDbPath: dbPath, outputDir: path.join(dir, "b"), fileName: "database.db", allowPersonalDbSource: true });
    const personal = path.resolve(process.cwd(), "data", "workhub.db");
    await expect(restoreSqliteDatabase({ backupPath: backup.backupDbPath, targetDbPath: personal, dryRun: false, confirm: "RESTORE" })).rejects.toThrow(/personal database/);
  });

  it("restores to temp db and creates pre-restore backup", async () => {
    const dir = tmp();
    const dbPath = await makeDb(dir);
    const backup = await backupSqliteDatabase({ sourceDbPath: dbPath, outputDir: path.join(dir, "b"), fileName: "database.db", allowPersonalDbSource: true });
    const target = path.join(dir, "target.db");
    // seed target
    const seeded = await makeDb(dir, "target.db");
    expect(seeded).toBe(target);
    const res = await restoreSqliteDatabase({ backupPath: backup.backupDbPath, targetDbPath: target, dryRun: false, confirm: "RESTORE", preRestoreBackupDir: path.join(dir, "pre") });
    expect(res.executed).toBe(true);
    expect(res.preRestoreBackupPath).toBeTruthy();
    expect(existsSync(res.preRestoreBackupPath!)).toBe(true);
    const client = createClient({ url: `file:${target}` });
    const rows = await client.execute("SELECT d.id,p.id as pid FROM demands d JOIN projects p ON p.id=d.project_id");
    client.close();
    expect(rows.rows[0]?.id).toBe("d1");
  });

  it("logical export includes all schema tables and storage_operations", async () => {
    const dir = tmp();
    const dbPath = await makeDb(dir);
    const exp = await exportLogicalDatabase({ databaseUrl: `file:${dbPath}`, outputDir: path.join(dir, "exp"), fileName: "export.json" });
    const json = JSON.parse(readFileSync(exp.filePath, "utf8"));
    expect(json.tableCounts.storage_operations).toBe(1);
    for (const t of ["users","accounts","sessions","verifications","settings","activity_logs","projects","project_versions","demands","demand_checklists","demand_history","attachments","storage_operations","qa_plans","qa_suites","qa_cases","qa_executions","categories","tasks","task_checklists","calendar_events","knowledge_notes"]) {
      expect(json.tableCounts[t]).toBeTypeOf("number");
    }
  });

  it("orchestrator creates manifest, inventory and does not overwrite existing backup dir", async () => {
    const dir = tmp();
    const dbPath = await makeDb(dir);
    const storageRoot = path.join(dir, "uploads");
    mkdirSync(path.join(storageRoot, "project/p1"), { recursive: true });
    writeFileSync(path.join(storageRoot, "project/p1/f.txt"), "abc");
    writeFileSync(path.join(storageRoot, "project/p1/orphan.txt"), "orphan");
    const provider = new LocalStorageProvider(storageRoot);
    const outRoot = path.join(dir, "backups");
    const res = await orchestrateBackup({ databaseUrl: `file:${dbPath}`, origin: "local", outputRootDir: outRoot, provider, copyAttachmentBlobs: true, allowPersonalDbSource: true });
    const manifest = validateBackupManifest(JSON.parse(readFileSync(res.manifestPath, "utf8")));
    expect(manifest.attachments.expected).toBe(1);
    expect(manifest.attachments.missing).toBe(0);
    expect(manifest.attachments.copied).toBe(1);
    expect(manifest.attachments.notBackedUp).toBe(0);
    expect(manifest.attachments.orphanBlobs).toBe(1);
    expect(manifest.storageOperations.pendingOrFailed).toBe(1);
    expect(manifest.status).not.toBe("completed"); // pending/failed op prevents complete
    const targetExisting = path.join(dir, "existing");
    mkdirSync(targetExisting, { recursive: true });
    await expect(orchestrateBackup({ databaseUrl: `file:${dbPath}`, origin: "local", outputRootDir: dir, backupId: "existing", provider, allowPersonalDbSource: true })).rejects.toThrow(/already exists/);
  });

  it("classifies db-only scope without suggesting full system recovery", async () => {
    const dir = tmp();
    const dbPath = await makeDb(dir);
    const outRoot = path.join(dir, "backups");
    const res = await orchestrateBackup({ databaseUrl: `file:${dbPath}`, origin: "local", outputRootDir: outRoot, provider: null, copyAttachmentBlobs: false, allowPersonalDbSource: true });
    const manifest = validateBackupManifest(JSON.parse(readFileSync(res.manifestPath, "utf8")));
    expect(manifest.scope).toBe("db_only");
    expect(manifest.includesAttachmentBlobs).toBe(false);
    expect(manifest.warnings.join(" ")).toMatch(/db_only/i);
    const plan = await planRestoreFromManifest({ manifestPath: res.manifestPath });
    expect(plan.recoverability).not.toBe("recoverable");
    expect(plan.actions.join(" ")).toMatch(/db_only/i);
  });

  it("does not classify as complete/recoverable when attachment exists in source but is not copied", async () => {
    const dir = tmp();
    const dbPath = await makeDb(dir);
    // remove pending op to isolate not_backed_up semantics
    const client = createClient({ url: `file:${dbPath}` });
    await client.execute("DELETE FROM storage_operations");
    client.close();
    const storageRoot = path.join(dir, "uploads");
    mkdirSync(path.join(storageRoot, "project/p1"), { recursive: true });
    writeFileSync(path.join(storageRoot, "project/p1/f.txt"), "abc");
    const provider = new LocalStorageProvider(storageRoot);
    const res = await orchestrateBackup({ databaseUrl: `file:${dbPath}`, origin: "local", outputRootDir: path.join(dir, "backups"), provider, copyAttachmentBlobs: false, allowPersonalDbSource: true });
    const manifest = validateBackupManifest(JSON.parse(readFileSync(res.manifestPath, "utf8")));
    expect(manifest.attachments.items[0].status).toBe("not_backed_up");
    expect(manifest.attachments.notBackedUp).toBe(1);
    expect(manifest.status).not.toBe("completed");
    expect(manifest.consistency).toBe("incomplete");
    const plan = await planRestoreFromManifest({ manifestPath: res.manifestPath });
    expect(plan.recoverability).not.toBe("recoverable");
    expect(plan.notBackedUpAttachments).toContain("project/p1/f.txt");
  });

  it("classifies missing source attachment as not fully recoverable", async () => {
    const dir = tmp();
    const dbPath = await makeDb(dir);
    const client = createClient({ url: `file:${dbPath}` });
    await client.execute("DELETE FROM storage_operations");
    client.close();
    const storageRoot = path.join(dir, "uploads");
    mkdirSync(storageRoot, { recursive: true }); // no file
    const provider = new LocalStorageProvider(storageRoot);
    const res = await orchestrateBackup({ databaseUrl: `file:${dbPath}`, origin: "local", outputRootDir: path.join(dir, "backups"), provider, copyAttachmentBlobs: true, allowPersonalDbSource: true });
    const manifest = validateBackupManifest(JSON.parse(readFileSync(res.manifestPath, "utf8")));
    expect(manifest.attachments.items[0].status).toBe("missing_file");
    expect(manifest.attachments.missing).toBe(1);
    expect(manifest.status).not.toBe("completed");
    const plan = await planRestoreFromManifest({ manifestPath: res.manifestPath });
    expect(plan.recoverability).not.toBe("recoverable");
    expect(plan.missingAttachments).toContain("project/p1/f.txt");
  });

  it("classifies copied attachment with verified checksum as backed up", async () => {
    const dir = tmp();
    const dbPath = await makeDb(dir);
    const client = createClient({ url: `file:${dbPath}` });
    await client.execute("DELETE FROM storage_operations");
    client.close();
    const storageRoot = path.join(dir, "uploads");
    mkdirSync(path.join(storageRoot, "project/p1"), { recursive: true });
    writeFileSync(path.join(storageRoot, "project/p1/f.txt"), "abc");
    const provider = new LocalStorageProvider(storageRoot);
    const res = await orchestrateBackup({ databaseUrl: `file:${dbPath}`, origin: "local", outputRootDir: path.join(dir, "backups"), provider, copyAttachmentBlobs: true, allowPersonalDbSource: true });
    const manifest = validateBackupManifest(JSON.parse(readFileSync(res.manifestPath, "utf8")));
    expect(manifest.attachments.items[0].status).toBe("copied");
    expect(manifest.attachments.items[0].backupObjectPath).toBeTruthy();
    expect(manifest.attachments.items[0].checksumSha256).toMatch(/^[a-f0-9]{64}$/);
    expect(manifest.attachments.notBackedUp).toBe(0);
    expect(manifest.attachments.missing).toBe(0);
    const plan = await planRestoreFromManifest({ manifestPath: res.manifestPath });
    expect(plan.notBackedUpAttachments).toEqual([]);
  });
});
