import { execSync } from "node:child_process";
import { existsSync, mkdirSync, rmSync } from "node:fs";
import path from "node:path";

export function freshTestDb(name: string) {
  const dbPath = path.resolve(`./data/test-${name}.db`);
  for (const ext of ["", "-shm", "-wal"]) if (existsSync(dbPath + ext)) rmSync(dbPath + ext);
  mkdirSync(path.resolve("./data"), { recursive: true });
  process.env.DATABASE_URL = `file:${dbPath}`;
  process.env.STORAGE_PROVIDER = "local";
  delete process.env.WORKHUB_ACCESS_PASSWORD;
  execSync("npx drizzle-kit migrate", { stdio: "pipe", env: { ...process.env, DATABASE_URL: `file:${dbPath}` } });
  return dbPath;
}

export async function resetModules() {
  const { setStorageProvider } = await import("@/lib/storage");
  setStorageProvider(null);
  const { dbReady } = await import("@/lib/db/client");
  await dbReady;
}
