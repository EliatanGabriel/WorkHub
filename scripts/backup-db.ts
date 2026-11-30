#!/usr/bin/env tsx
import path from "node:path";
import { orchestrateBackup } from "../src/lib/backup/orchestrator";
import { LocalStorageProvider } from "../src/lib/storage/local";

function argValue(name: string): string | undefined {
  const prefix = `--${name}=`;
  return process.argv.find((a) => a.startsWith(prefix))?.slice(prefix.length);
}
function hasFlag(name: string): boolean {
  return process.argv.includes(`--${name}`);
}

async function main() {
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
}

main().catch((e) => { console.error(e instanceof Error ? e.message : String(e)); process.exit(1); });
