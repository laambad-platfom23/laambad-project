/**
 * C1: the shared, durable rate limiter. Every server instance counts in the same Postgres table
 * (`rate_limits`), so a limit holds across Vercel instances and restarts.
 *
 * - Fixed windows: a hit lands in the window starting at floor(now / windowMs) * windowMs, counted by one
 *   atomic `INSERT … ON CONFLICT DO UPDATE … RETURNING hits`. Hits over the limit are counted too.
 * - Keys are stored as an HMAC-SHA256 of the logical key ("forgot:1.2.3.4") under a server secret
 *   (lib/config: derived from EMAIL_CODE_SECRET), so the table holds no IPs, e-mails or phone numbers.
 * - Over the limit: 429 too_many_requests with Retry-After = the seconds left in the window.
 * - Fail-open: if the database call fails the request is allowed and the error logged, so a database
 *   hiccup never locks everybody out of sign-in.
 * - The daily cron deletes windows older than 2 days (pruneRateLimits).
 */
import { createHmac } from "node:crypto";
import type { PrismaClient } from "@prisma/client";
import { Err } from "@/lib/api/errors";
import { startupConfig } from "@/lib/config/runtime";
import { prisma } from "@/lib/db";

type Options = {
  /** the database to count in (default: the app's client); tests pass a second client as a second instance */
  db?: PrismaClient;
  /** the current time (default: now) */
  now?: Date;
};

/** Windows older than this are deleted by the daily cron (the longest window is 1 hour). */
export const RATE_LIMIT_RETENTION_MS = 2 * 24 * 3_600_000;

/** The stored form of a logical key: hex HMAC-SHA256 under the rate-limit secret. */
function rateLimitKey(logicalKey: string): string {
  return createHmac("sha256", startupConfig().rateLimitSecret).update(logicalKey).digest("hex");
}

/**
 * Count one hit for `key`; throws 429 (with Retry-After) once more than `max` hits fall in the current
 * `windowMs` window. Never throws for a database error (fail-open, logged).
 */
export async function rateLimit(key: string, max: number, windowMs: number, opts: Options = {}): Promise<void> {
  const now = (opts.now ?? new Date()).getTime();
  const windowStart = new Date(Math.floor(now / windowMs) * windowMs);
  let hits: number;
  try {
    const rows = await (opts.db ?? prisma).$queryRaw<{ hits: number }[]>`
      INSERT INTO rate_limits (key, window_start, hits)
      VALUES (${rateLimitKey(key)}, ${windowStart}, 1)
      ON CONFLICT (key, window_start) DO UPDATE SET hits = rate_limits.hits + 1
      RETURNING hits`;
    hits = Number(rows[0]?.hits ?? 0);
  } catch (e) {
    // the logical key is not logged: it can hold an IP or a user id
    console.error("[rate-limit] check failed, request allowed:", (e as { code?: string })?.code ?? (e as Error)?.message);
    return;
  }
  if (hits > max) {
    const msLeft = windowStart.getTime() + windowMs - now;
    throw Err.tooManyRequests(Math.max(1, Math.ceil(msLeft / 1000)));
  }
}

/** Daily cron: delete windows that started more than RATE_LIMIT_RETENTION_MS (2 days) ago. */
export async function pruneRateLimits(opts: Options = {}): Promise<{ deleted: number }> {
  const before = new Date((opts.now ?? new Date()).getTime() - RATE_LIMIT_RETENTION_MS);
  const deleted = await (opts.db ?? prisma).$executeRaw`DELETE FROM rate_limits WHERE window_start < ${before}`;
  return { deleted };
}
