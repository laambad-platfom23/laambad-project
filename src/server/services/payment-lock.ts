/**
 * F1 — one WaafiPay prompt in progress per user, for any product.
 *
 * `payment_locks` holds at most one row per user. Taking the lock is ONE atomic upsert that only takes over
 * a row whose time is up, so two checkouts racing for the same user cannot both get it. The lock lasts as
 * long as the WaafiPay request may take, plus a minute; it is released as soon as the outcome is known
 * (after an unclear answer it is kept: the PIN prompt may still be open), and one left behind by a killed
 * function simply expires. All times are the database's clock.
 */
import { prisma } from "@/lib/db";
import { WAAFI_REQUEST_TIMEOUT_MS } from "@/server/waafipay";

const PAYMENT_LOCK_SECONDS = Math.ceil(WAAFI_REQUEST_TIMEOUT_MS / 1000) + 60;

/** true when the lock is now this reference's; false while another WaafiPay prompt of the user is in progress. */
export async function takePaymentLock(userId: string, reference: string): Promise<boolean> {
  const rows = await prisma.$queryRaw<{ user_id: string }[]>`
    INSERT INTO payment_locks (user_id, reference, started_at, expires_at)
    VALUES (${userId}::uuid, ${reference}, now(), now() + make_interval(secs => ${PAYMENT_LOCK_SECONDS}))
    ON CONFLICT (user_id) DO UPDATE
      SET reference = EXCLUDED.reference, started_at = EXCLUDED.started_at, expires_at = EXCLUDED.expires_at
      WHERE payment_locks.expires_at < now()
    RETURNING user_id`;
  return rows.length === 1;
}

/** Releases the lock if this reference still holds it (an expired lock may have been taken over since). */
export async function releasePaymentLock(userId: string, reference: string): Promise<void> {
  await prisma.paymentLock.deleteMany({ where: { userId, reference } });
}

/** F5: the job deletes the locks whose time is up (a new checkout would take them over anyway). Returns how many. */
export async function releaseExpiredLocks(): Promise<number> {
  return prisma.$executeRaw`DELETE FROM payment_locks WHERE expires_at < now()`;
}
