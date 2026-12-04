/**
 * Helpers para testes E2E do módulo de Backup e Restore.
 * Todos os recursos são isolados e descartáveis: bancos de dados,
 * diretórios de backup e armazenamento locais usados apenas nos testes.
 */

import { execSync } from "node:child_process";
import {
  existsSync,
  mkdirSync,
  mkdtempSync,
  readFileSync,
  rmSync,
  writeFileSync,
} from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { createClient } from "@libsql/client";
import { sha256Buffer } from "../../../src/lib/backup/checksum";
import { orchestrateBackup } from "../../../src/lib/backup/orchestrator";
import { validateBackupManifest } from "../../../src/lib/backup/manifest";
import { LocalStorageProvider } from "../../../src/lib/storage/local";
import {
  analyzeRetention,
  executeRetentionCleanup,
} from "../../../src/lib/backup/retention";

// ---------------------------------------------------------------------------
// Ambiente isolado
// ---------------------------------------------------------------------------

const TEST_ROOT = path.resolve("./data/e2e-test-runs");
const TEST_UPLOADS = path.resolve("./data/e2e-test-uploads");

export function ensureTestDirs() {
  mkdirSync(TEST_ROOT, { recursive: true });
  mkdirSync(TEST_UPLOADS, { recursive: true });
}

export function cleanupTestDirs() {
  if (existsSync(TEST_ROOT)) rmSync(TEST_ROOT, { recursive: true, force: true });
  if (existsSync(TEST_UPLOADS)) rmSync(TEST_UPLOADS, { recursive: true, force: true });
}

/**
 * Cria um banco de dados SQLite isolado, executa as migrations e popula
 * dados de teste (projeto, demanda, anexo). Retorna caminhos e funções de limpeza.
 */
export interface IsolatedDb {
  dbPath: string;
  storageRoot: string;
  cleanup: () => void;
}

export async function createIsolatedDb(testName: string): Promise<IsolatedDb> {
  ensureTestDirs();

  const runDir = mkdtempSync(path.join(TEST_ROOT, `wh-${testName}-`));
  const dbPath = path.join(runDir, "workhub.db");
  const storageRoot = path.join(TEST_UPLOADS, `wh-${testName}-`);
  mkdirSync(storageRoot, { recursive: true });

  const env = { ...process.env, DATABASE_URL: `file:${dbPath}`, STORAGE_PROVIDER: "local" };

  // Executa migrations no banco isolado
  execSync("npx drizzle-kit migrate", { stdio: "pipe", env, cwd: process.cwd() });

  const client = createClient({ url: `file:${dbPath}` });
  try {
    await client.execute("PRAGMA foreign_keys=ON");
    await client.execute(
      "INSERT INTO users(id,name,email,email_verified,image,created_at,updated_at) VALUES('u1','Test User','test@example.com',1,NULL,1000,1000)"
    );
    await client.execute(
      "INSERT INTO accounts(id,account_id,provider_id,user_id,password,created_at,updated_at) VALUES('acc1','test@example.com','credential','u1','hashed-password',1000,1000)"
    );
    await client.execute(
      "INSERT INTO projects(id,name,description,identifier,category,status,technologies,link1,link2,link3,start_date,end_date,notes,created_by_id,created_at,updated_at) VALUES('p1','Projeto Teste','Descricao','P1','Software','active','[]',NULL,NULL,NULL,NULL,NULL,NULL,'u1',1000,1000)"
    );
    await client.execute(
      "INSERT INTO demands(id,title,description,type,project_id,priority,status,due_date,acceptance_criteria,technical_notes,completed_at,created_by_id,created_at,updated_at) VALUES('d1','Demanda Teste','Descricao','TAREFA','p1','MEDIA','BACKLOG',NULL,NULL,NULL,NULL,'u1',1000,1000)"
    );
    await client.execute(
      "INSERT INTO attachments(id,entity_type,entity_id,file_name,original_name,mime_type,size,storage_path,uploaded_by_id,created_at) VALUES('a1','project','p1','evidence.txt','evidence.txt','text/plain',12,'project/p1/evidence.txt','u1',1000)"
    );
    await client.execute(
      "INSERT INTO storage_operations(id,operation_type,status,attachment_id,entity_type,entity_id,storage_path,provider,error_message,details,created_at,updated_at,completed_at) VALUES('op1','UPLOAD','COMPLETED','a1','project','p1','project/p1/evidence.txt','LocalStorageProvider',NULL,NULL,1000,1000,1000)"
    );
  } finally {
    client.close();
  }

  // Cria o arquivo do anexo no armazenamento local
  const attDir = path.join(storageRoot, "project/p1");
  mkdirSync(attDir, { recursive: true });
  writeFileSync(path.join(attDir, "evidence.txt"), "conteudo de teste do anexo");

  return {
    dbPath,
    storageRoot,
    cleanup: () => {
      for (const ext of ["", "-shm", "-wal"]) {
        try { rmSync(dbPath + ext, { force: true }); } catch {}
      }
      if (existsSync(storageRoot)) rmSync(storageRoot, { recursive: true, force: true });
      if (existsSync(runDir)) rmSync(runDir, { recursive: true, force: true });
    },
  };
}

/**
 * Cria um backup orquestrado em diretório isolado. Retorna o caminho do manifesto e o manifesto validado.
 */
export interface BackupArtifact {
  manifestPath: string;
  manifest: ReturnType<typeof validateBackupManifest>;
  backupDir: string;
  sha256Path: string;
}

