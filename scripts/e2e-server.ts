import { execSync, spawn } from "node:child_process";
import { rmSync, mkdirSync } from "node:fs";
import path from "node:path";

const dbPath = path.resolve("./data/e2e.db");
for (const ext of ["", "-shm", "-wal"]) try { rmSync(dbPath + ext); } catch {}
mkdirSync(path.resolve("./data/uploads-e2e"), { recursive: true });
process.env.DATABASE_URL = `file:${dbPath}`;
process.env.STORAGE_PROVIDER = "local";
process.env.WORKHUB_ACCESS_PASSWORD = "";
process.env.RATE_LIMIT_PROVIDER = "memory";
process.env.PORT = process.env.PORT || "3100";
process.env.NEXT_DIST_DIR = ".next-e2e";

execSync("npx drizzle-kit migrate", { stdio: "inherit", env: process.env });
const child = spawn("npx", ["next", "dev", "-p", process.env.PORT, "--hostname", "127.0.0.1"], { stdio: "inherit", env: process.env });
child.on("exit", (code) => process.exit(code ?? 0));
