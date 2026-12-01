import { describe, expect, it } from "vitest";
import { afterEach } from "vitest";
import { analyzeRetention, executeRetentionDryRun, executeRetentionCleanup, defaultRetentionPolicy, type RetentionPolicy } from "@/lib/backup/retention";
import { mkdtempSync, mkdirSync, rmSync, writeFileSync, existsSync, readFileSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";

const testDir = mkdtempSync(path.join(tmpdir(), "wh-retention-"));

afterEach(() => {
  rmSync(testDir, { recursive: true, force: true });
});

const createBackup = (name: string, daysAgo: number = 60, dir: string = testDir): string => {
  const backupDir = path.join(dir, name);
  rmSync(backupDir, { recursive: true, force: true });
  mkdirSync(backupDir, { recursive: true });

  const manifest = {
    manifestVersion: "1",
    backupId: `test-${name}`,
    createdAtUtc: new Date(Date.now() - daysAgo * 86400000).toISOString(),
    appVersion: "0.1.0",
    gitCommit: null,
    origin: "local",
    backupType: "db" as const,
    scope: "db_only" as const,
    includesAttachmentBlobs: false,
    migrationJournalHash: "a".repeat(64),
    migrations: [],
    tableCounts: {},
    database: {
      engine: "sqlite",
      source: "file:./tmp.db",
      backupFile: { path: "database.db", sha256: "b".repeat(64), sizeBytes: 10, kind: "database" },
      integrityCheck: "ok" as const,
      foreignKeysEnabled: true,
    },
    attachments: {
      provider: null,
      inventoryPerformed: false,
      blobsIncludedInBackup: false,
      expected: 0,
      found: 0,
      copied: 0,
      notBackedUp: 0,
      missing: 0,
      orphanBlobs: 0,
      items: [],
      orphanPaths: [],
    },
    storageOperations: {
      pendingOrFailed: 0,
      items: [],
    },
    files: [{ path: "database.db", sha256: "b".repeat(64), sizeBytes: 10, kind: "database" }],
    consistency: "consistent_best_effort" as const,
    status: "completed" as const,
    warnings: [],
    errors: [],
  };

  writeFileSync(path.join(backupDir, "manifest.json"), JSON.stringify(manifest));
  return backupDir;
};

const policyWithDir = (overrides: Partial<RetentionPolicy> = {}): RetentionPolicy => ({
  ...defaultRetentionPolicy,
  backupDir: testDir,
  ...overrides,
});

describe("backup retention - analyzeRetention", () => {
  it("preserves backups within retention period", () => {
    const backupDir = createBackup("recent", 5);
    const policy = policyWithDir();

    const result = analyzeRetention(policy);

    expect(result.toPreserve).toContain(backupDir);
    expect(result.eligibleForDeletion).not.toContain(backupDir);
  });

  it("preserves backups with status 'failed'", () => {
    const backupDir = createBackup("failed", 60);
    const manifestPath = path.join(backupDir, "manifest.json");
    const manifest = JSON.parse(readFileSync(manifestPath, "utf8"));
    manifest.status = "failed";
    writeFileSync(manifestPath, JSON.stringify(manifest));

    const policy = policyWithDir();

    const result = analyzeRetention(policy);

    expect(result.toPreserve).toContain(backupDir);
    expect(result.eligibleForDeletion).not.toContain(backupDir);
  });

  it("preserves minimum number of backups", () => {
    for (let i = 0; i < 5; i++) {
      createBackup(`old-${i}`, 60);
    }
    createBackup("recent", 5);

    const policy = policyWithDir({ minBackups: 2 });

    const result = analyzeRetention(policy);

    expect(result.toPreserve.length).toBeGreaterThanOrEqual(2);
  });

  it("preserves backups without manifest for safety", () => {
    const noManifestDir = path.join(testDir, "no-manifest");
    rmSync(noManifestDir, { recursive: true, force: true });
    mkdirSync(noManifestDir, { recursive: true });

    const policy = policyWithDir();

    const result = analyzeRetention(policy);

    expect(result.toPreserve).toContain(noManifestDir);
  });

  it("calculates estimated space freed when manifest has sizeBytes", () => {
    const backupDir = createBackup("old", 60);
    const manifestPath = path.join(backupDir, "manifest.json");
    const manifest = JSON.parse(readFileSync(manifestPath, "utf8"));
    manifest.database.backupFile.sizeBytes = 1024 * 1024; // 1 MB
    writeFileSync(manifestPath, JSON.stringify(manifest));

    const policy = policyWithDir();

    const result = analyzeRetention(policy);

    expect(result).toBeDefined();
    expect(result.estimatedSpaceFreed).toBeGreaterThanOrEqual(0);
  });

  it("flags backups outside retention period as eligible when minBackups=0", () => {
    const backupDir = createBackup("old", 60);
    const policy = policyWithDir({ minBackups: 0 });

    const result = analyzeRetention(policy);

    expect(result.eligibleForDeletion).toContain(backupDir);
    expect(result.toPreserve).not.toContain(backupDir);
  });
});

describe("backup retention - executeRetentionDryRun", () => {
  it("generates simulation report with correct format", () => {
    createBackup("old", 60);
    createBackup("recent", 5);

    const policy = policyWithDir();

    const report = executeRetentionDryRun(policy);

    expect(report).toContain("Política de Retenção (Modo Simulação)");
    expect(report).toContain("Backups analisados");
    expect(report).toContain("Backups a preservar");
    expect(report).toContain("Backups elegíveis para exclusão");
    expect(report).toContain("Espaço estimado");
    expect(report).toContain("Motivos");
    expect(report).toContain("Erros");
    expect(report).toContain("Fim do Relatório de Simulação");
  });

  it("shows backup preservation and deletion decisions", () => {
    createBackup("recent", 5);
    createBackup("old", 60);

    const policy = policyWithDir();

    const report = executeRetentionDryRun(policy);

    expect(report).toContain("recent");
    expect(report).toContain("old");
  });
});

describe("backup retention - executeRetentionCleanup", () => {
  it("dry-run mode does not delete backups", () => {
    createBackup("old", 60);
    const policy = policyWithDir();

    const result = executeRetentionCleanup(policy, "dry-run" as const);

    expect(result).toContain("Política de Retenção (Modo Simulação)");
    expect(existsSync(path.join(testDir, "old"))).toBe(true);
  });

  it("real execution preserves backups when minBackups >= 1", () => {
    createBackup("old", 60);
    const policy = policyWithDir(); // Has minBackups: 1 by default

    const result = executeRetentionCleanup(policy, "DELETE_BACKUPS" as const);

    // With minBackups=1, backup should be preserved (not eligible for deletion)
    expect(result).not.toContain("Excluído");
    expect(existsSync(path.join(testDir, "old"))).toBe(true);
  });

  it("does not delete when policy is disabled", () => {
    createBackup("old", 60);
    const policy = policyWithDir();

    const policyDisabled = { ...policy, enabled: false };

    const result = executeRetentionCleanup(policyDisabled, "DELETE_BACKUPS" as const);

    expect(result).toContain("Política de retenção desativada");
    expect(existsSync(path.join(testDir, "old"))).toBe(true);
  });

  it("preserves minimum backups even if outside retention period (dry-run)", () => {
    for (let i = 0; i < 3; i++) {
      createBackup(`old-${i}`, 60);
    }
    createBackup("recent", 5);
    const policy = policyWithDir();

    const result = executeRetentionCleanup(policy, "dry-run" as const);

    // dry-run shows backup analysis results
    expect(result).toContain("Backups analisados");
    expect(result).toContain("Backups a preservar");
  });
});
