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
 *   hiccup never locks everybody out of sign-in. (The C2 sign-in lock-out, server/login-lockout.ts, uses
 *   countHit directly and fails closed for an existing account.)
 * - The daily cron deletes windows older than 2 days (pruneRateLimits).
 */
import { createHmac } from "node:crypto";
import type { PrismaClient } from "@prisma/client";
import { Err } from "@/lib/api/errors";
import { startupConfig } from "@/lib/config/runtime";
import { prisma } from "@/lib/db";

export type RateLimitOptions = {
  /** the database to count in (default: the app's client); tests pass a second client as a second instance */
  db?: PrismaClient;
  /** the current time (default: now) */
  now?: Date;
};

/** C4: a hit that counts more than 1 (e.g. the characters of a read-aloud request); used by countHit and rateLimit only */
type CountOptions = RateLimitOptions & { amount?: number };

/** Windows older than this are deleted by the daily cron (the longest window is 1 day: C3 code sends). */
export const RATE_LIMIT_RETENTION_MS = 2 * 24 * 3_600_000;

/** The stored form of a logical key: hex HMAC-SHA256 under the rate-limit secret. */
function rateLimitKey(logicalKey: string): string {
  return createHmac("sha256", startupConfig().rateLimitSecret).update(logicalKey).digest("hex");
}

/** One counted hit: the window's total after it, the window it landed in, and the seconds left in that window. */
export type Hit = { hits: number; windowStart: Date; retryAfterSecs: number };

/**
 * Count one hit for `key` in the current `windowMs` window and return the window's total. Returns null when
 * the database call fails (logged): each caller decides whether that fails open or closed.
 */
export async function countHit(key: string, windowMs: number, opts: CountOptions = {}): Promise<Hit | null> {
  const now = (opts.now ?? new Date()).getTime();
  const windowStart = new Date(Math.floor(now / windowMs) * windowMs);
  const amount = Math.max(1, Math.round(opts.amount ?? 1));
  try {
    const rows = await (opts.db ?? prisma).$queryRaw<{ hits: number }[]>`
      INSERT INTO rate_limits (key, window_start, hits)
      VALUES (${rateLimitKey(key)}, ${windowStart}, ${amount})
      ON CONFLICT (key, window_start) DO UPDATE SET hits = rate_limits.hits + ${amount}
      RETURNING hits`;
    const msLeft = windowStart.getTime() + windowMs - now;
    return { hits: Number(rows[0]?.hits ?? 0), windowStart, retryAfterSecs: Math.max(1, Math.ceil(msLeft / 1000)) };
  } catch (e) {
    // the logical key is not logged: it can hold an IP, an e-mail or a user id
    console.error("[rate-limit] check failed:", (e as { code?: string })?.code ?? (e as Error)?.message);
    return null;
  }
}

/** Take back one hit counted by countHit (same key and window). Never throws (logged). */
export async function uncountHit(key: string, hit: Hit, opts: RateLimitOptions = {}): Promise<void> {
  try {
    await (opts.db ?? prisma).$executeRaw`
      UPDATE rate_limits SET hits = hits - 1
      WHERE key = ${rateLimitKey(key)} AND window_start = ${hit.windowStart} AND hits > 0`;
  } catch (e) {
    console.error("[rate-limit] uncount failed:", (e as { code?: string })?.code ?? (e as Error)?.message);
  }
}

/** Forget every window of `key` (C2: a password reset ends the sign-in lock). Throws on a database error. */
export async function clearRateLimit(key: string, opts: RateLimitOptions = {}): Promise<void> {
  await (opts.db ?? prisma).$executeRaw`DELETE FROM rate_limits WHERE key = ${rateLimitKey(key)}`;
}

/**
 * Count one hit for `key`; throws 429 (with Retry-After) once more than `max` hits fall in the current
 * `windowMs` window. Never throws for a database error (fail-open, logged).
 */
export async function rateLimit(key: string, max: number, windowMs: number, opts: CountOptions = {}): Promise<void> {
  const hit = await countHit(key, windowMs, opts);
  if (hit && hit.hits > max) throw Err.tooManyRequests(hit.retryAfterSecs);
}

/** Daily cron: delete windows that started more than RATE_LIMIT_RETENTION_MS (2 days) ago. */
export async function pruneRateLimits(opts: RateLimitOptions = {}): Promise<{ deleted: number }> {
  const before = new Date((opts.now ?? new Date()).getTime() - RATE_LIMIT_RETENTION_MS);
  const deleted = await (opts.db ?? prisma).$executeRaw`DELETE FROM rate_limits WHERE window_start < ${before}`;
  return { deleted };
}
