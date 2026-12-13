import path from "node:path";
import { defineConfig } from "vitest/config";
import { assertLocalDatabaseUrl, TEST_DATABASE_URL } from "./test/harness/db-guard.mjs";

// K1: refuse to start unless the test database is on this machine (never the Neon URL from .env.local).
assertLocalDatabaseUrl(TEST_DATABASE_URL);

export default defineConfig({
  resolve: {
    alias: { "@": path.resolve(__dirname, "src") },
  },
  test: {
    environment: "node",
    include: ["test/**/*.test.ts"],
    setupFiles: ["test/harness/setup.ts"],
    // the files share one database: run them one after another, each in a fresh process
    pool: "forks",
    fileParallelism: false,
    testTimeout: 20_000,
    hookTimeout: 30_000,
  },
});
