/**
 * ETAPA 4 — FASE 3: TESTES E2E DE RESTAURAÇÃO
 *
 * Valida o fluxo completo de restauração:
 * 1. Seleção de backup
 * 2. Exibição do planejamento de restauração
 * 3. Execução do dry-run
 * 4. Apresentação dos avisos
 * 5. Solicitação de confirmação
 * 6. Execução controlada
 * 7. Verificação da integridade
 * 8. Verificação dos dados restaurados
 * 9. Verificação dos anexos restaurados
 *
 * A restauração ocorre exclusivamente em ambiente temporário.
 */

import { expect, test } from "@playwright/test";
import fs from "node:fs";
import path from "node:path";
import {
  createIsolatedDb,
  orchestrateIsolatedBackup,
  cleanupTestDirs,
} from "./helpers/backup-e2e-helpers";
import { planRestoreFromManifest } from "../../src/lib/backup/restore-planner";
import { restoreSqliteDatabase } from "../../src/lib/backup/sqlite";

test.describe("Restore E2E - Fluxo completo", () => {
  test.beforeEach(() => {
    cleanupTestDirs();
  });

  test.afterEach(() => {
    cleanupTestDirs();
  });

  test("1. Seleção de backup - listar backups disponíveis via API", async ({ request }) => {
    const res = await request.get("/api/cron/backup");
    expect(res.ok()).toBeTruthy();
    const body = await res.json();
    expect(body.status).toBe("operacional");
    expect(Array.isArray(body.lastExecutions)).toBeTruthy();
  });

  test("2. Exibição do planejamento de restauração (dry-run)", async () => {
    const db = await createIsolatedDb("restore-plan");
    const outDir = path.resolve(`./data/e2e-test-runs/restore-plan-out-${Date.now()}`);
    fs.mkdirSync(outDir, { recursive: true });

    try {
      const artifact = await orchestrateIsolatedBackup({
        dbPath: db.dbPath,
        storageRoot: db.storageRoot,
        outputRootDir: outDir,
        copyAttachmentBlobs: true,
        includeLogicalExport: true,
      });

      // Planejar restauração (dry-run implícito - apenas leitura)
      const plan = await planRestoreFromManifest({
        manifestPath: artifact.manifestPath,
      });

      // O plano deve ser gerado
      expect(plan.manifestPath).toBe(artifact.manifestPath);
      expect(plan.manifest).not.toBeNull();
      expect(Array.isArray(plan.checks)).toBe(true);
      expect(Array.isArray(plan.actions)).toBe(true);
      expect(plan.recoverability).toBeTruthy();

      // Deve conter ação de restauração do banco
      expect(plan.actions.join(" ")).toMatch(/restore|database/i);

      // Verificações de integridade devem estar presentes
      const checkNames = plan.checks.map((c) => c.name);
      expect(checkNames).toContain("manifest_valid");
      expect(checkNames).toContain("database_integrity");
    } finally {
      db.cleanup();
      if (fs.existsSync(outDir)) fs.rmSync(outDir, { recursive: true, force: true });
    }
  });

  test("3. Execução do dry-run não grava no banco alvo", async () => {
    const db = await createIsolatedDb("restore-dryrun");
    const outDir = path.resolve(`./data/e2e-test-runs/restore-dryrun-out-${Date.now()}`);
    fs.mkdirSync(outDir, { recursive: true });

    try {
      const artifact = await orchestrateIsolatedBackup({
        dbPath: db.dbPath,
        storageRoot: db.storageRoot,
        outputRootDir: outDir,
        copyAttachmentBlobs: true,
        includeLogicalExport: true,
      });

      const dbBackupPath = path.join(outDir, artifact.manifest.backupId, artifact.manifest.database.backupFile!.path);
      const targetDb = path.resolve(`./data/e2e-test-runs/restore-dryrun-target-${Date.now()}.db`);

      // Dry-run: não deve executar a restauração
      const dryResult = await restoreSqliteDatabase({
        backupPath: dbBackupPath,
        targetDbPath: targetDb,
        dryRun: true,
        allowPersonalDbTarget: false,
        cwd: process.cwd(),
      });

      expect(dryResult.executed).toBe(false);
      expect(fs.existsSync(targetDb)).toBe(false);

      // Sem confirmação, deve bloquear
      await expect(
        restoreSqliteDatabase({
          backupPath: dbBackupPath,
          targetDbPath: targetDb,
          dryRun: false,
          allowPersonalDbTarget: false,
          cwd: process.cwd(),
        })
      ).rejects.toThrow(/--confirm RESTORE/);

      // Restaurar no banco pessoal (workhub.db) deve ser bloqueado
      const personalDb = path.resolve(process.cwd(), "data", "workhub.db");
      await expect(
        restoreSqliteDatabase({
          backupPath: dbBackupPath,
          targetDbPath: personalDb,
          dryRun: false,
          confirm: "RESTORE",
          allowPersonalDbTarget: false,
          cwd: process.cwd(),
        })
      ).rejects.toThrow(/personal database/);
    } finally {
      db.cleanup();
      if (fs.existsSync(outDir)) fs.rmSync(outDir, { recursive: true, force: true });
    }
  });

  test("4. Apresentação dos avisos no planejamento (backup partial)", async () => {
    const db = await createIsolatedDb("restore-warnings");
    // Remover anexo para gerar backup partial com avisos
    const attPath = path.join(db.storageRoot, "project/p1/evidence.txt");
    if (fs.existsSync(attPath)) fs.rmSync(attPath);

    const outDir = path.resolve(`./data/e2e-test-runs/restore-warn-out-${Date.now()}`);
    fs.mkdirSync(outDir, { recursive: true });

    try {
      const artifact = await orchestrateIsolatedBackup({
        dbPath: db.dbPath,
        storageRoot: db.storageRoot,
        outputRootDir: outDir,
        copyAttachmentBlobs: true,
        includeLogicalExport: true,
      });

      const plan = await planRestoreFromManifest({
        manifestPath: artifact.manifestPath,
      });

      // Backup com anexo ausente deve ter avisos
      expect(plan.warnings.length).toBeGreaterThan(0);
      expect(plan.warnings.join(" ")).toMatch(/missing|not backed|partial|attachment/i);

      // Recoverability não deve ser "recoverable" completo
      expect(plan.recoverability).not.toBe("recoverable");
    } finally {
      db.cleanup();
      if (fs.existsSync(outDir)) fs.rmSync(outDir, { recursive: true, force: true });
    }
  });

  test("5. Solicitação de confirmação - restauração bloqueada sem --confirm RESTORE", async () => {
    const db = await createIsolatedDb("restore-confirm");
    const outDir = path.resolve(`./data/e2e-test-runs/restore-confirm-out-${Date.now()}`);
    fs.mkdirSync(outDir, { recursive: true });

    try {
      const artifact = await orchestrateIsolatedBackup({
        dbPath: db.dbPath,
        storageRoot: db.storageRoot,
        outputRootDir: outDir,
        copyAttachmentBlobs: true,
        includeLogicalExport: true,
      });

      const dbBackupPath = path.join(outDir, artifact.manifest.backupId, artifact.manifest.database.backupFile!.path);
      const targetDb = path.resolve(`./data/e2e-test-runs/restore-confirm-target-${Date.now()}.db`);

      // Sem confirm: deve rejeitar
      await expect(
        restoreSqliteDatabase({
          backupPath: dbBackupPath,
          targetDbPath: targetDb,
          dryRun: false,
          allowPersonalDbTarget: false,
          cwd: process.cwd(),
        })
      ).rejects.toThrow(/--confirm RESTORE/);

      // Com confirm="RESTORE": deve executar
      const result = await restoreSqliteDatabase({
        backupPath: dbBackupPath,
        targetDbPath: targetDb,
        dryRun: false,
        confirm: "RESTORE",
        allowPersonalDbTarget: false,
        cwd: process.cwd(),
      });

      expect(result.executed).toBe(true);
      expect(result.integrityCheck).not.toBeNull();
      expect(result.integrityCheck!.ok).toBe(true);
      expect(result.sha256).toMatch(/^[a-f0-9]{64}$/);
    } finally {
      db.cleanup();
      if (fs.existsSync(outDir)) fs.rmSync(outDir, { recursive: true, force: true });
    }
  });

  test("6. Execução controlada com pré-backup do banco alvo", async () => {
    const db = await createIsolatedDb("restore-prerestore");
    const outDir = path.resolve(`./data/e2e-test-runs/restore-pre-out-${Date.now()}`);
    fs.mkdirSync(outDir, { recursive: true });

    try {
      const artifact = await orchestrateIsolatedBackup({
        dbPath: db.dbPath,
        storageRoot: db.storageRoot,
        outputRootDir: outDir,
        copyAttachmentBlobs: true,
        includeLogicalExport: true,
      });

      const dbBackupPath = path.join(outDir, artifact.manifest.backupId, artifact.manifest.database.backupFile!.path);
      const targetDb = path.resolve(`./data/e2e-test-runs/restore-pre-target-${Date.now()}.db`);
      const preDir = path.resolve(`./data/e2e-test-runs/restore-pre-backup-${Date.now()}`);
      fs.mkdirSync(preDir, { recursive: true });

      // Criar um banco alvo existente para testar pré-backup
      const { createClient } = await import("@libsql/client");
      const client = createClient({ url: `file:${targetDb}` });
      await client.execute("PRAGMA foreign_keys=ON");
      await client.execute(
        "CREATE TABLE IF NOT EXISTS existing_table(id INTEGER PRIMARY KEY, name TEXT)"
      );
      await client.execute("INSERT INTO existing_table(name) VALUES('antes')");
      client.close();

      const result = await restoreSqliteDatabase({
        backupPath: dbBackupPath,
        targetDbPath: targetDb,
        dryRun: false,
        confirm: "RESTORE",
        preRestoreBackupDir: preDir,
        allowPersonalDbTarget: false,
        cwd: process.cwd(),
      });

      expect(result.executed).toBe(true);
      expect(result.preRestoreBackupPath).toBeTruthy();
      expect(fs.existsSync(result.preRestoreBackupPath!)).toBe(true);
    } finally {
      db.cleanup();
      if (fs.existsSync(outDir)) fs.rmSync(outDir, { recursive: true, force: true });
    }
  });

  test("7. Verificação da integridade do banco restaurado", async () => {
    const db = await createIsolatedDb("restore-integrity");
    const outDir = path.resolve(`./data/e2e-test-runs/restore-int-out-${Date.now()}`);
    fs.mkdirSync(outDir, { recursive: true });

    try {
      const artifact = await orchestrateIsolatedBackup({
        dbPath: db.dbPath,
        storageRoot: db.storageRoot,
        outputRootDir: outDir,
        copyAttachmentBlobs: true,
        includeLogicalExport: true,
      });

      const dbBackupPath = path.join(outDir, artifact.manifest.backupId, artifact.manifest.database.backupFile!.path);
      const targetDb = path.resolve(`./data/e2e-test-runs/restore-int-target-${Date.now()}.db`);

      const result = await restoreSqliteDatabase({
        backupPath: dbBackupPath,
        targetDbPath: targetDb,
        dryRun: false,
        confirm: "RESTORE",
        allowPersonalDbTarget: false,
        cwd: process.cwd(),
      });

      expect(result.executed).toBe(true);
      expect(result.integrityCheck!.ok).toBe(true);

      // O SHA-256 do banco restaurado deve ser válido
      expect(result.sha256).toMatch(/^[a-f0-9]{64}$/);
    } finally {
      db.cleanup();
      if (fs.existsSync(outDir)) fs.rmSync(outDir, { recursive: true, force: true });
    }
  });

  test("8. Verificação dos dados restaurados (projetos e demandas)", async () => {
    const db = await createIsolatedDb("restore-data");
    const outDir = path.resolve(`./data/e2e-test-runs/restore-data-out-${Date.now()}`);
    fs.mkdirSync(outDir, { recursive: true });

    try {
      const artifact = await orchestrateIsolatedBackup({
        dbPath: db.dbPath,
        storageRoot: db.storageRoot,
        outputRootDir: outDir,
        copyAttachmentBlobs: true,
        includeLogicalExport: true,
      });

      const dbBackupPath = path.join(outDir, artifact.manifest.backupId, artifact.manifest.database.backupFile!.path);
      const targetDb = path.resolve(`./data/e2e-test-runs/restore-data-target-${Date.now()}.db`);

      await restoreSqliteDatabase({
        backupPath: dbBackupPath,
        targetDbPath: targetDb,
        dryRun: false,
        confirm: "RESTORE",
        allowPersonalDbTarget: false,
        cwd: process.cwd(),
      });

      // Verificar dados restaurados
      const { createClient } = await import("@libsql/client");
      const client = createClient({ url: `file:${targetDb}` });
      try {
        const projects = await client.execute("SELECT id, name, identifier FROM projects");
        expect(projects.rows.length).toBeGreaterThan(0);
        expect(projects.rows[0]?.name).toBe("Projeto Teste");

        const demands = await client.execute("SELECT id, title FROM demands");
        expect(demands.rows.length).toBeGreaterThan(0);
        expect(demands.rows[0]?.title).toBe("Demanda Teste");
      } finally {
        client.close();
      }
    } finally {
      db.cleanup();
      if (fs.existsSync(outDir)) fs.rmSync(outDir, { recursive: true, force: true });
    }
  });

  test("9. Verificação dos anexos restaurados (inventário do manifesto)", async () => {
    const db = await createIsolatedDb("restore-attachments");
    const outDir = path.resolve(`./data/e2e-test-runs/restore-att-out-${Date.now()}`);
    fs.mkdirSync(outDir, { recursive: true });

    try {
      const artifact = await orchestrateIsolatedBackup({
        dbPath: db.dbPath,
        storageRoot: db.storageRoot,
        outputRootDir: outDir,
        copyAttachmentBlobs: true,
        includeLogicalExport: true,
      });

      const plan = await planRestoreFromManifest({
        manifestPath: artifact.manifestPath,
      });

      // O anexo deve estar como "copied" no backup
      expect(artifact.manifest.attachments.copied).toBe(1);
      expect(artifact.manifest.attachments.items[0].status).toBe("copied");
      expect(artifact.manifest.attachments.items[0].backupObjectPath).toBeTruthy();

      // O arquivo do anexo deve existir no diretório de backup
      const attBackupPath = path.join(outDir, artifact.manifest.backupId, artifact.manifest.attachments.items[0].backupObjectPath!);
      expect(fs.existsSync(attBackupPath)).toBe(true);

      // O conteúdo do anexo deve ser preservado
      const content = fs.readFileSync(attBackupPath, "utf8");
      expect(content).toBe("conteudo de teste do anexo");
    } finally {
      db.cleanup();
      if (fs.existsSync(outDir)) fs.rmSync(outDir, { recursive: true, force: true });
    }
  });

  test("Falha durante restauração - checksum incorreto do backup", async () => {
    const db = await createIsolatedDb("restore-fail-checksum");
    const outDir = path.resolve(`./data/e2e-test-runs/restore-fail-ck-out-${Date.now()}`);
    fs.mkdirSync(outDir, { recursive: true });

    try {
      const artifact = await orchestrateIsolatedBackup({
        dbPath: db.dbPath,
        storageRoot: db.storageRoot,
        outputRootDir: outDir,
        copyAttachmentBlobs: true,
        includeLogicalExport: true,
      });

      const dbBackupPath = path.join(outDir, artifact.manifest.backupId, artifact.manifest.database.backupFile!.path);
      const targetDb = path.resolve(`./data/e2e-test-runs/restore-fail-ck-target-${Date.now()}.db`);

      // Tentar restaurar com checksum esperado incorreto
      await expect(
        restoreSqliteDatabase({
          backupPath: dbBackupPath,
          targetDbPath: targetDb,
          dryRun: false,
          confirm: "RESTORE",
          expectedSha256: "0".repeat(64), // checksum incorreto
          allowPersonalDbTarget: false,
          cwd: process.cwd(),
        })
      ).rejects.toThrow(/checksum mismatch/);
    } finally {
      db.cleanup();
      if (fs.existsSync(outDir)) fs.rmSync(outDir, { recursive: true, force: true });
    }
  });
});
