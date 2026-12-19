#!/usr/bin/env node
/**
 * npm run migrate:live -- <status | baseline | deploy> [--confirm-host=<host>]
 *
 * The only way to run Prisma migrations on a real database (the app's Neon branch, or a new one at
 * cutover). It checks the schema before every write, so a wrong or drifted database is refused:
 *
 *  status    what is recorded, what is pending. No writes.
 *  baseline  once per database: record 0_baseline as applied, but ONLY if the database matches the
 *            baseline exactly (`prisma migrate diff` from it to 0_baseline alone is empty). Otherwise it
 *            prints the differences and stops.
 *  deploy    shows the SQL the pending migrations will run, asks you to type the database host, then
 *            `prisma migrate deploy`. Refuses while 0_baseline is not recorded, except on an empty database
 *            (no tables: a new Neon project at cutover), which gets the whole history.
 *
 * DATABASE_URL: the DIRECT (non-pooled) connection string, from a file outside the repo
 * (`node --env-file=../db.env scripts/migrate-live.mjs <command>`) or set in this terminal. Never in the repo. The comparison needs an empty scratch database: SHADOW_DATABASE_URL, or by default a
 * temporary one in the local test container (`npm run test:db` starts it), dropped afterwards.
 * --confirm-host=<host> answers the confirmation without a prompt (the host must still match).
 */
import { spawnSync } from "node:child_process";
import { copyFileSync, mkdirSync, mkdtempSync, rmSync } from "node:fs";
import { createRequire } from "node:module";
import os from "node:os";
import path from "node:path";
import { createInterface } from "node:readline/promises";
import { PrismaClient } from "@prisma/client";
import { TEST_DATABASE_URL } from "../test/harness/db-guard.mjs";
import { MIGRATIONS_DIR, migrationsOnDisk } from "../test/harness/migrations-check.mjs";
import { BASELINE, baselineVerdict, connectionProblems, deployPlan } from "./migrate-live-guard.mjs";

const CONTAINER = process.env.TEST_DB_CONTAINER || "laambad-test-db";
const prismaCli = createRequire(import.meta.url).resolve("prisma/build/index.js");

function fail(msg) {
  console.error(`[migrate:live] STOPPED: ${msg}`);
  process.exit(1);
}

/** `prisma <args>` against `url`; output captured unless `inherit`. */
function prisma(args, url, { inherit = false } = {}) {
  const r = spawnSync(process.execPath, [prismaCli, ...args], {
    encoding: "utf8",
    stdio: inherit ? "inherit" : "pipe",
    env: { ...process.env, DATABASE_URL: url, PRISMA_HIDE_UPDATE_MESSAGE: "1" },
  });
  if (r.error) throw r.error;
  return r;
}

/** The migrations recorded as finished in the database, and whether it has no tables at all. */
async function databaseState(url) {
  const db = new PrismaClient({ datasourceUrl: url });
  try {
    const [{ tables }] = await db.$queryRaw`SELECT count(*)::int AS tables FROM pg_tables WHERE schemaname = 'public'`;
    const [{ exists }] = await db.$queryRaw`SELECT to_regclass('public._prisma_migrations') IS NOT NULL AS exists`;
    if (!exists) return { applied: [], empty: tables === 0 };
    const rows = await db.$queryRaw`
      SELECT migration_name FROM _prisma_migrations WHERE finished_at IS NOT NULL AND rolled_back_at IS NULL`;
    return { applied: rows.map((r) => r.migration_name), empty: false };
  } finally {
    await db.$disconnect();
  }
}

/** An empty scratch database for `migrate diff`: SHADOW_DATABASE_URL, or a temporary one in the test container. */
function withShadow(fn) {
  if (process.env.SHADOW_DATABASE_URL) return fn(process.env.SHADOW_DATABASE_URL);
  const u = new URL(TEST_DATABASE_URL);
  const user = decodeURIComponent(u.username);
  const name = `laambad_shadow_${process.pid}`;
  const created = spawnSync("docker", ["exec", CONTAINER, "createdb", "-U", user, name], { encoding: "utf8" });
  if (created.status !== 0) fail(`could not create a scratch database in ${CONTAINER} (run \`npm run test:db\` first, or set SHADOW_DATABASE_URL)`);
  u.pathname = `/${name}`;
  try {
    return fn(u.href);
  } finally {
    spawnSync("docker", ["exec", CONTAINER, "dropdb", "-U", user, "--if-exists", name]);
  }
}

