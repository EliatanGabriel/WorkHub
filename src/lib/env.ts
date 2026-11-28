import { z } from "zod";

const serverEnvSchema = z.object({
  DATABASE_URL: z.string().min(1).default("file:./data/workhub.db"),
  DATABASE_AUTH_TOKEN: z.string().optional(),
  STORAGE_PROVIDER: z.enum(["local", "vercel-blob"]).default("local"),
  BLOB_READ_WRITE_TOKEN: z.string().optional(),
  WORKHUB_ACCESS_PASSWORD: z.string().optional(),
  WORKHUB_ACCESS_COOKIE_SECRET: z.string().optional(),
  NODE_ENV: z.enum(["development", "test", "production"]).default("development"),
  RATE_LIMIT_PROVIDER: z.enum(["memory", "upstash"]).optional(),
  UPSTASH_REDIS_REST_URL: z.string().optional(),
  UPSTASH_REDIS_REST_TOKEN: z.string().optional(),
  RATE_LIMIT_TRUST_PROXY_MODE: z.enum(["vercel", "standard", "none"]).optional(),
});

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

export function isAccessProtectionEnabled() {
  const env = getEnv();
  return !!env.WORKHUB_ACCESS_PASSWORD;
}
