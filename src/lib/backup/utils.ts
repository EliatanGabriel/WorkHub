import { execFileSync } from "node:child_process";
import { existsSync, readFileSync } from "node:fs";
import path from "node:path";

export function utcNowIso(): string {
  return new Date().toISOString();
}

export function safeBackupId(now = new Date()): string {
  const stamp = now.toISOString().replace(/[:.]/g, "-");
  const rand = Math.random().toString(36).slice(2, 10);
  return `workhub-backup-${stamp}-${rand}`;
}

export function getAppVersion(cwd = process.cwd()): string | null {
  try {
    const pkg = JSON.parse(readFileSync(path.join(cwd, "package.json"), "utf8")) as { version?: string };
    return typeof pkg.version === "string" ? pkg.version : null;
  } catch {
    return null;
  }
}

export function getGitCommit(cwd = process.cwd()): string | null {
  try {
    const out = execFileSync("git", ["rev-parse", "HEAD"], { cwd, stdio: ["ignore", "pipe", "ignore"], encoding: "utf8" }).trim();
    return /^[a-f0-9]{40}$/.test(out) ? out : null;
  } catch {
    return null;
  }
}

export function resolveDatabasePath(databaseUrl: string | undefined): string | null {
  const url = databaseUrl ?? "file:./data/workhub.db";
  if (!url.startsWith("file:")) return null;
  const raw = url.replace(/^file:/, "");
  return path.resolve(raw);
}

export function isPersonalDbPath(dbPath: string, cwd = process.cwd()): boolean {
  const personal = path.resolve(cwd, "data", "workhub.db");
  return path.resolve(dbPath) === personal;
}

export function assertNotPersonalDb(dbPath: string, cwd = process.cwd(), operation = "operation"): void {
  if (isPersonalDbPath(dbPath, cwd)) {
    throw new Error(`Blocked: ${operation} targeting personal database ${path.resolve(cwd, "data", "workhub.db")} is not allowed in this phase.`);
  }
}

export function ensurePathExists(label: string, p: string): void {
  if (!existsSync(p)) throw new Error(`${label} not found: ${p}`);
}

export function redactSensitive(value: unknown): unknown {
  if (typeof value === "string") {
    if (/token|secret|password|cookie|authorization/i.test(value)) return "[REDACTED]";
    return value;
  }
  if (Array.isArray(value)) return value.map(redactSensitive);
  if (value && typeof value === "object") {
    const out: Record<string, unknown> = {};
    for (const [k, v] of Object.entries(value as Record<string, unknown>)) {
      if (/token|secret|password|cookie|authorization|auth_token/i.test(k)) out[k] = "[REDACTED]";
      else out[k] = redactSensitive(v);
    }
    return out;
  }
  return value;
}
