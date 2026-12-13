/**
 * Is the test database built from the migrations in this checkout? `npm run test:db` builds it once; a new
 * or edited migration afterwards (or a database built on another branch) leaves it stale, and a stale
 * schema fails tests in confusing ways (the rate limiter, for one, fails open on a missing table).
 * setup-db.ts runs this check before every database test file. Plain JavaScript, like db-guard.mjs.
 */
import { createHash } from "node:crypto";
import { existsSync, readdirSync, readFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

/** @typedef {{ name: string, checksum: string }} Migration */

export const MIGRATIONS_DIR = fileURLToPath(new URL("../../prisma/migrations", import.meta.url));

/**
 * The migrations in prisma/migrations, each with Prisma's checksum (SHA-256 hex of migration.sql).
 * @param {string} [dir]
 * @returns {Migration[]}
 */
export function migrationsOnDisk(dir = MIGRATIONS_DIR) {
  return readdirSync(dir, { withFileTypes: true })
    .filter((d) => d.isDirectory() && existsSync(path.join(dir, d.name, "migration.sql")))
    .map((d) => ({
      name: d.name,
      checksum: createHash("sha256").update(readFileSync(path.join(dir, d.name, "migration.sql"))).digest("hex"),
    }))
    .sort((a, b) => a.name.localeCompare(b.name));
}

/**
 * What makes the test database differ from the migrations on disk; empty when it is up to date.
 * @param {Migration[]} onDisk
 * @param {Migration[]} applied the finished, not rolled-back rows of _prisma_migrations
 * @returns {string[]}
 */
export function staleMigrationProblems(onDisk, applied) {
  const appliedByName = new Map(applied.map((m) => [m.name, m]));
  const diskNames = new Set(onDisk.map((m) => m.name));
  const problems = [];
  for (const m of onDisk) {
    const a = appliedByName.get(m.name);
    if (!a) problems.push(`${m.name}: not applied to the test database`);
    else if (a.checksum !== m.checksum) problems.push(`${m.name}: migration.sql changed after it was applied`);
  }
  for (const a of applied) {
    if (!diskNames.has(a.name)) problems.push(`${a.name}: applied to the test database but not in prisma/migrations`);
  }
  return problems;
}