export async function orchestrateIsolatedBackup(opts: {
  dbPath: string;
  storageRoot: string;
  outputRootDir: string;
  backupId?: string;
  copyAttachmentBlobs?: boolean;
  includeLogicalExport?: boolean;
}): Promise<BackupArtifact> {
  const provider = new LocalStorageProvider(opts.storageRoot);

  const res = await orchestrateBackup({
    databaseUrl: `file:${opts.dbPath}`,
    origin: "local",
    outputRootDir: opts.outputRootDir,
    provider,
    copyAttachmentBlobs: opts.copyAttachmentBlobs ?? true,
    includeLogicalExport: opts.includeLogicalExport ?? true,
    allowPersonalDbSource: true,
    backupId: opts.backupId,
  });

  const manifest = validateBackupManifest(res.manifest);
  const sha256Path = path.join(path.dirname(res.manifestPath), "manifest.sha256");

  return {
    manifestPath: res.manifestPath,
    manifest,
    backupDir: path.dirname(res.manifestPath),
    sha256Path,
  };
}

/**
 * Lê o conteúdo do arquivo de manifesto SHA-256 ao lado do manifest.json.
 */
export function readManifestSha256(sha256Path: string): string {
  return readFileSync(sha256Path, "utf8").trim();
}

/**
 * Verifica se o SHA-256 de um arquivo corresponde ao valor esperado.
 */
export function verifyFileChecksum(filePath: string, expectedSha256: string): boolean {
  if (!existsSync(filePath)) return false;
  const content = readFileSync(filePath);
  return sha256Buffer(content) === expectedSha256;
}

/**
 * Verifica se o SHA-256 do manifesto corresponde ao arquivo .sha256 ao lado.
 */
export function verifyManifestChecksum(manifestPath: string, sha256Path: string): boolean {
  if (!existsSync(sha256Path)) return false;
  const expected = readManifestSha256(sha256Path);
  const actual = sha256Buffer(readFileSync(manifestPath));
  return expected === actual;
}

/**
 * Executa retenção em diretório isolado e retorna a análise.
 */
export function analyzeIsolatedRetention(backupDir: string, overrides: Partial<RetentionPolicyOpts> = {}) {
  const policy: RetentionPolicyOpts = {
    enabled: true,
    retentionDays: 30,
    minBackups: 1,
    backupDir,
    ...overrides,
  };
  return analyzeRetention(policy);
}

/**
 * Executa limpeza real de retenção em diretório isolado (apenas em ambientes de teste).
 */
export function executeIsolatedRetentionCleanup(
  backupDir: string,
  confirm: "DELETE_BACKUPS" | "dry-run" = "dry-run",
  overrides: Partial<RetentionPolicyOpts> = {}
) {
  const policy: RetentionPolicyOpts = {
    enabled: true,
    retentionDays: 30,
    minBackups: 1,
    backupDir,
    ...overrides,
  };
  return executeRetentionCleanup(policy, confirm);
}

/**
 * Cria múltiplos backups fake em um diretório para testar retenção.
 * Cada backup tem um manifest.json com createdAtUtc diferente.
 */
export function createFakeBackups(
  backupDir: string,
  specs: Array<{ name: string; daysAgo: number; status?: "completed" | "partial" | "failed"; sizeBytes?: number }>
): string[] {
  const created: string[] = [];
  const now = Date.now();

  for (const spec of specs) {
    const dir = path.join(backupDir, spec.name);
    rmSync(dir, { recursive: true, force: true });
    mkdirSync(dir, { recursive: true });

    const createdAt = new Date(now - spec.daysAgo * 86400000).toISOString();
    const manifest = {
      manifestVersion: "1",
      backupId: `fake-${spec.name}`,
      createdAtUtc: createdAt,
      appVersion: "0.1.0",
      gitCommit: null,
      origin: "local",
      backupType: "full",
      scope: "db_and_attachments",
      includesAttachmentBlobs: true,
      migrationJournalHash: "a".repeat(64),
      migrations: [],
      tableCounts: { projects: 1, demands: 1 },
      database: {
        engine: "sqlite",
        source: "file:./tmp.db",
        backupFile: {
          path: "database.db",
          sha256: "b".repeat(64),
          sizeBytes: spec.sizeBytes ?? 1024 * 1024,
          kind: "database",
        },
        integrityCheck: "ok",
        foreignKeysEnabled: true,
      },
      attachments: {
        provider: "LocalStorageProvider",
        inventoryPerformed: true,
        blobsIncludedInBackup: true,
        expected: 1,
        found: 1,
        copied: 1,
        notBackedUp: 0,
        missing: 0,
        orphanBlobs: 0,
        items: [],
        orphanPaths: [],
      },
      storageOperations: { pendingOrFailed: 0, items: [] },
      files: [
        { path: "database.db", sha256: "b".repeat(64), sizeBytes: spec.sizeBytes ?? 1024 * 1024, kind: "database" },
        { path: "manifest.json", sha256: "c".repeat(64), sizeBytes: 500, kind: "manifest" },
      ],
      consistency: spec.status === "failed" ? "failed" : "consistent_best_effort",
      status: spec.status ?? "completed",
      warnings: [],
      errors: [],
    };

    writeFileSync(path.join(dir, "manifest.json"), JSON.stringify(manifest, null, 2));
    // Cria um arquivo de banco fake para que o tamanho faça sentido
    writeFileSync(path.join(dir, "database.db"), Buffer.alloc(spec.sizeBytes ?? 1024 * 1024));
    created.push(dir);
  }

  return created;
}

export interface RetentionPolicyOpts {
  enabled: boolean;
  retentionDays: number;
  minBackups: number;
  backupDir: string;
}

/**
 * Cria um diretório temporário único para saída de testes.
 */
export function tmpOutDir(prefix: string): string {
  return mkdtempSync(path.join(tmpdir(), `${prefix}-`));
}
