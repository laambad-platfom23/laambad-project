/**
 * A20 — Refund to account balance.
 *
 * A student asks for a refund of a course they paid for. When the rules are met the course closes and the
 * amount goes to their Laambad balance at once (no money is paid back); the balance pays for other courses
 * and Exam Preps. Rules (REFUND_RULES):
 *   - asked within `days` days of the payment,
 *   - no more than `maxWatched` % of the course watched,
 *   - "no retake": the same course was never refunded to this student before.
 * The payment becomes "refunded" through adminSetPaymentStatus (closes access, gives the coupon use back,
 * the instructor earning becomes refunded), and one wallet row is written (+amount). A unique index makes
 * sure a payment is credited only once.
 */
import { Prisma } from "@prisma/client";
import { prisma, newId, now } from "@/lib/db";
import { ApiError, Err } from "@/lib/api/errors";
import type { AuthUser } from "@/lib/auth/request";
import { assertUuid } from "@/lib/uuid";
import { fromMinor, toMinor } from "@/server/money";
import { decodeHtmlEntities } from "@/lib/html-entities";
import { activateEnrollment, adminSetPaymentStatus, checkoutAmount } from "./payments";
import * as coupons from "@/server/services/coupons";
import * as prerequisites from "@/server/services/prerequisites";
import { findBestEnrollment, hasCourseAccess } from "@/server/enrollment-status";
import { fanOut } from "@/server/channels";
import { waMoney } from "@/server/wa-templates";

export const REFUND_RULES = { days: 14, maxWatched: 25 };
const PAID = ["paid", "success", "completed"];
const DAY = 86_400_000;

/** balance in cents */
export async function balanceMinor(userId: string, tx: Prisma.TransactionClient | typeof prisma = prisma) {
  const r = await tx.walletTransaction.aggregate({ where: { userId }, _sum: { amount: true } });
  return r._sum.amount ? toMinor(r._sum.amount) : 0;
}

/** share of the course the student watched: every lesson counts 100 when completed, else its watched % */
async function watchedPercent(userId: string, courseId: string) {
  const lessons = await prisma.lesson.findMany({
    where: { deletedAt: null, section: { courseId, deletedAt: null } },
    select: { id: true },
  });
  if (!lessons.length) return 0;
  const progress = await prisma.lessonProgress.findMany({
    where: { userId, deletedAt: null, lessonId: { in: lessons.map((l) => l.id) } },
    select: { completed: true, completedPercent: true },
  });
  const sum = progress.reduce((s, p) => s + (p.completed ? 100 : Math.min(100, Number(p.completedPercent))), 0);
  return Math.round(sum / lessons.length);
}

type PaymentRow = { id: string; courseId: string; amount: Prisma.Decimal; status: string; paidAt: Date | null; createdAt: Date | null; provider: string };

async function eligibility(userId: string, p: PaymentRow, refundedCourses: Set<string>) {
  const paidAt = p.paidAt ?? p.createdAt;
  const reasons: string[] = [];
  if (!PAID.includes(p.status)) reasons.push("this order is not paid");
  if (toMinor(p.amount) <= 0) reasons.push("free orders cannot be refunded");
  const deadline = paidAt ? new Date(paidAt.getTime() + REFUND_RULES.days * DAY) : null;
  if (!deadline || deadline.getTime() < Date.now()) reasons.push(`more than ${REFUND_RULES.days} days have passed since the payment`);
  if (refundedCourses.has(p.courseId)) reasons.push("this course was already refunded once (no retake)");
  const watched = await watchedPercent(userId, p.courseId);
  if (watched > REFUND_RULES.maxWatched) reasons.push(`you watched ${watched}% of the course (the limit is ${REFUND_RULES.maxWatched}%)`);
  const cert = await prisma.certificate.count({ where: { userId, courseId: p.courseId, deletedAt: null } }).catch(() => 0);
  if (cert) reasons.push("you already have the certificate of this course");
  return { eligible: reasons.length === 0, reasons, watched, deadline: deadline?.toISOString() ?? null };
}

async function refundedCourseIds(userId: string) {
  const rows = await prisma.walletTransaction.findMany({ where: { userId, kind: "refund" }, select: { courseId: true } });
  return new Set(rows.map((r) => r.courseId).filter(Boolean) as string[]);
}

