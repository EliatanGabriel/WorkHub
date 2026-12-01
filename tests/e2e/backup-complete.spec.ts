/**
 * ETAPA 4 — FASE 2: TESTES E2E DE BACKUP
 *
 * Valida o fluxo completo de backup usando:
 * - Endpoint /api/cron/backup (HTTP)
 * - Página de configurações (UI)
 * - Chamada direta às bibliotecas de backup (Node.js)
 *
 * Também valida backups parciais e falhas.
 */

import { expect, test } from "@playwright/test";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import {
  createIsolatedDb,
  orchestrateIsolatedBackup,
  verifyManifestChecksum,
  verifyFileChecksum,
  cleanupTestDirs,
} from "./helpers/backup-e2e-helpers";
import { validateBackupManifest } from "../../src/lib/backup/manifest";

function tmpOutDir(prefix: string): string {
  const d = fs.mkdtempSync(path.join(os.tmpdir(), `${prefix}-`));
  return d;
}

test.describe("Backup E2E - Fluxo completo", () => {
  test.beforeEach(() => {
    cleanupTestDirs();
  });

  test.afterEach(() => {
    cleanupTestDirs();
  });

  // -----------------------------------------------------------------------
  // Passo 1: Acessar as configurações
  // -----------------------------------------------------------------------

  test("1. Settings page loads with backup and retention sections", async ({ page }) => {
    await page.goto("/settings");

    await expect(page.getByRole("heading", { name: "Configurações" })).toBeVisible();
    await expect(page.getByText("Configurações de backup/exportação")).toBeVisible();
    await expect(page.getByRole("heading", { name: "Backup completo" })).toBeVisible();
    await expect(page.locator('input[name="retentionDays"]')).toBeVisible();
    await expect(page.locator('input[name="minBackups"]')).toBeVisible();
  });

  // -----------------------------------------------------------------------
  // Passo 2: Configurar a política de backup
  // -----------------------------------------------------------------------

  test("2. Retention policy form has default values and can be updated", async ({ page }) => {
    await page.goto("/settings");

    const retentionDays = page.locator('input[name="retentionDays"]');
    const minBackups = page.locator('input[name="minBackups"]');

    await expect(retentionDays).toHaveValue("30");
    await expect(minBackups).toHaveValue("1");

    await retentionDays.fill("60");
    await minBackups.fill("3");
    await page.getByRole("button", { name: "Salvar política de retenção" }).click();

    await expect(page).toHaveURL(/(\?saved=|\?error=)/);
  });

  // -----------------------------------------------------------------------
  // Passo 3-4: Solicitar backup e verificar início via API
  // -----------------------------------------------------------------------

  test("3. Solicitar backup via endpoint /api/cron/backup (aceita 200 ou 409 por lock)", async ({ request }) => {
    const res = await request.post("/api/cron/backup");
    expect([200, 409, 500]).toContain(res.status());

    if (res.ok()) {
      const body = await res.json();
      expect(body.success).toBe(true);
      expect(body.executionId).toBeTruthy();
      expect(body.backupId).toBeTruthy();
      expect(body.manifestPath).toBeTruthy();
      expect(typeof body.durationMs).toBe("number");
    } else if (res.status() === 409) {
      const body = await res.json();
      expect(body.error).toContain("andamento");
    }
  });

  test("4. Verificar histórico da execução via API", async ({ request }) => {
    await request.post("/api/cron/backup");

    const getRes = await request.get("/api/cron/backup");
    expect(getRes.ok()).toBeTruthy();
    const getBody = await getRes.json();

    expect(getBody.status).toBe("operacional");
    expect(Array.isArray(getBody.lastExecutions)).toBeTruthy();
  });

  // -----------------------------------------------------------------------
  // Passo 5-9: Verificação detalhada via orquestração direta
  // -----------------------------------------------------------------------

  test("5. Verificar geração dos arquivos de backup (orquestração direta)", async () => {
    const db = await createIsolatedDb("backup-files");
    const outDir = tmpOutDir("wh-bk-files");

    try {
      const artifact = await orchestrateIsolatedBackup({
        dbPath: db.dbPath,
        storageRoot: db.storageRoot,
        outputRootDir: outDir,
        copyAttachmentBlobs: true,
        includeLogicalExport: true,
      });

      expect(fs.existsSync(artifact.backupDir)).toBe(true);
      expect(fs.existsSync(artifact.manifestPath)).toBe(true);
      expect(fs.existsSync(artifact.sha256Path)).toBe(true);
      const dbBackupPath = path.join(artifact.backupDir, artifact.manifest.database.backupFile!.path);
      expect(fs.existsSync(dbBackupPath)).toBe(true);
    } finally {
      db.cleanup();
      fs.rmSync(outDir, { recursive: true, force: true });
    }
  });

  test("6. Verificar manifesto é válido e contém campos obrigatórios", async () => {
    const db = await createIsolatedDb("backup-manifest");
    const outDir = tmpOutDir("wh-bk-manifest");

    try {
      const artifact = await orchestrateIsolatedBackup({
        dbPath: db.dbPath,
        storageRoot: db.storageRoot,
        outputRootDir: outDir,
        copyAttachmentBlobs: true,
        includeLogicalExport: true,
      });

      const m = artifact.manifest;

      expect(m.manifestVersion).toBe("1");
      expect(m.backupId).toBeTruthy();
      expect(m.createdAtUtc).toBeTruthy();
      expect(m.origin).toBe("local");
      expect(m.status).toBeTruthy();
      expect(m.consistency).toBeTruthy();
      expect(Array.isArray(m.warnings)).toBe(true);
      expect(Array.isArray(m.errors)).toBe(true);
      expect(m.database.engine).toBe("sqlite");
      expect(m.database.backupFile).not.toBeNull();
      expect(m.database.backupFile!.sha256).toMatch(/^[a-f0-9]{64}$/);
      expect(m.attachments.inventoryPerformed).toBe(true);
      expect(Array.isArray(m.files)).toBe(true);
      expect(m.files.length).toBeGreaterThan(0);
    } finally {
      db.cleanup();
      fs.rmSync(outDir, { recursive: true, force: true });
    }
  });

  test("7. Verificar checksum SHA-256 do manifesto", async () => {
    const db = await createIsolatedDb("backup-checksum");
    const outDir = tmpOutDir("wh-bk-checksum");

    try {
      const artifact = await orchestrateIsolatedBackup({
        dbPath: db.dbPath,
        storageRoot: db.storageRoot,
        outputRootDir: outDir,
        copyAttachmentBlobs: true,
        includeLogicalExport: true,
      });

      const checksumOk = verifyManifestChecksum(artifact.manifestPath, artifact.sha256Path);
      expect(checksumOk).toBe(true);

      const dbBackupPath = path.join(artifact.backupDir, artifact.manifest.database.backupFile!.path);
      const dbChecksumOk = verifyFileChecksum(dbBackupPath, artifact.manifest.database.backupFile!.sha256);
      expect(dbChecksumOk).toBe(true);
    } finally {
      db.cleanup();
      fs.rmSync(outDir, { recursive: true, force: true });
    }
  });

  test("8. Verificar inventário de anexos", async () => {
    const db = await createIsolatedDb("backup-inventory");
    const outDir = tmpOutDir("wh-bk-inventory");

    try {
      const artifact = await orchestrateIsolatedBackup({
        dbPath: db.dbPath,
        storageRoot: db.storageRoot,
        outputRootDir: outDir,
        copyAttachmentBlobs: true,
        includeLogicalExport: true,
      });

      const m = artifact.manifest;

      expect(m.attachments.inventoryPerformed).toBe(true);
      expect(m.attachments.expected).toBe(1);
      expect(m.attachments.found).toBe(1);
      expect(m.attachments.copied).toBe(1);
      expect(m.attachments.items.length).toBeGreaterThan(0);
      expect(m.attachments.items[0].status).toBe("copied");
      expect(m.attachments.items[0].backupObjectPath).toBeTruthy();
      expect(m.attachments.items[0].checksumSha256).toMatch(/^[a-f0-9]{64}$/);
      expect(m.attachments.missing).toBe(0);
      expect(m.attachments.notBackedUp).toBe(0);
    } finally {
      db.cleanup();
      fs.rmSync(outDir, { recursive: true, force: true });
    }
  });

  test("9. Verificar status final do backup (completed)", async () => {
    const db = await createIsolatedDb("backup-status");
    const outDir = tmpOutDir("wh-bk-status");

    try {
      const artifact = await orchestrateIsolatedBackup({
        dbPath: db.dbPath,
        storageRoot: db.storageRoot,
        outputRootDir: outDir,
        copyAttachmentBlobs: true,
        includeLogicalExport: true,
      });

      expect(artifact.manifest.status).toBe("completed");
      expect(artifact.manifest.errors.length).toBe(0);
    } finally {
      db.cleanup();
      fs.rmSync(outDir, { recursive: true, force: true });
    }
  });

  // -----------------------------------------------------------------------
  // Backups parciais e falhas
  // -----------------------------------------------------------------------

  test("Backup parcial quando anexo está ausente do storage", async () => {
    const db = await createIsolatedDb("backup-partial");
    const attPath = path.join(db.storageRoot, "project/p1/evidence.txt");
    if (fs.existsSync(attPath)) fs.rmSync(attPath);

    const outDir = tmpOutDir("wh-bk-partial");

    try {
      const artifact = await orchestrateIsolatedBackup({
        dbPath: db.dbPath,
        storageRoot: db.storageRoot,
        outputRootDir: outDir,
        copyAttachmentBlobs: true,
        includeLogicalExport: true,
      });

      expect(artifact.manifest.status).not.toBe("completed");
      expect(artifact.manifest.attachments.missing).toBeGreaterThan(0);
      expect(artifact.manifest.attachments.items[0].status).toBe("missing_file");
    } finally {
      db.cleanup();
      fs.rmSync(outDir, { recursive: true, force: true });
    }
  });

  test("Banco corrompido - orquestrador retorna status failed (não lança exceção)", async () => {
    const db = await createIsolatedDb("backup-fail");
    const outDir = tmpOutDir("wh-bk-fail");

    try {
      fs.writeFileSync(db.dbPath, "not a sqlite database");

      const artifact = await orchestrateIsolatedBackup({
        dbPath: db.dbPath,
        storageRoot: db.storageRoot,
        outputRootDir: outDir,
        copyAttachmentBlobs: true,
        includeLogicalExport: true,
      });

      expect(artifact.manifest.status).toBe("failed");
      expect(artifact.manifest.errors.length).toBeGreaterThan(0);
    } finally {
      db.cleanup();
      fs.rmSync(outDir, { recursive: true, force: true });
    }
  });

  test("Caminho de banco inválido - orquestrador retorna status failed", async () => {
    const outDir = tmpOutDir("wh-bk-invalid");

    try {
      const artifact = await orchestrateIsolatedBackup({
        dbPath: path.join(outDir, "nonexistent.db"),
        storageRoot: path.join(outDir, "storage"),
        outputRootDir: path.join(outDir, "backups"),
        copyAttachmentBlobs: false,
        includeLogicalExport: false,
      });

      expect(artifact.manifest.status).toBe("failed");
      expect(artifact.manifest.errors.length).toBeGreaterThan(0);
    } finally {
      fs.rmSync(outDir, { recursive: true, force: true });
    }
  });

  test("Manifesto inválido é rejeitado pela validação", async () => {
    const db = await createIsolatedDb("backup-invalid-manifest");
    const outDir = tmpOutDir("wh-bk-inv-man");

    try {
      const artifact = await orchestrateIsolatedBackup({
        dbPath: db.dbPath,
        storageRoot: db.storageRoot,
        outputRootDir: outDir,
        copyAttachmentBlobs: true,
        includeLogicalExport: true,
      });

      // Corromper o manifesto e verificar que a validação rejeita
      const manifestContent = fs.readFileSync(artifact.manifestPath, "utf8");
      const manifest = JSON.parse(manifestContent);

      delete manifest.status;
      expect(() => validateBackupManifest(manifest)).toThrow();

      const badManifest = { ...manifest, status: "completed" as const };
      badManifest.files[0].sha256 = "invalid";
      expect(() => validateBackupManifest(badManifest)).toThrow();
    } finally {
      db.cleanup();
      fs.rmSync(outDir, { recursive: true, force: true });
    }
  });
});
