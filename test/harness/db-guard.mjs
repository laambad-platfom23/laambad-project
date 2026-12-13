/**
 * K1 safety guard: the test suite truncates every table, so it must never reach a real database.
 * The test database URL comes from TEST_DATABASE_URL (never DATABASE_URL, which .env.local points at Neon)
 * and must name a host on this machine. Plain JavaScript so scripts/test-db.mjs can use it too.
 */
export const TEST_DATABASE_URL =
  process.env.TEST_DATABASE_URL || "postgresql://laambad:laambad@localhost:55432/laambad_test";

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
