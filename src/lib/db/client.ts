import { createClient, type Client } from "@libsql/client";
import { drizzle } from "drizzle-orm/libsql";
import * as schema from "./schema";

let client: Client | null = null;

function getClient(): Client {
  if (!client) {
    const url = process.env.DATABASE_URL ?? "file:./data/workhub.db";
    const authToken = process.env.DATABASE_AUTH_TOKEN;
    client = createClient({
      url,
      ...(authToken ? { authToken } : {}),
    });
  }
  return client;
}

export const libsqlClient: Client = new Proxy({} as Client, {
  get(_target, prop) {
    const instance = getClient();
    const value = Reflect.get(instance, prop, instance);
    return typeof value === "function" ? value.bind(instance) : value;
  },
});

let initPromise: Promise<void> | null = null;

export async function ensureDbReady() {
  if (!initPromise) {
    initPromise = getClient().execute("PRAGMA foreign_keys = ON").then(() => undefined).catch((err) => {
      initPromise = null;
      throw err;
    });
  }
  return initPromise;
}

// Compatibility export for existing code/tests; prefer awaiting ensureDbReady().
// Lazy thenable: importing this module must not open the database (e.g. during `next build`).
export const dbReady: PromiseLike<void> = {
  then(onfulfilled, onrejected) {
    return ensureDbReady().then(onfulfilled, onrejected);
  },
};

type Db = ReturnType<typeof drizzle<typeof schema>>;

let database: Db | null = null;

function getDb(): Db {
  if (!database) database = drizzle(getClient(), { schema });
  return database;
}

export const db: Db = new Proxy({} as Db, {
  get(_target, prop) {
    const instance = getDb();
    const value = Reflect.get(instance, prop, instance);
    return typeof value === "function" ? value.bind(instance) : value;
  },
});

export type Database = typeof db;
