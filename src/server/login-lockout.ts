/**
 * C2: sign-in lock-out per identifier (the e-mail or username typed at sign-in), on the C1 limiter table.
 *
 * - The key is the normalised identifier (trimmed, lower-cased), counted whether or not an account has it,
 *   so the lock-out says nothing about which accounts exist. An existing account is counted under its
 *   e-mail address, so its e-mail and its username share one count (and one alert).
 * - After LOGIN_FAILURE_LIMIT failed sign-ins in one fixed LOGIN_LOCK_WINDOW_MS window, the identifier is
 *   locked until the window ends: every sign-in, even with the right password, gets 429 + Retry-After.
 * - Each attempt is counted *before* the password is checked (one atomic increment), and taken back if it
 *   succeeds or is refused. So parallel attempts can never check more than LOGIN_FAILURE_LIMIT wrong
 *   passwords, and a success does not reset the failures already counted (no "unlock by guessing right").
 * - A password reset ends the lock (endLoginLock).
 * - The owner of an active account gets one e-mail per lock window, sent after the response.
 * - Fails closed only for an account: if the limiter table cannot be read, an existing account's failures in
 *   the window are counted from login_events (A21) instead, and an error there refuses the sign-in. An
 *   unknown identifier is let through (there is nothing to protect, and its password check fails anyway).
 */
import { after } from "next/server";
import { prisma } from "@/lib/db";
import { Err } from "@/lib/api/errors";
import { clearRateLimit, countHit, uncountHit, type Hit } from "@/server/rate-limit";
import { noticeMail, sendEmail } from "@/server/email";
import { siteUrl } from "@/server/notify";

export const LOGIN_FAILURE_LIMIT = 10;
export const LOGIN_LOCK_WINDOW_MS = 15 * 60_000;

/** The account a sign-in names, when one exists. */
export type LockoutAccount = { id: string; email: string; name: string; isActive: boolean };

export type LoginAttempt = {
  /** the password was right: take the attempt back */
  succeeded(): Promise<void>;
  /** the password was wrong: keep it counted; the failure that reaches the lock e-mails the owner once */
  failed(): Promise<void>;
};

export function normaliseIdentifier(identifier: string): string {
  return identifier.trim().toLowerCase().slice(0, 255);
}

const failKey = (identifier: string) => `login-fail:${normaliseIdentifier(identifier)}`;
const alertKey = (identifier: string) => `login-alert:${normaliseIdentifier(identifier)}`;

/**
 * Count one sign-in attempt for `identifier` before its password is checked. Throws 429 while the
 * identifier is locked. `account` is the account the identifier names, or null.
 */
export async function beginLoginAttempt(identifier: string, account: LockoutAccount | null): Promise<LoginAttempt> {
  const counted = account ? account.email : identifier;
  const key = failKey(counted);
  const hit = await countHit(key, LOGIN_LOCK_WINDOW_MS);
  if (!hit) return fallbackAttempt(account);
  if (hit.hits > LOGIN_FAILURE_LIMIT) {
    await uncountHit(key, hit);
    throw Err.tooManyRequests(hit.retryAfterSecs);
  }
  return {
    succeeded: () => uncountHit(key, hit),
    failed: async () => {
      if (hit.hits === LOGIN_FAILURE_LIMIT && account?.isActive) alertOwner(counted, account, hit);
    },
  };
}

const untrackedAttempt: LoginAttempt = { succeeded: async () => {}, failed: async () => {} };

/** The limiter table could not be written: read an existing account's failures from login_events instead. */
async function fallbackAttempt(account: LockoutAccount | null): Promise<LoginAttempt> {
  if (!account) return untrackedAttempt;
  const nowMs = Date.now();
  const windowStart = new Date(Math.floor(nowMs / LOGIN_LOCK_WINDOW_MS) * LOGIN_LOCK_WINDOW_MS);
  // an error here propagates: the sign-in is refused (fail closed for this account only)
  const failures = await prisma.loginEvent.count({
    where: { userId: account.id, method: "password", success: false, createdAt: { gte: windowStart } },
  });
  if (failures >= LOGIN_FAILURE_LIMIT) {
    throw Err.tooManyRequests(Math.max(1, Math.ceil((windowStart.getTime() + LOGIN_LOCK_WINDOW_MS - nowMs) / 1000)));
  }
  return untrackedAttempt;
}

/** C2: a password reset ends the account's lock. Never throws (logged): the reset itself has already worked. */
export async function endLoginLock(accountEmail: string): Promise<void> {
  try {
    await clearRateLimit(failKey(accountEmail));
    await clearRateLimit(alertKey(accountEmail));
  } catch (e) {
    console.error("[auth] sign-in lock not cleared after a reset:", (e as { code?: string })?.code ?? (e as Error)?.message);
  }
}

/** After the response (so a known account answers no slower than an unknown one): one e-mail per lock window. */
function alertOwner(identifier: string, account: LockoutAccount, hit: Hit) {
  const run = async () => {
    try {
      const sent = await countHit(alertKey(identifier), LOGIN_LOCK_WINDOW_MS, { now: hit.windowStart });
      if (!sent || sent.hits !== 1) return;
      await sendEmail(lockAlertMail(account));
    } catch (e) {
      console.error("[auth] lock-out e-mail failed:", (e as { code?: string })?.code ?? (e as Error)?.message);
    }
  };
  try {
    after(run);
  } catch {
    void run();
  }
}

function lockAlertMail(account: LockoutAccount) {
  return noticeMail({
    to: account.email,
    name: account.name,
    subject: "Several failed sign-in attempts on your Laambad account",
    title: "Failed sign-in attempts",
    lines: [
      `Someone tried to sign in to your Laambad account with a wrong password several times. Sign-in with a password is paused for up to ${LOGIN_LOCK_WINDOW_MS / 60_000} minutes.`,
      "If this was you, wait a few minutes and try again. If it was not you, reset your password now.",
    ],
    cta: { label: "Reset password", url: `${siteUrl()}/forgot-password?email=${encodeURIComponent(account.email)}` },
  });
}
