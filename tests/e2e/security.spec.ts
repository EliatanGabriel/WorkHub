import { expect, test } from "@playwright/test";
import { spawn, type ChildProcess } from "node:child_process";
import { mkdirSync, rmSync } from "node:fs";
import path from "node:path";
import net from "node:net";

async function freePort() {
  return await new Promise<number>((resolve, reject) => {
    const srv = net.createServer();
    srv.listen(0, "127.0.0.1", () => {
      const addr = srv.address();
      if (!addr || typeof addr === "string") return reject(new Error("no port"));
      srv.close(() => resolve(addr.port));
    });
  });
}

async function waitFor(url: string, timeoutMs = 120000) {
  const start = Date.now();
  while (Date.now() - start < timeoutMs) {
    try {
      const res = await fetch(url, { redirect: "manual" });
      if (res.status > 0) return;
    } catch {}
    await new Promise((r) => setTimeout(r, 500));
  }
  throw new Error(`server not ready: ${url}`);
}

test("rate limit blocks repeated invalid /access attempts and shows retry message", async ({ browser }) => {
  test.setTimeout(240_000);
  const port = await freePort();
  const dbPath = path.resolve(`./data/e2e-rate-limit-${port}.db`);
  const distDir = `.next-e2e-rl-${port}`;
  for (const ext of ["", "-shm", "-wal"]) rmSync(dbPath + ext, { force: true });
  rmSync(path.resolve(distDir), { recursive: true, force: true });
  mkdirSync(path.resolve("./data"), { recursive: true });

  const env = {
    ...process.env,
    DATABASE_URL: `file:${dbPath}`,
    STORAGE_PROVIDER: "local",
    WORKHUB_ACCESS_PASSWORD: "test-pass",
    WORKHUB_ACCESS_COOKIE_SECRET: "test-secret",
    RATE_LIMIT_PROVIDER: "memory",
    NEXT_DIST_DIR: distDir,
    PORT: String(port),
  };

  const { execSync } = await import("node:child_process");
  execSync("npx drizzle-kit migrate", { stdio: "pipe", env });
  const child: ChildProcess = spawn("npx", ["next", "dev", "-p", String(port), "--hostname", "127.0.0.1"], { env, stdio: "pipe" });

  try {
    await waitFor(`http://127.0.0.1:${port}/access`);
    const context = await browser.newContext({ baseURL: `http://127.0.0.1:${port}` });
    const page = await context.newPage();
    for (let i = 0; i < 10; i++) {
      await page.goto("/access?next=/dashboard");
      await page.locator('input[name="password"]').fill(`wrong-${i}`);
      await page.getByRole("button", { name: "Entrar" }).click();
      await expect(page).toHaveURL(/\/access/);
    }
    await page.goto("/access?next=/dashboard");
    await page.locator('input[name="password"]').fill("wrong-final");
    await page.getByRole("button", { name: "Entrar" }).click();
    await expect(page.getByText(/Muitas tentativas|temporariamente indisponível/i)).toBeVisible();
    await context.close();
  } finally {
    child.kill("SIGTERM");
    await new Promise((r) => setTimeout(r, 500));
    if (!child.killed) child.kill("SIGKILL");
  }
});
