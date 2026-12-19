import path from "node:path";
import { defineConfig } from "vitest/config";
import { assertLocalDatabaseUrl, TEST_DATABASE_URL } from "./test/harness/db-guard.mjs";

// K1: refuse to start unless the test database is on this machine (never the Neon URL from .env.local).
assertLocalDatabaseUrl(TEST_DATABASE_URL);

const alias = { "@": path.resolve(__dirname, "src") };
// tsconfig keeps JSX for Next ("preserve"); tests that render a server component need the React 17+ transform
const esbuild = { jsx: "automatic" } as const;

// Two projects. "unit" (*.unit.test.ts) needs no database, so it runs without Docker
// (`npm run test:unit`). "db" (every other *.test.ts) gets an emptied test database before each file.
export default defineConfig({
  resolve: { alias },
  test: {
    // the db files share one database, so files run one after another (a root-only option in Vitest 3)
    fileParallelism: false,
    projects: [
      {
        resolve: { alias },
        esbuild,
        test: {
          name: "unit",
          environment: "node",
          include: ["test/**/*.unit.test.ts"],
          setupFiles: ["test/harness/setup.ts"],
          testTimeout: 20_000,
        },
      },
      {
        resolve: { alias },
        esbuild,
        test: {
          name: "db",
          environment: "node",
          include: ["test/**/*.test.ts"],
          exclude: ["test/**/*.unit.test.ts"],
          setupFiles: ["test/harness/setup.ts", "test/harness/setup-db.ts"],
          // each file in a fresh process (fileParallelism below runs them one after another)
          pool: "forks",
          testTimeout: 20_000,
          hookTimeout: 30_000,
        },
      },
    ],
  },
});
