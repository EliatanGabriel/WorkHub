/**
 * Política de Retenção de Backups do WorkHub
 * Versão simplificada - operações síncronas apenas
 */

import { safeValidateBackupManifest, type BackupManifest } from "./manifest";
import { readFileSync, readdirSync, rmSync, existsSync, writeFileSync } from "node:fs";
import path from "node:path";
import { join } from "node:path";

export interface RetentionPolicy {
  enabled: boolean;
  retentionDays: number;
  minBackups: number;
  backupDir: string;
}

export interface RetentionAnalysis {
  totalBackups: number;
  eligibleForDeletion: string[];
  toPreserve: string[];
  reasons: Map<string, string>;
  estimatedSpaceFreed: number;
  errors: string[];
}

export function analyzeRetention(policy: RetentionPolicy): RetentionAnalysis {
  const { retentionDays, minBackups, backupDir } = policy;
  const errors: string[] = [];
  const reasons = new Map<string, string>();
  const eligibleForDeletion: string[] = [];
  const toPreserve: string[] = [];
  let estimatedSpaceFreed = 0;

  if (!existsSync(backupDir)) {
    errors.push("Diretório de backups não existe: " + backupDir);
    return { totalBackups: 0, eligibleForDeletion: [], toPreserve: [], reasons, estimatedSpaceFreed: 0, errors };
  }

  let backupDirs: string[];
  try {
    const entries = readdirSync(backupDir, { withFileTypes: true });
    backupDirs = entries.filter((item) => item.isDirectory()).map((item) => join(backupDir, item.name));
  } catch (e) {
    errors.push("Não foi possível listar o diretório: " + (e instanceof Error ? e.message : String(e)));
    return { totalBackups: 0, eligibleForDeletion: [], toPreserve: [], reasons, estimatedSpaceFreed: 0, errors };
  }

  if (backupDirs.length === 0) {
    return { totalBackups: 0, eligibleForDeletion: [], toPreserve: [], reasons, estimatedSpaceFreed: 0, errors };
  }

  let preservedCount = 0;

  for (const backupDir of backupDirs) {
    try {
      const manifestPath = join(backupDir, "manifest.json");

      if (!existsSync(manifestPath)) {
        toPreserve.push(backupDir);
        reasons.set(backupDir, "Sem manifest.json; preservado por segurança");
        preservedCount++;
        continue;
      }

      let manifest: BackupManifest;
      try {
        const content = readFileSync(manifestPath, "utf8");
        const result = safeValidateBackupManifest(JSON.parse(content));
        if (!result.success) {
          toPreserve.push(backupDir);
          reasons.set(backupDir, "Manifest inválido; preservado por segurança");
          preservedCount++;
          continue;
        }
        manifest = result.data;
      } catch {
        toPreserve.push(backupDir);
        reasons.set(backupDir, "Erro ao ler manifest; preservado por segurança");
        preservedCount++;
        continue;
      }

      // Não excluir backups com status 'failed'
      if (manifest.status === "failed") {
        toPreserve.push(backupDir);
        reasons.set(backupDir, "Status 'failed'; preservado para recuperação");
        preservedCount++;
        continue;
      }

      // Verificar data de criação
      const createdAt = new Date(manifest.createdAtUtc);
      const now = new Date();
      const ageInDays = Math.floor((now.getTime() - createdAt.getTime()) / (1000 * 60 * 60 * 24));

      // Se ainda não atingimos o mínimo, preservar
      if (preservedCount < minBackups) {
        toPreserve.push(backupDir);
        reasons.set(backupDir, `Mínimo de ${minBackups} backups preservados; este backup mantido`);
        preservedCount++;
        continue;
      }

      // Verificar se está dentro do período de retenção
      const isWithinRetention = ageInDays <= retentionDays;

      if (isWithinRetention) {
        toPreserve.push(backupDir);
        reasons.set(backupDir, `Com menos de ${retentionDays} dias (${ageInDays} dias); preservado`);
        preservedCount++;
        continue;
      }

      // Fora do período e acima do mínimo, elegível para exclusão
      eligibleForDeletion.push(backupDir);

      // Tentar obter tamanho do manifest
      try {
        const content = readFileSync(path.join(backupDir, "manifest.json"), "utf8");
        const m = JSON.parse(content);
        if (m.database?.backupFile?.sizeBytes) {
          estimatedSpaceFreed += m.database.backupFile.sizeBytes;
        }
      } catch {
        // Ignorar erro ao ler tamanho
      }

      reasons.set(backupDir, `Fora do período (${ageInDays} dias); elegível para exclusão`);
    } catch (err) {
      errors.push(`Erro ao processar ${backupDir}: ${err instanceof Error ? err.message : String(err)}`);
      toPreserve.push(backupDir);
      reasons.set(backupDir, "Erro ao processar; preservado por segurança");
    }
  }

  // Ajustar se não houver backups suficientes
  if (toPreserve.length + eligibleForDeletion.length < minBackups && eligibleForDeletion.length > 0) {
    const toMove = minBackups - toPreserve.length;
    for (let i = 0; i < toMove && i < eligibleForDeletion.length; i++) {
      const dirToMove = eligibleForDeletion.pop();
      if (dirToMove) {
        toPreserve.push(dirToMove);
        reasons.set(dirToMove, `Revertido para atender ao mínimo de ${minBackups} backups`);
      }
    }
  }

  return {
    totalBackups: backupDirs.length,
    eligibleForDeletion,
    toPreserve,
    reasons,
    estimatedSpaceFreed,
    errors,
  };
}

