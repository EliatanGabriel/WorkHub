import path from "node:path";
import { mkdirSync, writeFileSync } from "node:fs";
import { orchestrateBackup } from "./orchestrator";
import { planRestoreFromManifest } from "./restore-planner";
import { LocalStorageProvider } from "@/lib/storage/local";

function arg(name: string): string | undefined {
  const p = `--${name}=`;
  return process.argv.find((a) => a.startsWith(p))?.slice(p.length);
}
function has(name: string) { return process.argv.includes(`--${name}`); }

async function main() {
  const cmd = process.argv[2];
  if (cmd === "backup") {
    const origin = (arg("origin") ?? "local") as "local" | "turso";
    const databaseUrl = arg("database-url") ?? process.env.DATABASE_URL;
    const out = path.resolve(arg("out") ?? "./backups");
    const storageRoot = arg("storage-root");
    const provider = storageRoot ? new LocalStorageProvider(path.resolve(storageRoot)) : null;
    const res = await orchestrateBackup({
      databaseUrl,
      origin,
      outputRootDir: out,
      provider,
      includeLogicalExport: !has("no-export"),
      copyAttachmentBlobs: has("copy-blobs"),
    });
    console.log(JSON.stringify({ manifestPath: res.manifestPath, status: res.manifest.status, consistency: res.manifest.consistency }));
    return;
  }
  if (cmd === "plan-restore") {
    const manifestPath = arg("manifest");
    if (!manifestPath) throw new Error("--manifest is required");
    const plan = await planRestoreFromManifest({ manifestPath: path.resolve(manifestPath) });
    const out = arg("out");
    if (out) { mkdirSync(path.dirname(path.resolve(out)), { recursive: true }); writeFileSync(path.resolve(out), JSON.stringify(plan, null, 2)); }
    console.log(JSON.stringify({ recoverability: plan.recoverability, checks: plan.checks.length, missingFiles: plan.missingFiles.length, missingAttachments: plan.missingAttachments.length }));
    return;
  }
  console.error("Usage: tsx src/lib/backup/cli.ts <backup|plan-restore> ...");
  process.exit(1);
}

main().catch((e) => { console.error(e instanceof Error ? e.message : String(e)); process.exit(1); });
