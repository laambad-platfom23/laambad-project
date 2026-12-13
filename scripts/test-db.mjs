#!/usr/bin/env node
/**
 * K1 — start (or reuse) the disposable Postgres container for the test suite and build the schema in it.
 * Run with `npm run test:db`, then `npm test`.
 *
 * H1: the schema comes from prisma/migrations (`prisma migrate deploy`), the same history the live database
 * has, so tests see its partial indexes and CHECK constraints too. The test database is dropped and created
 * again on every run.
 *
 * The database URL is TEST_DATABASE_URL (default: one database per checkout folder, see
 * test/harness/db-guard.mjs). It must point at localhost: this script and the test suite refuse anything
 * else, so the Neon URL in .env.local can never be wiped.
 */
import { spawnSync } from "node:child_process";
import { createRequire } from "node:module";
import { assertLocalDatabaseUrl, TEST_DATABASE_URL } from "../test/harness/db-guard.mjs";
import { probeDocker } from "./docker-probe.mjs";

const CONTAINER = process.env.TEST_DB_CONTAINER || "laambad-test-db";
const IMAGE = process.env.TEST_DB_IMAGE || "postgres:16-alpine";

assertLocalDatabaseUrl(TEST_DATABASE_URL);
const url = new URL(TEST_DATABASE_URL);
const user = decodeURIComponent(url.username || "postgres");
const password = decodeURIComponent(url.password || "postgres");
const database = url.pathname.replace(/^\//, "") || "postgres";
// the database below is dropped and created again: never one of Postgres' own
if (database === "postgres" || database.startsWith("template")) {
  console.error(`[test-db] refusing to recreate the database "${database}": name a test database in TEST_DATABASE_URL`);
  process.exit(1);
}
const port = url.port || "5432";

function run(cmd, args, opts = {}) {
  // no shell: arguments (including the user and password from the URL) are passed to the program as they are
  const r = spawnSync(cmd, args, { encoding: "utf8", ...opts });
  if (r.error) throw r.error;
  return r;
}

function docker(...args) {
  return run("docker", args);
}

const dockerState = probeDocker();
if (dockerState === "stopped") {
  console.error("[test-db] Docker is not running. Start Docker Desktop and try again.");
  process.exit(1);
}
if (dockerState === "stuck") {
  console.error(
    "[test-db] Docker did not answer within 15 s, so its engine is probably stuck. Restart Docker Desktop " +
      "(tray icon → Restart) and try again. If the disk Docker uses is full, free some space first.",
  );
  process.exit(1);
}

const state = docker("inspect", "--format", "{{.State.Running}}", CONTAINER);
if (state.status !== 0) {
  console.log(`[test-db] creating container ${CONTAINER} (${IMAGE}) on localhost:${port}`);
  const r = docker(
    "run", "-d", "--name", CONTAINER,
    "-e", `POSTGRES_USER=${user}`,
    "-e", `POSTGRES_PASSWORD=${password}`,
    "-e", `POSTGRES_DB=${database}`,
    "-p", `127.0.0.1:${port}:5432`,
    IMAGE,
  );
  if (r.status !== 0) {
    console.error(r.stderr);
    process.exit(1);
  }
} else if (state.stdout.trim() !== "true") {
  console.log(`[test-db] starting container ${CONTAINER}`);
  if (docker("start", CONTAINER).status !== 0) process.exit(1);
} else {
  console.log(`[test-db] reusing running container ${CONTAINER}`);
}

// wait until Postgres accepts connections (psql is not needed on the host: pg_isready runs in the container)
const deadline = Date.now() + 60_000;
for (;;) {
  const r = docker("exec", CONTAINER, "pg_isready", "-U", user, "-d", database, "-h", "127.0.0.1");
  if (r.status === 0) break;
  if (Date.now() > deadline) {
    console.error("[test-db] Postgres did not become ready within 60 s");
    process.exit(1);
  }
  await new Promise((resolve) => setTimeout(resolve, 500));
}

// H1: always start from an empty database. `migrate deploy` refuses a database that has tables but no
// migration history (for example one built earlier with `db push`), and a fresh one never has old tables.
const quoted = `"${database.replace(/"/g, '""')}"`;
console.log(`[test-db] recreating the test database ${database}`);
const recreate = docker(
  "exec", CONTAINER, "psql", "-U", user, "-d", "postgres", "-v", "ON_ERROR_STOP=1",
  "-c", `DROP DATABASE IF EXISTS ${quoted} WITH (FORCE)`,
  "-c", `CREATE DATABASE ${quoted}`,
);
if (recreate.status !== 0) {
  console.error(recreate.stderr);
  process.exit(1);
}

console.log("[test-db] building the schema from prisma/migrations (prisma migrate deploy)");
const prismaCli = createRequire(import.meta.url).resolve("prisma/build/index.js");
const deploy = run(process.execPath, [prismaCli, "migrate", "deploy"], {
  stdio: "inherit",
  env: { ...process.env, DATABASE_URL: TEST_DATABASE_URL },
});
process.exit(deploy.status ?? 1);
