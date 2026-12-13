/**
 * K1 safety guard: the test suite truncates every table, so it must never reach a real database.
 * The test database URL comes from TEST_DATABASE_URL (never DATABASE_URL, which .env.local points at Neon)
 * and must name a host on this machine. Plain JavaScript so scripts/test-db.mjs can use it too.
 */
import path from "node:path";
import { fileURLToPath } from "node:url";

/**
 * The default test database: one per checkout, named after the checkout folder, in the shared local
 * container. Parallel worktrees then never truncate each other's tables.
 * @param {string} checkoutDir
 * @returns {string}
 */
export function defaultTestDatabaseUrl(checkoutDir) {
  const folder = path.basename(checkoutDir.replace(/[\\/]+$/, "")).toLowerCase();
  const suffix = folder.replace(/[^a-z0-9]+/g, "_").replace(/^_+|_+$/g, "");
  const name = `laambad_test_${suffix}`.slice(0, 63).replace(/_+$/, "");
  return `postgresql://laambad:laambad@localhost:55432/${name}`;
}

const CHECKOUT_DIR = fileURLToPath(new URL("../..", import.meta.url));

export const TEST_DATABASE_URL = process.env.TEST_DATABASE_URL || defaultTestDatabaseUrl(CHECKOUT_DIR);

const LOCAL_HOSTS = new Set(["localhost", "127.0.0.1", "[::1]", "::1"]);

/**
 * Throws unless `url` is a postgres URL whose host is this machine. The error never contains the URL.
 * @param {string | undefined} url
 * @returns {void}
 */
export function assertLocalDatabaseUrl(url) {
  let parsed;
  try {
    parsed = new URL(url ?? "");
  } catch {
    throw new Error("K1 guard: the test database URL is missing or not a URL; it must point at localhost.");
  }
  if (parsed.protocol !== "postgresql:" && parsed.protocol !== "postgres:") {
    throw new Error("K1 guard: the test database URL must be a postgresql:// URL on localhost.");
  }
  if (!LOCAL_HOSTS.has(parsed.hostname.toLowerCase())) {
    throw new Error("K1 guard: refusing to run tests against a database that is not on localhost.");
  }
}