/** GET me/wallet — balance, history, and the course orders that can still be refunded */
export async function myWallet(user: AuthUser) {
  const since = new Date(Date.now() - (REFUND_RULES.days + 1) * DAY);
  const [balance, history, payments, refunded] = await Promise.all([
    balanceMinor(user.user_id),
    prisma.walletTransaction.findMany({ where: { userId: user.user_id }, orderBy: { createdAt: "desc" }, take: 50 }),
    prisma.payment.findMany({
      where: { userId: user.user_id, deletedAt: null, status: { in: PAID }, OR: [{ paidAt: { gte: since } }, { paidAt: null, createdAt: { gte: since } }] },
      orderBy: { createdAt: "desc" },
      include: { course: { select: { title: true, slug: true } } },
      take: 30,
    }),
    refundedCourseIds(user.user_id),
  ]);
  const courseIds = [...new Set(history.map((h) => h.courseId).filter(Boolean) as string[])];
  const titles = new Map(
    (courseIds.length ? await prisma.course.findMany({ where: { id: { in: courseIds } }, select: { id: true, title: true } }) : []).map((c) => [c.id, decodeHtmlEntities(c.title)])
  );
  const refundable = [];
  for (const p of payments) {
    if (toMinor(p.amount) <= 0) continue;
    const e = await eligibility(user.user_id, p, refunded);
    refundable.push({
      payment_id: p.id,
      course_id: p.courseId,
      course_title: decodeHtmlEntities(p.course?.title ?? ""),
      course_slug: p.course?.slug ?? null,
      amount: toMinor(p.amount),
      paid_at: (p.paidAt ?? p.createdAt)?.toISOString() ?? null,
      ...e,
    });
  }
  return {
    balance,
    currency: "USD",
    rules: REFUND_RULES,
    history: history.map((h) => ({
      id: h.id,
      amount: toMinor(h.amount),
      kind: h.kind,
      reason: h.reason,
      course_title: h.courseId ? titles.get(h.courseId) ?? null : null,
      created_at: h.createdAt.toISOString(),
    })),
    refundable,
  };
}

/** POST me/refunds {payment_id, reason} — checks the rules, closes the course, credits the balance */
export async function requestRefund(user: AuthUser, input: { payment_id?: unknown; reason?: unknown }) {
  const paymentId = String(input.payment_id ?? "");
  assertUuid(paymentId, "order not found");
  const reason = String(input.reason ?? "").trim().slice(0, 1000);
  if (reason.length < 5) throw Err.invalidInput("tell us briefly why you want a refund");
  const p = await prisma.payment.findFirst({ where: { id: paymentId, userId: user.user_id, deletedAt: null } });
  if (!p) throw Err.notFound("order not found");
  const e = await eligibility(user.user_id, p, await refundedCourseIds(user.user_id));
  if (!e.eligible) {
    // A49: WhatsApp "refund declined" with the reason (once per order; the page shows it too)
    const c = await prisma.course.findFirst({ where: { id: p.courseId }, select: { title: true } }).catch(() => null);
    const title = decodeHtmlEntities(c?.title ?? "your course");
    fanOut([user.user_id], {
      kind: "order_status",
      ref: `refund_declined:${p.id}`,
      title: `Refund not approved: ${title}`,
      body: `Reason: ${e.reasons.join("; ")}.`,
      link: "/dashboard/wallet",
      wa: { template: "refund_declined", vars: [title, e.reasons.join("; ")] },
    });
    throw new ApiError(409, "refund_not_allowed", `A refund is not possible: ${e.reasons.join("; ")}.`);
  }
  const amount = toMinor(p.amount);
  // credit first (unique per payment: a double click cannot credit twice), then close the order
  try {
    await prisma.walletTransaction.create({
      data: {
        id: newId(),
        userId: user.user_id,
        amount: fromMinor(amount),
        kind: "refund",
        paymentId: p.id,
        courseId: p.courseId,
        reason,
        watchedPercent: e.watched,
        createdBy: user.user_id,
        createdAt: now(),
      },
    });
  } catch (err) {
    if ((err as { code?: string }).code === "P2002") throw Err.conflict("already_refunded", "this order was already refunded");
    throw err;
  }
  const course = await prisma.course.findFirst({ where: { id: p.courseId }, select: { title: true } }).catch(() => null);
  await adminSetPaymentStatus(p.id, "refunded", {
    note: `Refund to Laambad balance (student request): ${reason}`.slice(0, 500),
    // A49: WhatsApp "refund approved — added to your Laambad balance"
    wa: { template: "refund_approved", vars: [decodeHtmlEntities(course?.title ?? "your course"), waMoney(p.amount.toString(), p.currency)] },
  });
  return { ok: true, credited: amount, balance: await balanceMinor(user.user_id) };
}

/**
 * Takes `amount` cents from the balance inside a transaction (serialised per user with an advisory lock so
 * two purchases at once cannot spend the same money). Throws 409 insufficient_balance.
 */
