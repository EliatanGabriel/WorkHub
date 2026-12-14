import { db } from "@/lib/db/client";
import { activityLogs } from "@/lib/db/schema";
import { desc, eq } from "drizzle-orm";
import { orchestrateBackup } from "@/lib/backup/orchestrator";
import { getStorageProvider } from "@/lib/storage";
import { analyzeRetention, type RetentionPolicy } from "@/lib/backup/retention";
import { safeValidateBackupManifest } from "@/lib/backup/manifest";
import { existsSync, mkdirSync, rmSync, readFileSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { performance } from "perf_hooks";

export type ScheduledBackupResult =
  | {
      status: "completed";
      executionId: string;
      backupId?: string;
      manifestStatus?: string;
      consistency?: string;
      manifestPath: string;
      sha256Path: string | null;
      durationMs: number;
      warnings?: unknown;
      errors?: unknown;
      retention: { totalBackups: number; eligibleForDeletion: number; toPreserve: number };
    }
  | { status: "disabled"; executionId: string }
  | { status: "locked"; executionId: string; lockId: string | null }
  | { status: "failed"; executionId: string; error: string };

function parseMetadata(value: unknown): Record<string, unknown> {
  if (typeof value === "string") {
    try {
      const parsed = JSON.parse(value) as unknown;
      return parsed && typeof parsed === "object" && !Array.isArray(parsed) ? (parsed as Record<string, unknown>) : {};
    } catch {
      return {};
    }
  }
  return value && typeof value === "object" && !Array.isArray(value) ? (value as Record<string, unknown>) : {};
}

async function acquireDistributedLock(lockName = "backup-cron-lock"): Promise<{ acquired: boolean; lockId: string | null }> {
  try {
    const existingLocks = await db
      .select({ id: activityLogs.id, metadata: activityLogs.metadata })
      .from(activityLogs)
      .where(eq(activityLogs.entityId, lockName))
      .orderBy(desc(activityLogs.createdAt))
      .limit(1);

    if (existingLocks.length > 0 && existingLocks[0].metadata) {
      const metadata = parseMetadata(existingLocks[0].metadata);
      const acquiredAt = typeof metadata.acquiredAt === "number" ? metadata.acquiredAt : 0;
      if (acquiredAt && Date.now() - acquiredAt < 3_600_000) {
        return { acquired: false, lockId: existingLocks[0].id };
      }
    }

    const lockId = `lock-${Date.now()}-${Math.random().toString(36).slice(2)}`;
    try {
      await db.insert(activityLogs).values({
        id: lockId,
        userId: null,
        action: "backup-cron-acquire",
        entityType: "system",
        entityId: lockName,
        metadata: JSON.stringify({ acquiredAt: Date.now(), acquiredBy: "cron-backup" }),
      });
      return { acquired: true, lockId };
    } catch {
      return { acquired: false, lockId };
    }
  } catch (err: unknown) {
    console.error("[backup] erro ao adquirir lock:", err);
    return { acquired: false, lockId: null };
  }
}

async function releaseDistributedLock(lockId: string): Promise<void> {
  try {
    await db.delete(activityLogs).where(eq(activityLogs.id, lockId));
  } catch (err: unknown) {
    console.error("[backup] erro ao liberar lock:", err);
  }
}

/**
 * Executa um backup agendado/manual completo e só reporta sucesso após
 * gerar e validar o manifesto. Autenticação é responsabilidade do chamador
 * (rota cron via CRON_SECRET; action manual via assertAccess).
 */
export async function executeScheduledBackup(): Promise<ScheduledBackupResult> {
  const executionId = `cron-${Date.now()}-${Math.random().toString(36).slice(2)}`;
  let outputRootDir = "";
  let lockResult: { acquired: boolean; lockId: string | null } = { acquired: false, lockId: null };
  const startTime = performance.now();

  try {
    const recentRetention = await db.select({ value: activityLogs.metadata }).from(activityLogs).where(eq(activityLogs.action, "retention-config")).limit(1);
    const retentionPolicy = recentRetention.length > 0 ? parseMetadata(recentRetention[0].value) : {};
    const autoBackupEnabled = retentionPolicy.enabled !== false;
    if (!autoBackupEnabled) {
      return { status: "disabled", executionId };
    }

    lockResult = await acquireDistributedLock();
    if (!lockResult.acquired) {
      return { status: "locked", executionId, lockId: lockResult.lockId };
    }

    try {
      outputRootDir = path.join(tmpdir(), `cron-backup-${Date.now()}`);
      mkdirSync(outputRootDir, { recursive: true });

      const provider = getStorageProvider();
      const opts = {
        databaseUrl: process.env.DATABASE_URL ?? "file:./data/workhub.db",
        origin: "local" as const,
        outputRootDir,
        provider,
        includeLogicalExport: true,
        copyAttachmentBlobs: true,
        allowPersonalDbSource: false,
        backupId: executionId,
      } as const;

      const { manifestPath, manifest } = await orchestrateBackup(opts);
      const backupDuration = performance.now() - startTime;

      const manifestRaw = readFileSync(manifestPath, "utf8");
      let validated: ReturnType<typeof safeValidateBackupManifest>;
      try {
        validated = safeValidateBackupManifest(JSON.parse(manifestRaw));
      } catch {
        validated = safeValidateBackupManifest(null);
      }
      if (!validated.success) {
        await db.insert(activityLogs).values({
          id: `exec-${executionId}-failed`,
          userId: null,
          action: "scheduled-backup-failed-manifest",
          entityType: "system",
          entityId: executionId,
          metadata: JSON.stringify({ error: "Manifest inválido", durationMs: backupDuration }),
        });
        return { status: "failed", executionId, error: "Backup falhou: manifesto inválido" };
      }

      const manifestStoragePath = `backups/${path.basename(outputRootDir)}/manifest.json`;
      await provider.save({
        buffer: Buffer.from(manifestRaw),
        originalName: "manifest.json",
        mimeType: "application/json",
        folder: "backups",
        storagePath: manifestStoragePath,
        fileName: "manifest.json",
      });

      const sha256PathFull = path.join(path.dirname(manifestPath), "manifest.sha256");
      let sha256StoragePath: string | null = null;
      if (existsSync(sha256PathFull)) {
        const sha256Content = readFileSync(sha256PathFull, "utf8");
        await provider.save({
          buffer: Buffer.from(sha256Content),
          originalName: "manifest.sha256",
          mimeType: "text/plain",
          folder: "backups",
          storagePath: `backups/${path.basename(outputRootDir)}/manifest.sha256`,
          fileName: "manifest.sha256",
        });
        sha256StoragePath = `backups/${path.basename(outputRootDir)}/manifest.sha256`;
      }

      const backupSize = manifest?.database?.backupFile?.sizeBytes ?? 0;
      const attachmentsProcessed = manifest?.attachments?.inventoryPerformed ? (manifest?.attachments?.found ?? 0) : 0;

      await db.insert(activityLogs).values({
        id: `exec-${executionId}`,
        userId: null,
        action: "scheduled-backup-completed",
        entityType: "system",
        entityId: executionId,
        metadata: JSON.stringify({
          status: manifest.status,
          consistency: manifest.consistency,
          backupType: manifest.backupType,
          backupId: manifest.backupId,
          createdAtUtc: manifest.createdAtUtc,
          databaseEngine: manifest.database?.engine,
          backupSizeBytes: backupSize,
          attachmentsProcessed,
          manifestPath: manifestStoragePath,
          sha256Path: sha256StoragePath,
          durationMs: backupDuration,
        }),
      });

      const retentionPolicyConfig: RetentionPolicy = {
        enabled: retentionPolicy.enabled !== false,
        retentionDays: typeof retentionPolicy.retentionDays === "number" ? retentionPolicy.retentionDays : 30,
        minBackups: typeof retentionPolicy.minBackups === "number" ? retentionPolicy.minBackups : 1,
        backupDir: "./backups",
      };
      const retentionResult = analyzeRetention(retentionPolicyConfig);

      await db.insert(activityLogs).values({
        id: `exec-${executionId}-retention`,
        userId: null,
        action: "retention-analysis",
        entityType: "system",
        entityId: executionId,
        metadata: JSON.stringify({
          totalBackups: retentionResult.totalBackups,
          eligibleForDeletion: retentionResult.eligibleForDeletion.length,
          toPreserve: retentionResult.toPreserve.length,
          estimatedSpaceFreed: retentionResult.estimatedSpaceFreed,
          errors: retentionResult.errors,
        }),
      });

      return {
        status: "completed",
        executionId,
        backupId: manifest.backupId,
        manifestStatus: manifest.status,
        consistency: manifest.consistency,
        manifestPath: manifestStoragePath,
        sha256Path: sha256StoragePath,
        durationMs: Math.round(backupDuration),
        warnings: manifest.warnings,
        errors: manifest.errors,
        retention: {
          totalBackups: retentionResult.totalBackups,
          eligibleForDeletion: retentionResult.eligibleForDeletion.length,
          toPreserve: retentionResult.toPreserve.length,
        },
      };
    } catch (error) {
      const message = error instanceof Error ? error.message : String(error);
      console.error("[backup] execução falhou", { executionId, message });
      await db.insert(activityLogs).values({
        id: `exec-${executionId}-error`,
        userId: null,
        action: "scheduled-backup-error",
        entityType: "system",
        entityId: executionId,
        metadata: JSON.stringify({ error: message, durationMs: performance.now() - startTime }),
      }).catch(() => undefined);
      return { status: "failed", executionId, error: message };
    } finally {
      if (outputRootDir) {
        try { rmSync(outputRootDir, { recursive: true, force: true }); } catch { /* ignore */ }
      }
      if (lockResult.lockId) {
        await releaseDistributedLock(lockResult.lockId);
      }
    }
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);
    console.error("[backup] erro inesperado", { executionId, message });
    return { status: "failed", executionId, error: message };
  }
}
