/**
 * The decisions of `npm run migrate:live` (scripts/migrate-live.mjs), kept pure so they are unit-tested
 * (test/migrate-live-guard.unit.test.ts). Messages never repeat the connection string.
 */

export const BASELINE = "0_baseline";

/**
 * What is wrong with the database URL for running migrations; empty when it is usable.
 * @param {string | undefined} url
 * @returns {string[]}
 */
export function connectionProblems(url) {
  if (!url) return ["DATABASE_URL is not set: run with node --env-file=<file outside the repo> (README → Deployment), or set it in this terminal"];
  let u;
  try {
    u = new URL(url);
  } catch {
    return ["DATABASE_URL is not a valid URL"];
  }
  if (u.protocol !== "postgresql:" && u.protocol !== "postgres:") return ["DATABASE_URL is not a postgresql:// URL"];
  if (u.hostname.includes("-pooler"))
    return ["DATABASE_URL is a pooled host (-pooler): use the direct connection (Neon: Connect → pooling off)"];
  return [];
}

/**
 * The answer of `prisma migrate diff --exit-code` from the database to the baseline alone.
 * @param {number | null} exitCode 0 = no difference, 2 = differences, anything else = the diff failed
 * @returns {"match" | "differs" | "error"}
 */
export function baselineVerdict(exitCode) {
  if (exitCode === 0) return "match";
  if (exitCode === 2) return "differs";
  return "error";
}

/**
 * What `deploy` may do, from the migrations the database has recorded and those in prisma/migrations.
 * @param {{ applied: string[], onDisk: string[], empty?: boolean }} state  empty: the database has no tables
 * @returns {{ kind: "needs-baseline" } | { kind: "up-to-date" } | { kind: "apply", pending: string[] } | { kind: "refuse", reason: string }}
 */
export function deployPlan({ applied, onDisk, empty = false }) {
  // a brand-new database (cutover) gets the whole history, 0_baseline included
  if (applied.length === 0 && empty) return { kind: "apply", pending: [...onDisk].sort() };
  if (applied.length === 0) return { kind: "needs-baseline" };
  if (!applied.includes(BASELINE))
    return { kind: "refuse", reason: `the database has migrations recorded but not ${BASELINE}` };
  const unknown = applied.filter((name) => !onDisk.includes(name));
  if (unknown.length)
    return {
      kind: "refuse",
      reason: `the database has migrations this checkout does not (${unknown.join(", ")}): update the checkout first`,
    };
  const pending = onDisk.filter((name) => !applied.includes(name)).sort();
  return pending.length ? { kind: "apply", pending } : { kind: "up-to-date" };
}

/**
 * May this code be deployed on this database? (scripts/migrations-before-deploy.mjs, run by `npm run build`
 * on Vercel.) Only migrations this checkout has and the database lacks block it: a database that is ahead
 * (a later PR's migration applied before its merge, as the README asks) is fine.
 * @param {{ applied: string[], onDisk: string[] }} state
 * @returns {{ ok: true } | { ok: false, pending: string[] }}
 */
export function deployGate({ applied, onDisk }) {
  const pending = onDisk.filter((name) => !applied.includes(name)).sort();
  return pending.length ? { ok: false, pending } : { ok: true };
}
