/**
 * Was the Prisma client in node_modules generated from this checkout's prisma/schema.prisma? Worktrees share
 * the main checkout's node_modules (a junction), so one worktree's `prisma generate` replaces the client for
 * every other checkout, which then fails on columns it does not know. setup-db.ts runs this before every
 * database test file. Plain JavaScript, like migrations-check.mjs.
 */
import { existsSync, readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";

const SCHEMA = fileURLToPath(new URL("../../prisma/schema.prisma", import.meta.url));
const GENERATED = fileURLToPath(new URL("../../node_modules/.prisma/client/schema.prisma", import.meta.url));

/**
 * Why the generated client does not fit the schema; null when it does.
 * @param {string} schema prisma/schema.prisma
 * @param {string | null} generated the schema the client was generated from (null: no client)
 * @returns {string | null}
 */
export function clientSchemaProblem(schema, generated) {
  const fix = "Run `npx prisma generate` in this checkout (worktrees share node_modules: run it again in the other checkout when you switch back).";
  if (generated === null) return `No generated Prisma client found. ${fix}`;
  const same = (t) => t.replace(/\r\n/g, "\n");
  if (same(schema) !== same(generated)) return `The Prisma client was generated from another schema. ${fix}`;
  return null;
}

/** The check on this checkout's files. */
export function checkoutClientSchemaProblem() {
  return clientSchemaProblem(readFileSync(SCHEMA, "utf8"), existsSync(GENERATED) ? readFileSync(GENERATED, "utf8") : null);
}
