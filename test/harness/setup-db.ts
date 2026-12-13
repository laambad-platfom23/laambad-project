/**
 * K1 — runs after setup.ts before every database test file (the "db" project in vitest.config.ts).
 * Empties every table and seeds the roles before the file's tests run (tests in a file share fixtures).
 */
import { afterAll, beforeAll } from "vitest";

beforeAll(async () => {
  const { resetDatabase } = await import("./db");
  await resetDatabase();
});

afterAll(async () => {
  const { prisma } = await import("@/lib/db");
  await prisma.$disconnect();
});
