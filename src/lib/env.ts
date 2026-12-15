import { z } from "zod";

const serverEnvSchema = z.object({
  DATABASE_URL: z.string().min(1).default("file:./data/workhub.db"),
  DATABASE_AUTH_TOKEN: z.string().optional(),
  STORAGE_PROVIDER: z.enum(["local", "vercel-blob"]).default("local"),
  BLOB_READ_WRITE_TOKEN: z.string().optional(),
  NODE_ENV: z.enum(["development", "test", "production"]).default("development"),
  RATE_LIMIT_PROVIDER: z.enum(["memory", "upstash"]).optional(),
  UPSTASH_REDIS_REST_URL: z.string().optional(),
  UPSTASH_REDIS_REST_TOKEN: z.string().optional(),
  RATE_LIMIT_TRUST_PROXY_MODE: z.enum(["vercel", "standard", "none"]).optional(),
  WORKHUB_ACCESS_PASSWORD: z.string().optional(),
  WORKHUB_DISABLE_AUTH: z.enum(["true", "false"]).optional(),
  WORKHUB_ACCESS_COOKIE_SECRET: z.string().optional(),
  CRON_SECRET: z.string().optional(),
  WEBHOOK_SECRET: z.string().optional(),
});

/**
 * Segredos obrigatórios ausentes em produção (fail-closed).
 * Retorna apenas os NOMES das variáveis (nunca valores).
 */
/** Opt-out explícito do login por senha (deploy pessoal aberto). Nunca usar em deploy público/privado sensível. */
export function isAccessAuthDisabled(env: Record<string, string | undefined> = process.env): boolean {
  return env.WORKHUB_DISABLE_AUTH === "true";
}

export function getMissingProductionSecrets(env: Record<string, string | undefined> = process.env): string[] {
  if (env.NODE_ENV !== "production") return [];
  const required = isAccessAuthDisabled(env)
    ? (["CRON_SECRET"] as const)
    : (["WORKHUB_ACCESS_PASSWORD", "WORKHUB_ACCESS_COOKIE_SECRET", "CRON_SECRET"] as const);
  return required.filter((name) => !env[name]?.trim());
}

export type ServerEnv = z.infer<typeof serverEnvSchema>;

let cached: ServerEnv | null = null;
export function resetEnvCache() { cached = null; }
export function getEnv(): ServerEnv {
  if (cached) return cached;
  const parsed = serverEnvSchema.safeParse(process.env);
  if (!parsed.success) {
    throw new Error(`Invalid environment: ${parsed.error.issues.map((i) => `${i.path.join(".")}: ${i.message}`).join(", ")}`);
  }
  cached = parsed.data;
  return cached;
}

