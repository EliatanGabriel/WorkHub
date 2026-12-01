// Use server actions with explicit typing for Vercel Cron

import { NextResponse } from "next/server";
import { db } from "@/lib/db/client";
import { activityLogs } from "@/lib/db/schema";
import { eq } from "drizzle-orm";
import { orchestrateBackup } from "@/lib/backup/orchestrator";
import { getStorageProvider } from "@/lib/storage";
import { analyzeRetention, defaultRetentionPolicy, type RetentionPolicy } from "@/lib/backup/retention";
import { safeValidateBackupManifest, type BackupManifest } from "@/lib/backup/manifest";
import { sha256Buffer } from "@/lib/backup/checksum";
import { utcNowIso, safeBackupId, getAppVersion, getGitCommit } from "@/lib/backup/utils";
import { existsSync, mkdirSync, rmSync, writeFileSync, readFileSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { performance } from "perf_hooks";

// ---------------------------------------------------------------------------
// Helper: validar autenticação do cron
// ---------------------------------------------------------------------------

function validateCronAuth(request: Request, cronSecret: string | null): boolean {
  if (!cronSecret) {
    // Em ambiente de desenvolvimento, permitir sem segredo se não estiver configurado
    return true;
  }

  const authHeader = request.headers.get("authorization") ?? "";
  const match = authHeader.match(/^Bearer\s+(.+)$/i);
  if (!match) return false;
  const secret = match[1];
  return secret === cronSecret;
}

// ---------------------------------------------------------------------------
// Helper: adquirir lock distribuído (baseado em atividade_logs do banco)
// ---------------------------------------------------------------------------

async function acquireDistributedLock(lockName: string = "backup-cron-lock"): Promise<{ acquired: boolean; lockId: string | null }> {
  try {
    // Verificar se já existe lock ativo (nos últimos 1 hora)
    const existingLocks = await db
      .select({ id: activityLogs.id, metadata: activityLogs.metadata })
      .from(activityLogs)
      .where(eq(activityLogs.entityId, lockName))
      .orderBy(activityLogs.createdAt)
      .limit(1);

    if (existingLocks.length > 0 && existingLocks[0].metadata) {
      const metadata = typeof existingLocks[0].metadata === "string" 
        ? JSON.parse(existingLocks[0].metadata) 
        : existingLocks[0].metadata;
      const acquiredAt = metadata?.acquiredAt ?? 0;
      const age = Date.now() - acquiredAt;
      
      if (age < 3600000) {
        // Lock ainda válido (menos de 1 hora)
        return { acquired: false, lockId: existingLocks[0].id };
      }
    }

    // Criar novo lock
    const lockId = `lock-${Date.now()}-${Math.random().toString(36).slice(2)}`;
    
    try {
      await db.insert(activityLogs).values({
        id: lockId,
        userId: "system",
        action: "backup-cron-acquire",
        entityType: "system",
        entityId: lockName,
        metadata: JSON.stringify({ 
          acquiredAt: Date.now(), 
          acquiredBy: "cron-backup" 
        }),
      });
      return { acquired: true, lockId };
    } catch {
      // Lock já existe, retornar falso
      return { acquired: false, lockId };
    }
  } catch (err: unknown) {
    console.error("Error acquiring distributed lock:", err);
    return { acquired: false, lockId: null };
  }
}

// ---------------------------------------------------------------------------
// Helper: liberar lock distribuído
// ---------------------------------------------------------------------------

async function releaseDistributedLock(lockId: string): Promise<void> {
  try {
    await db.delete(activityLogs).where(eq(activityLogs.id, lockId));
  } catch (err: unknown) {
    console.error("Error releasing distributed lock:", err);
  }
}

// ---------------------------------------------------------------------------
// Rota principal do Cron - Vercel Cron Job
// ---------------------------------------------------------------------------

export async function POST(request: Request) {
  // Declarar outputRootDir e lockResult no escopo da função para estar visível em todos os blocos
  let outputRootDir: string = "";
  let lockResult: { acquired: boolean; lockId: string | null } = { acquired: false, lockId: null };

  try {
    // 1. Validar autenticação do cron
    const cronSecret = process.env.CRON_SECRET as string | null;
    if (!validateCronAuth(request, cronSecret)) {
      return NextResponse.json(
        { error: "Não autorizado: credenciais de cron inválidas" },
        { status: 401 }
      );
    }

    // 2. Verificar se backups automáticos estão habilitados
    const recentRetention = await db.select({ value: activityLogs.metadata }).from(activityLogs).where(eq(activityLogs.action, "retention-config")).limit(1);
    const retentionPolicy = recentRetention.length > 0 
      ? (typeof recentRetention[0].value === "string" 
          ? JSON.parse(recentRetention[0].value) 
          : recentRetention[0].value) 
      : {};

    const autoBackupEnabled = (retentionPolicy.enabled ?? true) !== false;
    if (!autoBackupEnabled) {
      return NextResponse.json(
        { error: "Backups automáticos desativados nas configurações" },
        { status: 200 }
      );
    }

    // 3. Adquirir lock distribuído
    lockResult = await acquireDistributedLock();
    if (!lockResult.acquired) {
      return NextResponse.json(
        { error: "Outra execução de backup está em andamento", lockId: lockResult.lockId },
        { status: 409 }
      );
    }

    const startTime = performance.now();
    const executionId = `cron-${Date.now()}-${Math.random().toString(36).slice(2)}`;

    try {
      // 4. Executar backup usando orquestrador existente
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

      // 5. Validar manifest
      const validated = safeValidateBackupManifest(
        await (async () => {
          const fs = await import("node:fs");
          return await fs.promises.readFile(manifestPath, "utf8");
        })()
      );

      if (!validated.success) {
        // Backup inválido - não registrar como completed
        await db.insert(activityLogs).values({
          id: `exec-${executionId}-failed`,
          userId: "system",
          action: "scheduled-backup-failed-manifest",
          entityType: "system",
          entityId: executionId,
          metadata: JSON.stringify({ error: "Manifest inválido", durationMs: backupDuration }),
        });

        rmSync(outputRootDir, { recursive: true, force: true });

        return NextResponse.json(
          { error: "Backup falhou: manifesto inválido", executionId },
          { status: 500 }
        );
      }

      // 6. Archive the backup metadata to Vercel Blob (durable storage)
      const manifestContent = readFileSync(manifestPath, "utf8");
      
      const manifestStoragePath = `${path.basename(outputRootDir)}/manifest.json`;
      
      await provider.save({
        buffer: Buffer.from(manifestContent),
        originalName: "manifest.json",
        mimeType: "application/json",
        folder: "backups",
        storagePath: manifestStoragePath,
        fileName: undefined,
      });

      // Try to read and upload sha256 if it exists
      const sha256PathFull = path.join(path.dirname(manifestPath), "manifest.sha256");
      let sha256StoragePath: string | null = null;
      if (existsSync(sha256PathFull)) {
        const sha256Content = readFileSync(sha256PathFull, "utf8");
        await provider.save({
          buffer: Buffer.from(sha256Content),
          originalName: "manifest.sha256",
          mimeType: "text/plain",
          folder: "backups",
          storagePath: `${path.basename(outputRootDir)}/manifest.sha256`,
          fileName: undefined,
        });
        sha256StoragePath = `${path.basename(outputRootDir)}/manifest.sha256`;
      }

      // 7. Registrar sucesso no histórico
      const backupSize = manifest?.database?.backupFile?.sizeBytes ?? 0;
      const attachmentsProcessed = manifest?.attachments?.inventoryPerformed ?? false ? manifest?.attachments?.found ?? 0 : 0;

      await db.insert(activityLogs).values({
        id: `exec-${executionId}`,
        userId: "system",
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

      // 8. Executar política de retenção APENAS após confirmar backup válido
      const retentionPolicyConfig: RetentionPolicy = {
        enabled: retentionPolicy.enabled ?? true,
        retentionDays: retentionPolicy.retentionDays ?? 30,
        minBackups: retentionPolicy.minBackups ?? 1,
        backupDir: "./backups",
      };

      const retentionResult = analyzeRetention(retentionPolicyConfig);
      
      await db.insert(activityLogs).values({
        id: `exec-${executionId}-retention`,
        userId: "system",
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

      // 9. Retornar resposta de sucesso
      const response = {
        success: true,
        executionId,
        status: manifest.status,
        backupId: manifest.backupId,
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

      rmSync(outputRootDir, { recursive: true, force: true });

      return NextResponse.json(response, { status: 200 });

    } catch (error) {
      const backupDuration = performance.now() - startTime;

      await db.insert(activityLogs).values({
        id: `exec-${executionId}-error`,
        userId: "system",
        action: "scheduled-backup-error",
        entityType: "system",
        entityId: executionId,
        metadata: JSON.stringify({ 
          error: error instanceof Error ? error.message : String(error),
          durationMs: backupDuration,
        }),
      });

      try { rmSync(outputRootDir, { recursive: true, force: true }); } catch {}

      return NextResponse.json(
        { error: error instanceof Error ? error.message : String(error), executionId },
        { status: 500 }
      );
    } finally {
      // Liberar lock distribuído após conclusão
      if (lockResult.lockId) {
        await releaseDistributedLock(lockResult.lockId);
      }
    }
  } catch (error) {
    return NextResponse.json(
      { error: error instanceof Error ? error.message : String(error), executionId: "unknown" },
      { status: 500 }
    );
  }
}

// ---------------------------------------------------------------------------
// GET para status/health check
// ---------------------------------------------------------------------------

export async function GET(request: Request) {
  try {
    const limit = 5;
    const recentExecutions = await db.select()
      .from(activityLogs)
      .where(eq(activityLogs.action, "scheduled-backup-completed"))
      .orderBy(activityLogs.createdAt)
      .limit(limit);

    return NextResponse.json({
      status: "operacional",
      lastExecutions: recentExecutions.map((exec: any) => ({
        id: exec.id,
        status: exec.metadata ? exec.metadata.status : "unknown",
        backupId: exec.metadata ? exec.metadata.backupId : "unknown",
        createdAt: exec.createdAt ? new Date(exec.createdAt * 1000).toISOString() : "unknown",
      })),
    }, { status: 200 });
  } catch (err: unknown) {
    return NextResponse.json(
      { error: "Erro ao consultar status" },
      { status: 500 }
    );
  }
}