/** `prisma migrate diff` from the database to a migrations folder: { exitCode, sql }. */
function diffTo(url, migrationsDir) {
  return withShadow((shadow) => {
    const r = prisma(
      ["migrate", "diff", "--from-url", url, "--to-migrations", migrationsDir, "--shadow-database-url", shadow, "--script", "--exit-code"],
      url
    );
    return { exitCode: r.status, sql: r.stdout, stderr: r.stderr };
  });
}

/** A temporary migrations folder holding 0_baseline only. */
function baselineOnlyDir() {
  const dir = mkdtempSync(path.join(os.tmpdir(), "laambad-baseline-"));
  mkdirSync(path.join(dir, BASELINE));
  copyFileSync(path.join(MIGRATIONS_DIR, BASELINE, "migration.sql"), path.join(dir, BASELINE, "migration.sql"));
  copyFileSync(path.join(MIGRATIONS_DIR, "migration_lock.toml"), path.join(dir, "migration_lock.toml"));
  return dir;
}

async function confirmHost(host) {
  const given = process.argv.find((a) => a.startsWith("--confirm-host="))?.slice("--confirm-host=".length);
  if (given !== undefined) return given === host;
  const rl = createInterface({ input: process.stdin, output: process.stdout });
  const answer = await rl.question(`Type the database host to apply them (${host}): `);
  rl.close();
  return answer.trim() === host;
}

const command = process.argv[2];
if (!["status", "baseline", "deploy"].includes(command)) fail("usage: npm run migrate:live -- <status | baseline | deploy>");
const url = process.env.DATABASE_URL;
const problems = connectionProblems(url);
if (problems.length) fail(problems.join("; "));
const host = new URL(url).hostname;
const onDisk = migrationsOnDisk().map((m) => m.name);
const { applied, empty } = await databaseState(url);
const plan = deployPlan({ applied, onDisk, empty });
console.log(`[migrate:live] database host: ${host}`);
console.log(
  `[migrate:live] recorded: ${applied.length ? applied.join(", ") : empty ? "nothing (empty database)" : "nothing (no migration history)"}`
);

if (command === "status") {
  if (plan.kind === "needs-baseline") console.log(`[migrate:live] next: \`npm run migrate:live -- baseline\` (checks the schema first)`);
  else if (plan.kind === "apply") console.log(`[migrate:live] pending: ${plan.pending.join(", ")}`);
  else if (plan.kind === "up-to-date") console.log("[migrate:live] up to date");
  else fail(plan.reason);
  process.exit(0);
}

if (command === "baseline") {
  if (applied.includes(BASELINE)) {
    console.log(`[migrate:live] ${BASELINE} is already recorded; nothing to do`);
    process.exit(0);
  }
  if (applied.length) fail(`the database has migrations recorded but not ${BASELINE}; sort that out by hand`);
  if (empty) fail("the database is empty: use `deploy`, which builds it from the whole history");
  console.log(`[migrate:live] comparing the database with ${BASELINE} …`);
  const dir = baselineOnlyDir();
  let diff;
  try {
    diff = diffTo(url, dir);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
  const verdict = baselineVerdict(diff.exitCode);
  if (verdict === "error") fail(`the comparison failed:\n${diff.stderr}`);
  if (verdict === "differs") {
    console.log(diff.sql);
    fail(`the database does NOT match ${BASELINE} (the SQL above is what it lacks). Wrong database, or it has drifted: ${BASELINE} is not recorded.`);
  }
  console.log(`[migrate:live] the database matches ${BASELINE}; recording it as applied (no SQL runs)`);
  process.exit(prisma(["migrate", "resolve", "--applied", BASELINE], url, { inherit: true }).status ?? 1);
}

// deploy
if (plan.kind === "needs-baseline") fail(`no migration history: run \`npm run migrate:live -- baseline\` first`);
if (plan.kind === "refuse") fail(plan.reason);
if (plan.kind === "up-to-date") {
  console.log("[migrate:live] up to date; nothing to apply");
  process.exit(0);
}
console.log(`[migrate:live] pending: ${plan.pending.join(", ")}`);
const diff = diffTo(url, MIGRATIONS_DIR);
if (baselineVerdict(diff.exitCode) === "error") fail(`the comparison failed:\n${diff.stderr}`);
console.log("[migrate:live] the database will change like this:\n");
console.log(diff.sql);
if (!(await confirmHost(host))) fail("host not confirmed; nothing applied");
const deployed = prisma(["migrate", "deploy"], url, { inherit: true });
if (deployed.status !== 0) process.exit(deployed.status ?? 1);
prisma(["migrate", "status"], url, { inherit: true });
