import { defineConfig } from "@playwright/test";
import path from "node:path";

const dbPath = path.resolve("./data/e2e.db");

export default defineConfig({
  testDir: "./tests/e2e",
  fullyParallel: false,
  retries: process.env.CI ? 1 : 0,
  workers: 1,
  reporter: [["list"]],
  use: {
    baseURL: "http://127.0.0.1:3100",
    trace: "retain-on-failure",
  },
  webServer: {
    command: "npm run test:e2e:serve",
    url: "http://127.0.0.1:3100",
    reuseExistingServer: false,
    timeout: 180000,
    env: {
      ...process.env,
      DATABASE_URL: `file:${dbPath}`,
      STORAGE_PROVIDER: "local",
      WORKHUB_ACCESS_PASSWORD: "",
      RATE_LIMIT_PROVIDER: "memory",
      PORT: "3100",
    },
  },
});
