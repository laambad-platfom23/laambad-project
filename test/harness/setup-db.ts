/**
 * K1 — runs after setup.ts before every database test file (the "db" project in vitest.config.ts).
 * Empties every table and seeds the roles before the file's tests run (tests in a file share fixtures).
 */
import { afterAll, beforeAll } from "vitest";
import { migrationsOnDisk, staleMigrationProblems } from "./migrations-check.mjs";
import { checkoutClientSchemaProblem } from "./prisma-client-check.mjs";

beforeAll(async () => {
  // a client generated from another worktree's schema fails on unknown columns: stop here instead
  const clientProblem = checkoutClientSchemaProblem();
  if (clientProblem) throw new Error(clientProblem);
  const { prisma } = await import("@/lib/db");
  // a test database built before the latest migration fails tests in confusing ways: stop here instead
  const applied = await prisma.$queryRaw<{ name: string; checksum: string }[]>`
    SELECT migration_name AS name, checksum FROM _prisma_migrations
    WHERE finished_at IS NOT NULL AND rolled_back_at IS NULL`;
  const problems = staleMigrationProblems(migrationsOnDisk(), applied);
  if (problems.length) {
    throw new Error(
      `The test database is not built from this checkout's prisma/migrations. Run \`npm run test:db\`.\n${problems.map((p) => `  - ${p}`).join("\n")}`
    );
  }
  const { resetDatabase } = await import("./db");
  await resetDatabase();
});

afterAll(async () => {
  const { prisma } = await import("@/lib/db");
  await prisma.$disconnect();
});
