#!/usr/bin/env node
/**
 * Part of `npm run build`. On Vercel (VERCEL_ENV set), stops the build when this code needs a migration the
 * database at DATABASE_URL has not recorded yet: the deployment that is live stays live, instead of new code
 * running against an old schema. Apply the migration (`npm run migrate:live -- deploy`, README → Deployment),
 * then redeploy.
 *
 * Reads _prisma_migrations only; never writes. Off Vercel (local builds, CI) it does nothing. A database it
 * cannot reach stops the build too (it cannot tell the schema is ready).
 */
import { PrismaClient } from "@prisma/client";
import { migrationsOnDisk } from "../test/harness/migrations-check.mjs";
import { deployGate } from "./migrate-live-guard.mjs";

const TAG = "[migrations-before-deploy]";
const vercelEnv = process.env.VERCEL_ENV;
const url = process.env.DATABASE_URL;

if (!vercelEnv) {
  console.log(`${TAG} not on Vercel: skipped`);
  process.exit(0);
}
if (!url) {
  console.warn(`${TAG} WARNING: DATABASE_URL is not set for this ${vercelEnv} build: migrations not checked`);
  process.exit(0);
}

const db = new PrismaClient({ datasourceUrl: url });
try {
  const [{ exists }] = await db.$queryRaw`SELECT to_regclass('public._prisma_migrations') IS NOT NULL AS exists`;
  const rows = exists
    ? await db.$queryRaw`SELECT migration_name FROM _prisma_migrations WHERE finished_at IS NOT NULL AND rolled_back_at IS NULL`
    : [];
  const gate = deployGate({ applied: rows.map((r) => r.migration_name), onDisk: migrationsOnDisk().map((m) => m.name) });
  if (!gate.ok) {
    console.error(`${TAG} STOPPED: the database does not have these migrations yet:`);
    for (const name of gate.pending) console.error(`  - ${name}`);
    console.error(`${TAG} apply them with \`npm run migrate:live -- deploy\` (README → Deployment), then redeploy.`);
    process.exitCode = 1;
  } else {
    console.log(`${TAG} every migration is on the database`);
  }
} catch (e) {
  // one line of Prisma's message: the reason (it can name the host, never the password)
  const lines = String(e?.message ?? e).split("\n").map((l) => l.trim());
  const reason = lines.find((l) => l && !l.startsWith("Invalid `prisma") && !l.includes("://")) ?? "unknown error";
  console.error(`${TAG} STOPPED: could not read the database's migrations: ${reason}`);
  process.exitCode = 1;
} finally {
  await db.$disconnect();
}
