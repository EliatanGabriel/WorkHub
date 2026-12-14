import { afterEach, describe, expect, it } from "vitest";
import { verifyCronSecret } from "@/lib/security/cron-auth";
import { safeEqual } from "@/lib/security/safe-equal";
import { POST as backupPost, GET as backupGet } from "@/app/api/cron/backup/route";

const envBag = process.env as Record<string, string | undefined>;
function setNodeEnv(value: string) { envBag.NODE_ENV = value; }
function deleteNodeEnv() { delete envBag.NODE_ENV; }

function req(headers: Record<string, string> = {}) {
  return new Request("http://localhost/api/cron/backup", { headers });
}

describe("cron-auth", () => {
  const originalSecret = process.env.CRON_SECRET;
  const originalNodeEnv = process.env.NODE_ENV;

  afterEach(() => {
    if (originalSecret === undefined) delete process.env.CRON_SECRET;
    else process.env.CRON_SECRET = originalSecret;
    if (originalNodeEnv === undefined) deleteNodeEnv();
    else setNodeEnv(originalNodeEnv);
  });

  it("accepts matching bearer and x-cron-secret header", async () => {
    process.env.CRON_SECRET = "s3cr3t-value";
    expect(await verifyCronSecret(new Headers({ authorization: "Bearer s3cr3t-value" }))).toBe("ok");
    expect(await verifyCronSecret(new Headers({ "x-cron-secret": "s3cr3t-value" }))).toBe("ok");
  });

  it("rejects wrong or missing secret", async () => {
    process.env.CRON_SECRET = "s3cr3t-value";
    expect(await verifyCronSecret(new Headers({ authorization: "Bearer wrong" }))).toBe("unauthorized");
    expect(await verifyCronSecret(new Headers())).toBe("unauthorized");
  });

  it("fails closed without secret in production, allows in development", async () => {
    delete process.env.CRON_SECRET;
    setNodeEnv("production");
    expect(await verifyCronSecret(new Headers())).toBe("missing-config");
    setNodeEnv("development");
    expect(await verifyCronSecret(new Headers())).toBe("ok");
  });

  it("backup route returns 401 without secret when CRON_SECRET is configured (GET and POST do not execute)", async () => {
    process.env.CRON_SECRET = "s3cr3t-value";
    const getRes = await backupGet(req());
    expect(getRes.status).toBe(401);
    const postRes = await backupPost(req());
    expect(postRes.status).toBe(401);
  });

  it("backup route returns 503 without secret in production", async () => {
    delete process.env.CRON_SECRET;
    setNodeEnv("production");
    const res = await backupGet(req());
    expect(res.status).toBe(503);
  });
});

describe("safeEqual", () => {
  it("matches equal values and rejects different ones (including different lengths)", async () => {
    expect(await safeEqual("abc", "abc")).toBe(true);
    expect(await safeEqual("abc", "abd")).toBe(false);
    expect(await safeEqual("abc", "abcd")).toBe(false);
    expect(await safeEqual("", "")).toBe(true);
    expect(await safeEqual("", "x")).toBe(false);
  });
});
