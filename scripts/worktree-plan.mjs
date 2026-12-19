/**
 * The decisions of `npm run worktree` (scripts/worktree.mjs), kept pure so they are unit-tested
 * (test/worktree-plan.unit.test.ts).
 */
import path from "node:path";
import { defaultTestDatabaseUrl } from "../test/harness/db-guard.mjs";

/**
 * Where the worktree for ticket `id` goes (beside the main checkout, as laambad-<id>) and its test database
 * (named after that folder, as the test harness does).
 * @param {string} mainDir the main checkout
 * @param {string} id a ticket id such as B4 or migrate-check
 * @returns {{ dir: string, testDatabase: string }}
 */
export function worktreePlan(mainDir, id) {
  if (!/^[A-Za-z0-9][A-Za-z0-9-]*$/.test(id)) throw new Error(`bad worktree id "${id}": use letters, digits and -`);
  const dir = path.join(path.dirname(mainDir), `laambad-${id}`);
  return { dir, testDatabase: new URL(defaultTestDatabaseUrl(dir)).pathname.slice(1) };
}
