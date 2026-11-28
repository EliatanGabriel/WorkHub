import { getEnv } from "@/lib/env";
import { MemoryRateLimitProvider } from "./memory";
import { UpstashRateLimitProvider, loadUpstashModules } from "./distributed-upstash";
import type { RateLimitPolicy, RateLimitProvider, RateLimitReleaseResult, RateLimitReservation, RateLimitResult } from "./types";

export * from "./types";
export * from "./policies";
export * from "./client-ip";
export { MemoryRateLimitProvider } from "./memory";
export { UpstashRateLimitProvider } from "./distributed-upstash";

let provider: RateLimitProvider | null = null;
let providerPromise: Promise<RateLimitProvider> | null = null;

function log(event: string, data: Record<string, unknown>) {
  console.warn(JSON.stringify({ event, ...data }));
}

async function createProvider(): Promise<RateLimitProvider> {
  const env = getEnv();
  const requested = (process.env.RATE_LIMIT_PROVIDER ?? (env.NODE_ENV === "production" ? "upstash" : "memory")).toLowerCase();

  if (env.NODE_ENV === "production" && requested !== "upstash") {
    throw new Error("RATE_LIMIT_PROVIDER=upstash is required in production");
  }

  if (requested === "memory") {
    return new MemoryRateLimitProvider();
  }

  if (requested === "upstash") {
    const url = process.env.UPSTASH_REDIS_REST_URL;
    const token = process.env.UPSTASH_REDIS_REST_TOKEN;
    if (!url || !token) {
      throw new Error("UPSTASH_REDIS_REST_URL and UPSTASH_REDIS_REST_TOKEN are required when RATE_LIMIT_PROVIDER=upstash");
    }
    const modules = await loadUpstashModules();
    return new UpstashRateLimitProvider({ url, token, modules });
  }

  throw new Error(`Unsupported RATE_LIMIT_PROVIDER: ${requested}`);
}

export async function getRateLimitProvider(): Promise<RateLimitProvider> {
  if (provider) return provider;
  if (!providerPromise) {
    providerPromise = createProvider().then((p) => { provider = p; return p; }).catch((err) => {
      providerPromise = null;
      throw err;
    });
  }
  return providerPromise;
}

export function setRateLimitProvider(next: RateLimitProvider | null) {
  provider = next;
  providerPromise = null;
}

export async function resetRateLimits() {
  if (provider?.reset) await provider.reset();
}

function fallbackReservation(policy: RateLimitPolicy, nowMs: number): RateLimitReservation {
  if (policy.failMode === "closed") {
    log("rate_limit_provider_unavailable", { policy: policy.name });
    return { ok: false, blocked: true, reservationId: null, limit: policy.limit, remaining: 0, resetAt: nowMs + policy.windowMs, retryAfterMs: policy.windowMs, source: "fallback", policy: policy.name };
  }
  return { ok: true, blocked: false, reservationId: "fallback", limit: policy.limit, remaining: policy.limit, resetAt: nowMs + policy.windowMs, retryAfterMs: 0, source: "fallback", policy: policy.name };
}

export async function reserveRateLimit(key: string, policy: RateLimitPolicy, reservationId = crypto.randomUUID(), nowMs = Date.now()): Promise<RateLimitReservation> {
  try {
    const p = await getRateLimitProvider();
    if (!p.reserve) throw new Error("provider does not support reserve");
    const res = await p.reserve(key, policy, reservationId, nowMs);
    if (res.blocked) log("rate_limit_blocked", { policy: policy.name, remaining: res.remaining, resetAt: res.resetAt, source: res.source });
    return res;
  } catch (err) {
    const message = err instanceof Error ? err.message : String(err);
    log("rate_limit_provider_error", { policy: policy.name, failMode: policy.failMode, message: message.slice(0, 200), op: "reserve" });
    return fallbackReservation(policy, nowMs);
  }
}

export async function releaseRateLimit(key: string, policy: RateLimitPolicy, reservationId: string, nowMs = Date.now()): Promise<RateLimitReleaseResult> {
  try {
    const p = await getRateLimitProvider();
    if (!p.release) return { released: false, reason: "unsupported" };
    const res = await p.release(key, policy, reservationId, nowMs);
    if (!res.released) log("rate_limit_release_failed", { policy: policy.name, reason: res.reason });
    return res;
  } catch (err) {
    const message = err instanceof Error ? err.message : String(err);
    log("rate_limit_provider_error", { policy: policy.name, failMode: policy.failMode, message: message.slice(0, 200), op: "release" });
    return { released: false, reason: "error" };
  }
}

export async function checkRateLimit(key: string, policy: RateLimitPolicy, nowMs = Date.now()): Promise<RateLimitResult> {
  const res = await reserveRateLimit(key, policy, crypto.randomUUID(), nowMs);
  return { ok: res.ok, blocked: res.blocked, limit: res.limit, remaining: res.remaining, resetAt: res.resetAt, retryAfterMs: res.retryAfterMs, source: res.source, policy: res.policy };
}

export async function peekRateLimit(key: string, policy: RateLimitPolicy, nowMs = Date.now()): Promise<RateLimitResult> {
  try {
    const p = await getRateLimitProvider();
    if ("peek" in p && typeof (p as { peek?: unknown }).peek === "function") {
      return await (p as unknown as { peek: (k: string, pol: RateLimitPolicy, n?: number) => Promise<RateLimitResult> }).peek(key, policy, nowMs);
    }
    return { ok: true, blocked: false, limit: policy.limit, remaining: policy.limit, resetAt: nowMs + policy.windowMs, retryAfterMs: 0, source: "fallback", policy: policy.name };
  } catch (err) {
    const message = err instanceof Error ? err.message : String(err);
    log("rate_limit_provider_error", { policy: policy.name, failMode: policy.failMode, message: message.slice(0, 200), op: "peek" });
    if (policy.failMode === "closed") {
      log("rate_limit_provider_unavailable", { policy: policy.name });
      return { ok: false, blocked: true, limit: policy.limit, remaining: 0, resetAt: nowMs + policy.windowMs, retryAfterMs: policy.windowMs, source: "fallback", policy: policy.name };
    }
    return { ok: true, blocked: false, limit: policy.limit, remaining: policy.limit, resetAt: nowMs + policy.windowMs, retryAfterMs: 0, source: "fallback", policy: policy.name };
  }
}
