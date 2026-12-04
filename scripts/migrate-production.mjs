/**
 * Runs Drizzle migrations against the production database during a Vercel
 * production build. Vercel decrypts sensitive env vars for the build step, so
 * this is the only place where the production credentials are available to the
 * repository (they cannot be pulled via the CLI).
 *
 * The runner is intentionally tolerant of schema drift: if a statement was
 * already applied outside the migration journal (e.g. via `db:push`), the
 * "duplicate column" / "no such column" error is ignored and the migration is
 * still recorded. This keeps the journal aligned with the real schema instead
 * of blocking the build forever.
 *
 * It is limited to production builds: preview deployments must never migrate
 * the production database.
 */
import fs from "node:fs";
import path from "node:path";
import crypto from "node:crypto";
import { createClient } from "@libsql/client";

const vercelEnv = process.env.VERCEL_ENV;

if (vercelEnv !== "production") {
  console.log(`[migrate] skipped (VERCEL_ENV=${vercelEnv ?? "unset"})`);
  process.exit(0);
}

const url = process.env.DATABASE_URL ?? process.env.TURSO_DATABASE_URL;
const authToken = process.env.DATABASE_AUTH_TOKEN ?? process.env.TURSO_AUTH_TOKEN;

if (!url) {
  console.error("[migrate] DATABASE_URL is not set; cannot migrate production database");
  process.exit(1);
}

const IGNORABLE_ERRORS = [/duplicate column name/i, /no such column/i];

const client = createClient({ url, ...(authToken ? { authToken } : {}) });

function sha256(value) {
  return crypto.createHash("sha256").update(value).digest("hex");
}

async function ensureMigrationsTable() {
  await client.execute(`
    CREATE TABLE IF NOT EXISTS "__drizzle_migrations" (
      id SERIAL PRIMARY KEY,
      hash text NOT NULL,
      created_at numeric
    )
  `);
}

async function main() {
  await ensureMigrationsTable();

  const journal = JSON.parse(fs.readFileSync(path.resolve("drizzle/meta/_journal.json"), "utf8"));
  const applied = await client.execute("SELECT created_at FROM __drizzle_migrations");
  const lastApplied = applied.rows.reduce((max, row) => {
    const value = Number(row.created_at);
    return Number.isFinite(value) && value > max ? value : max;
  }, 0);

  const pending = journal.entries
    .filter((entry) => entry.when > lastApplied)
    .sort((a, b) => a.when - b.when);

  if (pending.length === 0) {
    console.log("[migrate] no pending migrations");
    return;
  }

  for (const entry of pending) {
    const file = path.resolve("drizzle", `${entry.tag}.sql`);
    const sql = fs.readFileSync(file, "utf8");
    const statements = sql
      .split("--> statement-breakpoint")
      .map((statement) => statement.trim())
      .filter(Boolean);

    for (const statement of statements) {
      try {
        await client.execute(statement);
      } catch (error) {
        const message = error instanceof Error ? error.message : String(error);
        if (IGNORABLE_ERRORS.some((pattern) => pattern.test(message))) {
          console.warn(`[migrate] ${entry.tag}: skipping already-applied statement (${message.split("\n")[0]})`);
          continue;
        }
        throw error;
      }
    }

    await client.execute({
      sql: 'INSERT INTO "__drizzle_migrations" (hash, created_at) VALUES (?, ?)',
      args: [sha256(sql), entry.when],
    });
    console.log(`[migrate] applied ${entry.tag}`);
  }
}

try {
  console.log("[migrate] applying migrations to production database...");
  await main();
  console.log("[migrate] production migrations applied successfully");
} catch (error) {
  console.error("[migrate] production migration failed:", error);
  process.exitCode = 1;
} finally {
  client.close();
}
