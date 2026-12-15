/**
 * B1/B2 — how sign-in sessions end (without a schema change); B3 — signOutEverywhere also ends the access
 * tokens already issued, through users.token_version.
 *
 * A refresh token is valid while its session row is live (expires_at in the future). Rotation deletes the
 * row, so a validly signed token with no row at all has already been used: that is reuse, and ends every
 * session of the user. Every other way a session ends (sign-out, password change or reset, role change, an
 * admin ending it, deactivation) keeps the row with expires_at set to ENDED: its token is refused, but it is
 * not reuse. ENDED is a fixed time in the past rather than "now", so no clock (and no wait for the user lock)
 * can make an ended row look live again.
 * Ended rows are removed once their token has expired on its own (see services/auth.ts refresh). That relies
 * on the refresh lifetime: if JWT_REFRESH_EXPIRY is lowered, tokens issued under the longer lifetime may count
 * as reuse until they expire.
 */
import type { Prisma } from "@prisma/client";
import { now, type Db } from "@/lib/db";

/** expires_at of an ended session */
export const ENDED = new Date(0);

/** Transaction limits for the locked session work: ten parallel refreshes of one user wait for each other. */
export const LOCKED_TX = { maxWait: 10_000, timeout: 10_000 };

/** End the sessions that match `where`; their refresh tokens get 401 from now on. */
export function endSessions(db: Db, where: Prisma.SessionWhereInput) {
  return db.session.updateMany({ where: { ...where, expiresAt: { gt: ENDED } }, data: { expiresAt: ENDED, updatedAt: now() } });
}

/**
 * Take the user's row lock for the rest of the transaction, so a refresh, a reuse and a password or role
 * change for the same user run one after another and a session created by one cannot outlive another.
 */
export async function lockUser(tx: Prisma.TransactionClient, userId: string) {
  await tx.$queryRaw`SELECT id FROM users WHERE id = ${userId}::uuid FOR UPDATE`;
}

/**
 * B3: sign the user out everywhere. Every refresh token is ended (B2) and token_version goes up, so every
 * access token issued before also gets 401 on its next request. Call it in the transaction that makes the
 * change (role, active, password), after lockUser. Tokens issued later in the same transaction must read the
 * user again to get the new version.
 */
export async function signOutEverywhere(tx: Prisma.TransactionClient, userId: string) {
  await tx.user.update({ where: { id: userId }, data: { tokenVersion: { increment: 1 } } });
  await endSessions(tx, { userId });
}
