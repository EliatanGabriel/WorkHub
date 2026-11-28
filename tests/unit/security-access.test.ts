import { describe, expect, it, beforeEach, afterEach } from "vitest";
import { signAccessToken, verifyAccessCookie, verifyAccessPassword, assertAccessCookie } from "@/lib/security/access";
import { ACCESS_COOKIE_MAX_AGE_SECONDS, ACCESS_TOKEN_VERSION, verifyAccessCookieValue, signAccessToken as signCore, getAccessConfigFromEnv, isProductionMisconfigured, sanitizeNextPath } from "@/lib/security/access-core";
import { resetEnvCache } from "@/lib/env";
import { checkRateLimit, resetRateLimits, setRateLimitProvider, RATE_LIMIT_POLICIES } from "@/lib/security/rate-limit";

const envBackup = { ...process.env };
describe("access security", () => {
  beforeEach(async () => { setRateLimitProvider(null); process.env.WORKHUB_ACCESS_PASSWORD = "secret"; process.env.WORKHUB_ACCESS_COOKIE_SECRET = "cookie-secret"; (process.env as Record<string,string>).NODE_ENV = "test"; process.env.RATE_LIMIT_PROVIDER = "memory"; resetEnvCache(); await resetRateLimits(); });
  afterEach(() => { process.env = { ...envBackup }; resetEnvCache(); });

  it("verifies password with timing-safe compare behavior", () => {
    expect(verifyAccessPassword("secret")).toBe(true);
    expect(verifyAccessPassword("wrong")).toBe(false);
    expect(verifyAccessPassword("secre")).toBe(false);
  });

  it("signs and verifies versioned cookie token", async () => {
    const now = 1_700_000_000_000;
    const token = await signAccessToken("secret", now);
    await expect(verifyAccessCookie(token, now + 1000)).resolves.toBe(true);
    await expect(verifyAccessCookie("bad", now + 1000)).resolves.toBe(false);
    await expect(verifyAccessCookie(undefined, now + 1000)).resolves.toBe(false);
  });

  it("rejects expired token", async () => {
    const now = 1_700_000_000_000;
    const token = await signAccessToken("secret", now);
    const expMs = now + ACCESS_COOKIE_MAX_AGE_SECONDS * 1000;
    await expect(verifyAccessCookie(token, expMs - 1)).resolves.toBe(true);
    await expect(verifyAccessCookie(token, expMs)).resolves.toBe(false);
    await expect(verifyAccessCookie(token, expMs + 1000)).resolves.toBe(false);
  });

  it("rejects exact boundary as expired (exp <= nowSec)", async () => {
    const now = 1_700_000_000_000;
    const token = await signAccessToken("secret", now);
    const expSec = Math.floor(now / 1000) + ACCESS_COOKIE_MAX_AGE_SECONDS;
    await expect(verifyAccessCookieValue(token, { password: "secret", cookieSecret: "cookie-secret", nodeEnv: "test" }, expSec * 1000)).resolves.toBe(false);
  });

  it("rejects tampered token", async () => {
    const now = 1_700_000_000_000;
    const token = await signAccessToken("secret", now);
    const [payload, sig] = token.split(".");
    const tamperedSig = sig.slice(0, -1) + (sig.endsWith("a") ? "b" : "a");
    await expect(verifyAccessCookie(`${payload}.${tamperedSig}`, now + 1000)).resolves.toBe(false);
    const payloadObj = JSON.parse(Buffer.from(payload, "base64url").toString("utf8"));
    payloadObj.exp += 10;
    const tamperedPayload = Buffer.from(JSON.stringify(payloadObj), "utf8").toString("base64url");
    await expect(verifyAccessCookie(`${tamperedPayload}.${sig}`, now + 1000)).resolves.toBe(false);
  });

  it("rejects malformed payload and unknown version", async () => {
    const cfg = { password: "secret", cookieSecret: "cookie-secret", nodeEnv: "test" };
    const now = 1_700_000_000_000;
    await expect(verifyAccessCookieValue("not-a-token", cfg, now)).resolves.toBe(false);
    await expect(verifyAccessCookieValue("a.b.c", cfg, now)).resolves.toBe(false);
    const badPayload = Buffer.from("not-json", "utf8").toString("base64url");
    await expect(verifyAccessCookieValue(`${badPayload}.deadbeef`, cfg, now)).resolves.toBe(false);
    const unknownVer = Buffer.from(JSON.stringify({ v: 999, exp: Math.floor(now / 1000) + 1000 }), "utf8").toString("base64url");
    const sig = await signCore("secret", cfg, now);
    const [, validSig] = sig.split(".");
    await expect(verifyAccessCookieValue(`${unknownVer}.${validSig}`, cfg, now)).resolves.toBe(false);
    expect(ACCESS_TOKEN_VERSION).toBe(1);
  });

  it("invalidates legacy tokens without expiration", async () => {
    const cfg = { password: "secret", cookieSecret: "cookie-secret", nodeEnv: "test" };
    // legacy format was raw hex HMAC
    const legacy = await (async () => {
      const enc = new TextEncoder();
      const key = await crypto.subtle.importKey("raw", enc.encode("cookie-secret"), { name: "HMAC", hash: "SHA-256" }, false, ["sign"]);
      const sig = await crypto.subtle.sign("HMAC", key, enc.encode("secret"));
      return Array.from(new Uint8Array(sig), (b) => b.toString(16).padStart(2, "0")).join("");
    })();
    await expect(verifyAccessCookieValue(legacy, cfg, 1_700_000_000_000)).resolves.toBe(false);
  });

  it("rejects cookie when password config changes", async () => {
    const now = 1_700_000_000_000;
    const token = await signAccessToken("secret", now);
    process.env.WORKHUB_ACCESS_PASSWORD = "other"; resetEnvCache();
    await expect(verifyAccessCookie(token, now + 1000)).resolves.toBe(false);
  });

  it("rejects cookie when secret changes", async () => {
    const now = 1_700_000_000_000;
    const token = await signAccessToken("secret", now);
    process.env.WORKHUB_ACCESS_COOKIE_SECRET = "other-secret"; resetEnvCache();
    await expect(verifyAccessCookie(token, now + 1000)).resolves.toBe(false);
  });

  it("rate limits repeated attempts via new provider interface", async () => {
    const policy = { ...RATE_LIMIT_POLICIES.accessLogin, limit: 3, windowMs: 1000 };
    for (let i=0;i<3;i++) expect((await checkRateLimit("ip", policy, 1000+i)).ok).toBe(true);
    expect((await checkRateLimit("ip", policy, 1003)).ok).toBe(false);
  });

  it("assertAccessCookie blocks missing cookie and allows valid cookie", async () => {
    const now = 1_700_000_000_000;
    await expect(assertAccessCookie(undefined, now)).rejects.toThrow("Acesso não autorizado");
    await expect(assertAccessCookie(await signAccessToken("secret", now), now + 1)).resolves.toBeUndefined();
  });

  it("assertAccessCookie fails closed in production without password", async () => {
    (process.env as Record<string,string|undefined>).NODE_ENV = "production";
    delete process.env.WORKHUB_ACCESS_PASSWORD;
    resetEnvCache();
    await expect(assertAccessCookie(undefined, 1_700_000_000_000)).rejects.toThrow("WORKHUB_ACCESS_PASSWORD must be set in production");
  });
});

