import { createClient } from "@libsql/client";
import { drizzle } from "drizzle-orm/libsql";
import * as schema from "./schema";

const url = process.env.DATABASE_URL ?? "file:./data/workhub.db";
const authToken = process.env.DATABASE_AUTH_TOKEN;

export const libsqlClient = createClient({
  url,
  ...(authToken ? { authToken } : {}),
});

let initPromise: Promise<void> | null = null;

export async function ensureDbReady() {
  if (!initPromise) {
    initPromise = libsqlClient.execute("PRAGMA foreign_keys = ON").then(() => undefined).catch((err) => {
      initPromise = null;
      throw err;
    });
  }
  return initPromise;
}

// Compatibility export for existing code/tests; prefer awaiting ensureDbReady().
export const dbReady = ensureDbReady();

export const db = drizzle(libsqlClient, { schema });

export type Database = typeof db;
