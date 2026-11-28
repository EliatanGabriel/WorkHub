import { describe, expect, it, beforeEach, afterEach, vi } from "vitest";
import { checkRateLimit, reserveRateLimit, resetRateLimits, setRateLimitProvider, RATE_LIMIT_POLICIES, getTrustedClientIp, maskIp, MemoryRateLimitProvider, UpstashRateLimitProvider } from "@/lib/security/rate-limit";
import { resetEnvCache } from "@/lib/env";

const envBackup = { ...process.env };

beforeEach(async () => {
  process.env = { ...envBackup, NODE_ENV: "test", RATE_LIMIT_PROVIDER: "memory" };
  resetEnvCache();
  setRateLimitProvider(null);
  await resetRateLimits();
});
afterEach(() => { process.env = { ...envBackup }; resetEnvCache(); setRateLimitProvider(null); });

describe("memory rate limit provider", () => {
  it("enforces window, remaining and reset", async () => {
    const p = new MemoryRateLimitProvider();
    const policy = { ...RATE_LIMIT_POLICIES.accessLogin, limit: 2, windowMs: 1000 };
    const a = await p.reserve("k", policy, "r1", 1000); expect(a.ok).toBe(true); expect(a.remaining).toBe(1);
    const b = await p.reserve("k", policy, "r2", 1100); expect(b.ok).toBe(true); expect(b.remaining).toBe(0);
    const c = await p.reserve("k", policy, "r3", 1200); expect(c.ok).toBe(false); expect(c.retryAfterMs).toBe(800);
    const d = await p.reserve("k", policy, "r4", 2001); expect(d.ok).toBe(true);
  });

  it("isolates keys and supports peek", async () => {
    const p = new MemoryRateLimitProvider();
    const policy = { ...RATE_LIMIT_POLICIES.accessLogin, limit: 1, windowMs: 1000 };
    await p.reserve("a", policy, "r1", 1000);
    expect((await p.reserve("b", policy, "r2", 1001)).ok).toBe(true);
    const peek = await p.peek("a", policy, 1002);
    expect(peek.ok).toBe(false);
    expect((await p.peek("b", policy, 1002)).remaining).toBe(0);
  });

  it("releases reservation atomically and blocks double release", async () => {
    const p = new MemoryRateLimitProvider();
    const policy = { ...RATE_LIMIT_POLICIES.accessLogin, limit: 1, windowMs: 1000 };
    const r = await p.reserve("k", policy, "r1", 1000);
    expect(r.ok).toBe(true);
    expect((await p.reserve("k", policy, "r2", 1010)).ok).toBe(false);
    expect(await p.release("k", policy, "r1", 1020)).toMatchObject({ released: true, reason: "released" });
    expect(await p.release("k", policy, "r1", 1030)).toMatchObject({ released: false, reason: "already_released" });
    expect((await p.reserve("k", policy, "r3", 1040)).ok).toBe(true);
  });

  it("does not release nonexistent or expired reservation into new window", async () => {
    const p = new MemoryRateLimitProvider();
    const policy = { ...RATE_LIMIT_POLICIES.accessLogin, limit: 1, windowMs: 1000 };
    await p.reserve("k", policy, "r1", 1000);
    expect(await p.release("k", policy, "missing", 1100)).toMatchObject({ released: false, reason: "not_found" });
    expect(await p.release("k", policy, "r1", 3005)).toMatchObject({ released: false, reason: "expired" });
    // r1 expired in old window; new window should be clean
    expect((await p.reserve("k", policy, "r2", 3006)).ok).toBe(true);
  });
});

describe("client ip", () => {
  it("validates and normalizes trusted headers", () => {
    const h = new Headers({ "x-real-ip": "203.0.113.9" });
    expect(getTrustedClientIp(h, { VERCEL: "1" })).toMatchObject({ ip: "203.0.113.9", trusted: true });
    const h2 = new Headers({ "x-forwarded-for": "198.51.100.1, 10.0.0.1" });
    expect(getTrustedClientIp(h2, { VERCEL: "1" })).toMatchObject({ ip: "198.51.100.1", trusted: true });
  });

  it("rejects invalid/missing and untrusted standard mode", () => {
    expect(getTrustedClientIp(new Headers({ "x-forwarded-for": "not-an-ip" }), { VERCEL: "1" })).toMatchObject({ ip: null, trusted: false, reason: "invalid" });
    expect(getTrustedClientIp(new Headers(), { VERCEL: "1" })).toMatchObject({ ip: null, trusted: false, reason: "missing" });
    expect(getTrustedClientIp(new Headers({ "x-forwarded-for": "[::1]:1234" }), { RATE_LIMIT_TRUST_PROXY_MODE: "standard" })).toMatchObject({ trusted: false, reason: "untrusted_mode" });
    expect(getTrustedClientIp(new Headers({ "x-forwarded-for": "[::1]:1234" }), { RATE_LIMIT_TRUST_PROXY_MODE: "standard", RATE_LIMIT_TRUSTED_PROXY: "1" })).toMatchObject({ ip: "::1", trusted: true });
    expect(getTrustedClientIp(new Headers({ "x-forwarded-for": "203.0.113.1" }), { RATE_LIMIT_TRUST_PROXY_MODE: "none" })).toMatchObject({ trusted: false, reason: "untrusted_mode" });
  });

  it("masks ip for logs", () => {
    expect(maskIp("203.0.113.9")).toBe("203.0.113.0/24");
    expect(maskIp("2001:db8:abcd:1::1")).toContain("/64");
    expect(maskIp(null)).toBe("unknown");
  });
});

