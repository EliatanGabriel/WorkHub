#!/usr/bin/env tsx
import path from "node:path";
import { existsSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { orchestrateBackup } from "../src/lib/backup/orchestrator";
import { LocalStorageProvider } from "../src/lib/storage/local";

function argValue(name: string): string | undefined {
  const prefix = `--${name}=`;
  return process.argv.find((a) => a.startsWith(prefix))?.slice(prefix.length);
}
function hasFlag(name: string): boolean {
  return process.argv.includes(`--${name}`);
}

// Lock file para prevenir execução simultânea
const LOCK_FILE = path.join(process.cwd(), ".backup-lock");

async function acquireLock(): Promise<boolean> {
  // Se já houver um arquivo de lock, verificar se o processo ainda está vivo
  if (existsSync(LOCK_FILE)) {
    // Ler conteúdo do arquivo de lock
    let lockContent: string;
    try {
      lockContent = readFileSync(LOCK_FILE, "utf8");
    } catch {
      // Arquivo corrompido ou inexistente tratado como sem lock
      lockContent = "";
    }
    const parts = lockContent.split("|");
    const storedPid = Number(parts[0]);
    const storedTimestamp = Number(parts[1]);
    const now = Date.now();
    
    if (storedPid > 0 && storedTimestamp > 0 && now - storedTimestamp < 3600000) {
      // Processo ainda vivo, impedir backup simultâneo
      console.error(`Backup already in progress (PID: ${storedPid}). Use --force to override.`);
      return false;
    }
  }
  
  // Gravar novo lock com PID e timestamp
  const pid = process.pid;
  const timestamp = Date.now();
  try {
    writeFileSync(LOCK_FILE, `${pid}|${timestamp}`);
  } catch (e) {
    console.error("Could not create lock file:", e);
    return false;
  }
  
  return true;
}

async function releaseLock(): Promise<void> {
  try {
    rmSync(LOCK_FILE, { force: true });
  } catch {
    // Ignorar erro se o arquivo já não existir
  }
}

async function main() {
  // Adquirir lock antes de iniciar o backup
  const lockAcquired = await acquireLock();
  if (!lockAcquired) {
    process.exit(1);
  }
  
  try {
    const originArg = argValue("origin") ?? "local";
    if (originArg !== "local" && originArg !== "turso") throw new Error("Invalid --origin; use local or turso");
    const databaseUrl = argValue("database-url") ?? process.env.DATABASE_URL ?? "file:./data/workhub.db";
    const outRoot = path.resolve(argValue("out") ?? process.argv[2] ?? "./backups");
    const storageRoot = argValue("storage-root");
    const provider = storageRoot ? new LocalStorageProvider(path.resolve(storageRoot)) : undefined;
    const res = await orchestrateBackup({
      databaseUrl,
      origin: originArg,
      outputRootDir: outRoot,
      provider,
      includeLogicalExport: !hasFlag("no-export"),
      copyAttachmentBlobs: hasFlag("copy-blobs"),
      allowPersonalDbSource: hasFlag("allow-personal-db-source"),
    });
    console.log(JSON.stringify({
      manifestPath: res.manifestPath,
      backupId: res.manifest.backupId,
      status: res.manifest.status,
      consistency: res.manifest.consistency,
      warnings: res.manifest.warnings,
    }, null, 2));
  } finally {
    // Liberar lock ao finalizar
    await releaseLock();
  }
}

main().catch((e) => { console.error(e instanceof Error ? e.message : String(e)); process.exit(1); });