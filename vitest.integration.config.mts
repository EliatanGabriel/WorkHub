import { defineConfig } from "vitest/config";
import path from "node:path";

export default defineConfig({
  resolve: { alias: { "@": path.resolve(__dirname, "./src") } },
  test: {
    environment: "node",
    include: ["tests/integration/**/*.test.ts"],
    exclude: ["tests/e2e/**", "tests/unit/**"],
    clearMocks: true,
    pool: "forks",
    maxWorkers: 1,
    fileParallelism: false,
  },
});