export function executeRetentionDryRun(policy: RetentionPolicy): string {
  const analysis = analyzeRetention(policy);

  const lines: string[] = [];
  lines.push("Política de Retenção (Modo Simulação)");
  lines.push("========================================");
  lines.push(`Backups analisados: ${analysis.totalBackups}`);
  lines.push(`Backups a preservar: ${analysis.toPreserve.length}`);
  lines.push(`Backups elegíveis para exclusão: ${analysis.eligibleForDeletion.length}`);
  lines.push(`Espaço estimado a ser liberado: ${(analysis.estimatedSpaceFreed / 1024 / 1024).toFixed(2)} MB`);
  lines.push("");

  lines.push("--- Backups a preservar ---");
  lines.push(
    analysis.toPreserve.length > 0 ? analysis.toPreserve.map((d) => `  - ${d}`).join("\n") : "  Nenhum"
  );

  lines.push("--- Backups elegíveis para exclusão ---");
  lines.push(
    analysis.eligibleForDeletion.length > 0 ? analysis.eligibleForDeletion.map((d) => `  - ${d}`).join("\n") : "  Nenhum"
  );

  lines.push("--- Motivos ---");
  lines.push(
    analysis.reasons.size > 0 ? Array.from(analysis.reasons.entries()).map(([dir, reason]) => `  ${dir}: ${reason}`).join("\n") : "  Nenhum motivo"
  );

  lines.push("--- Erros ---");
  lines.push(
    analysis.errors.length > 0 ? analysis.errors.map((e) => `  - ${e}`).join("\n") : "  Nenhum erro"
  );

  lines.push("========================================");
  lines.push("Fim do Relatório de Simulação");

  return lines.join("\n");
}

export function executeRetentionCleanup(policy: RetentionPolicy, confirm: "DELETE_BACKUPS" | "dry-run" = "dry-run"): string {
  if (confirm === "dry-run") {
    return executeRetentionDryRun(policy);
  }

  if (!policy.enabled) {
    return "Política de retenção desativada; nenhuma operação realizada.";
  }

  // Lock file síncrono
  const LOCK_FILE = join(process.cwd(), ".retention-lock");
  try {
    if (existsSync(LOCK_FILE)) {
      const lockContent = readFileSync(LOCK_FILE, "utf8");
      const lockTime = Number(lockContent.split("|")[1] || "0");
      const now = Date.now();
      if (now - lockTime > 3600000) {
        writeFileSync(LOCK_FILE, `${process.pid}|${Date.now()}`);
      } else {
        return "Não é possível adquirir lock; outra operação de manutenção está em andamento";
      }
    } else {
      writeFileSync(LOCK_FILE, `${process.pid}|${Date.now()}`);
    }
  } catch {
    return "Não foi possível criar arquivo de lock";
  }

  try {
    const analysis = analyzeRetention(policy);
    const eligible = analysis.eligibleForDeletion;

    if (eligible.length === 0) {
      return "Nenhum backup elegível para exclusão.";
    }

    const deleted: string[] = [];
    const deletionErrors: string[] = [];

    for (const backupDir of eligible) {
      try {
        rmSync(backupDir, { recursive: true, force: true });
        deleted.push(backupDir);
      } catch (err) {
        deletionErrors.push(`Erro ao excluir ${backupDir}: ${err instanceof Error ? err.message : String(err)}`);
      }
    }

    return `Excluído(s): ${deleted.join(", ") || "nenhum"}. Preservado(s): ${analysis.toPreserve.length}. Erros: ${deletionErrors.length > 0 ? deletionErrors.join("; ") : "nenhum"}`;
  } finally {
    try {
      if (existsSync(LOCK_FILE)) rmSync(LOCK_FILE, { recursive: true, force: true });
    } catch {
      // Ignorar erros de limpeza
    }
  }
}

export const defaultRetentionPolicy: RetentionPolicy = {
  enabled: true,
  retentionDays: 30,
  minBackups: 1,
  backupDir: "./backups",
}
