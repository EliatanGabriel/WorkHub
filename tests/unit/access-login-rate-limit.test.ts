import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { POST, RATE_LIMITED_MESSAGE } from "@/app/api/access/login/route";
import {
  RATE_LIMIT_POLICIES,
  MemoryRateLimitProvider,
  peekRateLimit,
  setRateLimitProvider,
} from "@/lib/security/rate-limit";

const PASSWORD = "correct-horse-test";

function loginRequest(password: string) {
  const fd = new FormData();
  fd.set("password", password);
  fd.set("next", "/dashboard");
  return new Request("http://localhost/api/access/login", { method: "POST", body: fd });
}

describe("access login rate-limit", () => {
  const originalPassword = process.env.WORKHUB_ACCESS_PASSWORD;
  const originalSecret = process.env.WORKHUB_ACCESS_COOKIE_SECRET;

  beforeEach(() => {
    process.env.WORKHUB_ACCESS_PASSWORD = PASSWORD;
    process.env.WORKHUB_ACCESS_COOKIE_SECRET = "unit-test-secret";
    setRateLimitProvider(new MemoryRateLimitProvider());
  });

  afterEach(() => {
    if (originalPassword === undefined) delete process.env.WORKHUB_ACCESS_PASSWORD;
    else process.env.WORKHUB_ACCESS_PASSWORD = originalPassword;
    if (originalSecret === undefined) delete process.env.WORKHUB_ACCESS_COOKIE_SECRET;
    else process.env.WORKHUB_ACCESS_COOKIE_SECRET = originalSecret;
    setRateLimitProvider(null);
  });

  it("valid login redirects to next and sets access cookie", async () => {
    const res = await POST(loginRequest(PASSWORD));
    expect(res.status).toBeGreaterThanOrEqual(300);
    expect(res.status).toBeLessThan(400);
    expect(new URL(res.headers.get("location") ?? "").pathname).toBe("/dashboard");
    expect(res.headers.get("set-cookie") ?? "").toContain("workhub_access=");
  });

  it("invalid login redirects back with error=1", async () => {
    const res = await POST(loginRequest("wrong"));
    const location = new URL(res.headers.get("location") ?? "");
    expect(location.pathname).toBe("/access");
    expect(location.searchParams.get("error")).toBe("1");
  });

  it("blocks with HTTP 429 after the configured number of invalid attempts", async () => {
    const policy = RATE_LIMIT_POLICIES.accessLogin;
    for (let i = 0; i < policy.limit; i++) {
      const res = await POST(loginRequest(`wrong-${i}`));
      expect(res.status).toBeLessThan(400);
    }
    // Even the correct password is now blocked (429 JSON for non-browser calls).
    const blocked = await POST(loginRequest(PASSWORD));
    expect(blocked.status).toBe(429);
    const body = await blocked.json();
    expect(body.error).toBe(RATE_LIMITED_MESSAGE);
    expect(Number(blocked.headers.get("retry-after"))).toBeGreaterThan(0);
  });

  it("successful login does not consume attempts", async () => {
    await POST(loginRequest(PASSWORD));
    const policy = RATE_LIMIT_POLICIES.accessLogin;
    const peek = await peekRateLimit("access_login:unknown", policy);
    expect(peek.remaining).toBe(policy.limit);
  });

  it("releases attempts after the sliding window passes (provider level)", async () => {
    const provider = new MemoryRateLimitProvider();
    const policy = { ...RATE_LIMIT_POLICIES.accessLogin, limit: 2, windowMs: 60_000 };
    const t0 = 1_700_000_000_000;
    await provider.reserve("k2", policy, "a1", t0);
    await provider.reserve("k2", policy, "a2", t0);
    const blocked = await provider.peek("k2", policy, t0 + 1_000);
    expect(blocked.blocked).toBe(true);
    const afterWindow = await provider.peek("k2", policy, t0 + policy.windowMs + 1);
    expect(afterWindow.blocked).toBe(false);
    expect(afterWindow.ok).toBe(true);
  });
});