export async function spend(
  tx: Prisma.TransactionClient,
  userId: string,
  amount: number,
  ref: { paymentId?: string; courseId?: string; examPrepPurchaseId?: string; reason: string }
) {
  await tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtext(${"wallet:" + userId}))`;
  const bal = await balanceMinor(userId, tx);
  if (bal < amount) throw new ApiError(409, "insufficient_balance", "Your Laambad balance is not enough for this purchase.");
  await tx.walletTransaction.create({
    data: {
      id: newId(),
      userId,
      amount: fromMinor(-amount),
      kind: "purchase",
      paymentId: ref.paymentId ?? null,
      courseId: ref.courseId ?? null,
      examPrepPurchaseId: ref.examPrepPurchaseId ?? null,
      reason: ref.reason,
      createdBy: userId,
      createdAt: now(),
    },
  });
  return bal - amount;
}

/** POST courses/:id/payments/wallet — buy a course with the balance (the same price as the checkout) */
export async function buyCourse(user: AuthUser, courseId: string, input: { coupon_code?: string }) {
  assertUuid(courseId, "course not found");
  const { course, amount, currency, couponId } = await checkoutAmount(courseId, input?.coupon_code, user.user_id);
  const existing = await findBestEnrollment(user.user_id, courseId);
  if (existing && hasCourseAccess(existing)) throw Err.alreadyEnrolled();
  await prerequisites.assertMet(user, courseId);
  if (amount <= 0) throw Err.invalidInput("this course is free: enroll without paying");
  const t = now();
  const paymentId = newId();
  const balance = await prisma.$transaction(async (tx) => {
    // F6: the coupon use is held and counted with the payment, under the coupon's lock
    await coupons.holdIn(tx, [couponId]);
    await tx.payment.create({
      data: {
        id: paymentId,
        userId: user.user_id,
        courseId,
        amount: fromMinor(amount),
        currency,
        status: "paid",
        provider: "wallet",
        couponId,
        paidAt: t,
        idempotencyKey: newId(),
        createdAt: t,
        updatedAt: t,
      },
    });
    const left = await spend(tx, user.user_id, amount, { paymentId, courseId, reason: `Course: ${decodeHtmlEntities(course.title)}` });
    await coupons.countUseIn(couponId, tx, { kind: "course", id: paymentId });
    return left;
  });
  await activateEnrollment(user.user_id, courseId, t);
  return { ok: true, payment_id: paymentId, status: "paid", amount, balance, course_slug: course.slug };
}

// ───────────── admin ─────────────

/** GET admin/wallet — refunds given and the balances people hold */
export async function adminOverview(user: AuthUser) {
  if (user.role !== "admin") throw Err.forbidden();
  const [refunds, balances] = await Promise.all([
    prisma.walletTransaction.findMany({ where: { kind: "refund" }, orderBy: { createdAt: "desc" }, take: 200 }),
    prisma.walletTransaction.groupBy({ by: ["userId"], _sum: { amount: true }, having: { amount: { _sum: { not: 0 } } }, orderBy: { _sum: { amount: "desc" } }, take: 200 }),
  ]);
  const userIds = [...new Set([...refunds.map((r) => r.userId), ...balances.map((b) => b.userId)])];
  const courseIds = [...new Set(refunds.map((r) => r.courseId).filter(Boolean) as string[])];
  const [users, courses] = await Promise.all([
    userIds.length ? prisma.user.findMany({ where: { id: { in: userIds } }, select: { id: true, name: true, email: true } }) : [],
    courseIds.length ? prisma.course.findMany({ where: { id: { in: courseIds } }, select: { id: true, title: true } }) : [],
  ]);
  const u = new Map(users.map((x) => [x.id, x]));
  const c = new Map(courses.map((x) => [x.id, decodeHtmlEntities(x.title)]));
  const total = balances.reduce((s, b) => s + (b._sum.amount ? toMinor(b._sum.amount) : 0), 0);
  return {
    rules: REFUND_RULES,
    total_balance: total,
    refunds: refunds.map((r) => ({
      id: r.id,
      user_name: u.get(r.userId)?.name ?? "—",
      user_email: u.get(r.userId)?.email ?? "",
      course_title: r.courseId ? c.get(r.courseId) ?? "—" : "—",
      amount: toMinor(r.amount),
      reason: r.reason,
      watched_percent: r.watchedPercent,
      created_at: r.createdAt.toISOString(),
    })),
    balances: balances.map((b) => ({
      user_id: b.userId,
      user_name: u.get(b.userId)?.name ?? "—",
      user_email: u.get(b.userId)?.email ?? "",
      balance: b._sum.amount ? toMinor(b._sum.amount) : 0,
    })),
  };
}

/** POST admin/wallet/adjust {user_id, amount (cents, + or −), reason} — a correction by an admin */
export async function adminAdjust(admin: AuthUser, input: { user_id?: unknown; amount?: unknown; reason?: unknown }) {
  if (admin.role !== "admin") throw Err.forbidden();
  const userId = String(input.user_id ?? "");
  assertUuid(userId, "user not found");
  const amount = Math.trunc(Number(input.amount));
  if (!Number.isFinite(amount) || amount === 0 || Math.abs(amount) > 1_000_000) throw Err.invalidInput("enter an amount");
  const reason = String(input.reason ?? "").trim().slice(0, 500);
  if (!reason) throw Err.invalidInput("write the reason");
  return prisma.$transaction(async (tx) => {
    await tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtext(${"wallet:" + userId}))`;
    const bal = await balanceMinor(userId, tx);
    if (bal + amount < 0) throw Err.invalidInput("the balance cannot go below 0");
    await tx.walletTransaction.create({
      data: { id: newId(), userId, amount: fromMinor(amount), kind: "adjust", reason, createdBy: admin.user_id, createdAt: now() },
    });
    return { ok: true, balance: bal + amount };
  });
}