describe("upstash provider with injected module", () => {
  it("maps reserve/release responses", async () => {
    const evalFn = vi.fn(async (_s: string, _k: string[], args: (string|number)[]) => {
      const mode = args[3];
      if (mode === "reserve") return [1, 9, 2000, "reserved"];
      if (mode === "release") return [1, 0, 2000, "released"];
      return [1, 9, 2000, "ok"];
    });
    const provider = new UpstashRateLimitProvider({
      url: "https://example.upstash.io",
      token: "token",
      modules: { redis: { Redis: class { eval = evalFn as unknown as <T=unknown>(s:string,k:string[],a:(string|number)[])=>Promise<T>; } as unknown as { new(opts:{url:string;token:string}): { eval: <T=unknown>(s:string,k:string[],a:(string|number)[])=>Promise<T> } } } },
    });
    const policy = { ...RATE_LIMIT_POLICIES.accessLogin, limit: 10, windowMs: 1000 };
    const res = await provider.reserve("ip1", policy, "rid1", 1000);
    expect(res).toMatchObject({ ok: true, remaining: 9, reservationId: "rid1" });
    const rel = await provider.release("ip1", policy, "rid1", 1100);
    expect(rel).toMatchObject({ released: true, reason: "released" });
  });

  it("times out reserve and release", async () => {
    const evalFn = vi.fn(() => new Promise<number[]>((resolve) => setTimeout(() => resolve([1, 1, 1, "ok"] as unknown as number[]), 50)));
    const provider = new UpstashRateLimitProvider({
      url: "https://example.upstash.io",
      token: "token",
      modules: { redis: { Redis: class { eval = evalFn as unknown as <T=unknown>(s:string,k:string[],a:(string|number)[])=>Promise<T>; } as unknown as { new(opts:{url:string;token:string}): { eval: <T=unknown>(s:string,k:string[],a:(string|number)[])=>Promise<T> } } } },
    });
    const policy = { ...RATE_LIMIT_POLICIES.accessLogin, timeoutMs: 1 };
    await expect(provider.reserve("ip1", policy, "r1", 1000)).rejects.toThrow(/timed out/);
    await expect(provider.release("ip1", policy, "r1", 1000)).rejects.toThrow(/timed out/);
  });
});

describe("selection/fail modes", () => {
  it("fails closed in production when provider is memory", async () => {
    (process.env as Record<string,string>).NODE_ENV = "production";
    process.env.RATE_LIMIT_PROVIDER = "memory";
    resetEnvCache(); setRateLimitProvider(null);
    await expect(checkRateLimit("k", RATE_LIMIT_POLICIES.accessLogin, 1000)).resolves.toMatchObject({ ok: false, source: "fallback" });
  });

  it("fails closed when upstash config missing in production", async () => {
    (process.env as Record<string,string>).NODE_ENV = "production";
    process.env.RATE_LIMIT_PROVIDER = "upstash";
    delete process.env.UPSTASH_REDIS_REST_URL;
    delete process.env.UPSTASH_REDIS_REST_TOKEN;
    resetEnvCache(); setRateLimitProvider(null);
    await expect(reserveRateLimit("k", RATE_LIMIT_POLICIES.accessLogin, "r1", 1000)).resolves.toMatchObject({ ok: false, blocked: true, source: "fallback" });
  });

  it("fail-open for open policy on provider error", async () => {
    (process.env as Record<string,string>).NODE_ENV = "production";
    process.env.RATE_LIMIT_PROVIDER = "upstash";
    delete process.env.UPSTASH_REDIS_REST_URL;
    resetEnvCache(); setRateLimitProvider(null);
    const res = await checkRateLimit("k", { ...RATE_LIMIT_POLICIES.accessLogin, failMode: "open" }, 1000);
    expect(res.ok).toBe(true);
    expect(res.source).toBe("fallback");
  });
});