describe("access-core edge-safe logic", () => {
  it("fails closed in production without password", async () => {
    const cfg = { nodeEnv: "production", password: undefined, cookieSecret: "x" };
    expect(isProductionMisconfigured(cfg)).toBe(true);
    await expect(verifyAccessCookieValue("anything", cfg, 1_700_000_000_000)).resolves.toBe(false);
  });

  it("validates cookie with explicit config and expiration", async () => {
    const cfg = { nodeEnv: "production", password: "pw", cookieSecret: "sec" };
    const now = 1_700_000_000_000;
    const token = await signCore("pw", cfg, now);
    await expect(verifyAccessCookieValue(token, cfg, now + 1000)).resolves.toBe(true);
    await expect(verifyAccessCookieValue(token, cfg, now + ACCESS_COOKIE_MAX_AGE_SECONDS * 1000)).resolves.toBe(false);
  });

  it("reads config from env shape without next/headers", () => {
    const cfg = getAccessConfigFromEnv({ WORKHUB_ACCESS_PASSWORD: "p", WORKHUB_ACCESS_COOKIE_SECRET: "s", NODE_ENV: "production" });
    expect(cfg).toEqual({ password: "p", cookieSecret: "s", nodeEnv: "production" });
  });

  it("sanitizes next path", () => {
    expect(sanitizeNextPath("/dashboard")).toBe("/dashboard");
    expect(sanitizeNextPath("/demands?id=1")).toBe("/demands?id=1");
    expect(sanitizeNextPath("//evil.com")).toBe("/dashboard");
    expect(sanitizeNextPath("https://evil.com")).toBe("/dashboard");
    expect(sanitizeNextPath(undefined)).toBe("/dashboard");
  });

  it("cookie maxAge matches token expiration window", async () => {
    const cfg = { nodeEnv: "test", password: "pw", cookieSecret: "sec" };
    const now = 1_700_000_000_000;
    const token = await signCore("pw", cfg, now);
    const [payloadPart] = token.split(".");
    const payload = JSON.parse(Buffer.from(payloadPart, "base64url").toString("utf8")) as { exp: number; v: number };
    expect(payload.v).toBe(1);
    expect(payload.exp - Math.floor(now / 1000)).toBe(ACCESS_COOKIE_MAX_AGE_SECONDS);
  });
});
