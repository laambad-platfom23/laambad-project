/** Course payments: checkout price, manual / WaafiPay payments, admin decisions, refunds. (moved from misc.ts) */
import * as prerequisites from "./prerequisites";
import { notifyEnrolled, notifyOrderStatus, notifyPaymentFailed, notifyPaymentRejected, notifyRefundDeclined } from "@/server/notify";
import type { Prisma } from "@prisma/client";
import { waMoney, type WaMessage } from "@/server/wa-templates";
import { prisma, newId, now, type Db } from "@/lib/db";
import { ApiError, Err } from "@/lib/api/errors";
import { isWaafiPayConfigured, maskMobile, normalizeSomaliMobile } from "@/server/waafipay";
import { assertSettleable, settlePaid } from "./settle";
import { onlyRow, waafiCheckout } from "./waafi-checkout";
import { withLegacyPrice } from "@/server/legacy-prices";
import { fromMinor, toMinor } from "@/server/money";
import { findBestEnrollment, hasCourseAccess } from "@/server/enrollment-status";
import * as coupons from "@/server/services/coupons";
import { decodeHtmlEntities } from "@/lib/html-entities";
import { ser } from "@/server/serialize";
import type { AuthUser } from "@/lib/auth/request";

/**
 * Course payment statuses that count as paid (migrated rows use success / completed). F7: `refund_requested` is a
 * paid order whose refund waits for an admin: the student keeps the course until the admin decides.
 */
const PAYMENT_DONE = ["paid", "success", "completed", "refund_requested"];

/** Server-side price for a checkout (never trusts the browser): active pricing, then a valid coupon. */
export async function checkoutAmount(courseId: string, couponCode: string | undefined, userId: string, excludeOrderId?: string | null) {
  const course = await prisma.course.findFirst({
    where: { id: courseId, status: "published", deletedAt: null },
    select: { id: true, title: true, slug: true },
  });
  if (!course) throw Err.notFound("course not found");
  const pricing = withLegacyPrice(
    await prisma.coursePricing.findFirst({
      where: { courseId, isActive: true, deletedAt: null },
      orderBy: { updatedAt: "desc" },
    })
  );
  if (!pricing) throw Err.notFound("pricing not found");

  // amounts in integer cents here; stored as Decimal dollars (G1)
  let amount = pricing.isFree ? 0 : toMinor(pricing.discountPrice ?? pricing.price);
  let couponId: string | null = null;
  if (couponCode?.trim()) {
    // A11: the same rules as the preview (percent / fixed, scope, expiry, usage limit). A code that no
    // longer applies is an error: never take the full price while the student expects the discount.
    const r = await coupons.evaluate(couponCode, "course", amount, { courseId, userId, excludeOrderId, onSale: coupons.courseOnSale(pricing) });
    if (!r.valid) throw Err.invalidInput(`coupon: ${r.message}`);
    amount = r.amount_minor;
    couponId = r.coupon_id;
  }
  return { course, amount: Math.max(0, amount), currency: pricing.currency || "USD", couponId };
}

/** Give the user access after a settled payment (reuses the best existing enrollment row). */
export async function activateEnrollment(userId: string, courseId: string, t: Date) {
  if (await openEnrollment(userId, courseId, t)) notifyEnrolled(userId, courseId); // A4: in-app + e-mail, once per course
}

/**
 * The enrolment part of `activateEnrollment`, without the message, on any client (F3: inside the settle
 * transaction; the caller sends the message after it commits). true when it opened the course.
 */
export async function openEnrollment(userId: string, courseId: string, t: Date, db: Db = prisma): Promise<boolean> {
  const existing = await findBestEnrollment(userId, courseId, db);
  if (existing && hasCourseAccess(existing)) return false;
  if (existing) {
    await db.enrollment.update({
      where: { id: existing.id },
      data: { paymentStatus: "paid", status: "active", updatedAt: t },
    });
    return true;
  }
  await db.enrollment.create({
    data: {
      id: newId(),
      userId,
      courseId,
      status: "active",
      paymentStatus: "paid",
      enrolledAt: t,
      createdAt: t,
      updatedAt: t,
    },
  });
  return true;
}

function paymentView(row: {
  id: string;
  userId: string | null;
  courseId: string;
  amount: Parameters<typeof toMinor>[0];
  currency: string;
  status: string;
  provider: string;
  transactionId?: string | null;
}) {
  return ser({
    id: row.id,
    user_id: row.userId,
    course_id: row.courseId,
    amount: toMinor(row.amount),
    currency: row.currency,
    status: row.status,
    provider: row.provider,
    transaction_id: row.transactionId ?? undefined,
  });
}

/**
 * Manual payment request (EVC Plus to the institute number): the student sends the money, tells us the
 * sender number / transaction id, and an admin approves it on the Payments page. Free totals settle now.
 */
export async function createPayment(
  user: AuthUser,
  courseId: string,
  input?: { coupon_code?: string; provider?: string; sender_phone?: string; reference?: string }
) {
  // one open request per course: it is updated instead of piling up duplicates, and re-pricing it is not a
  // second use of its coupon (F6)
  const open = await prisma.payment.findFirst({
    where: { userId: user.user_id, courseId, provider: "offline", status: "pending", deletedAt: null },
    orderBy: { createdAt: "desc" },
  });
  const { amount, currency, couponId } = await checkoutAmount(courseId, input?.coupon_code, user.user_id, open?.id);
  const existing = await findBestEnrollment(user.user_id, courseId);
  if (existing && hasCourseAccess(existing)) throw Err.alreadyEnrolled();
  await prerequisites.assertMet(user, courseId); // A5

  // only manual requests are created here; WaafiPay goes through payWithWaafi (real charge)
  const provider = amount === 0 ? "free" : "offline";
  let senderPhone: string | null = null;
  if (amount > 0 && input?.sender_phone?.trim()) {
    senderPhone = normalizeSomaliMobile(input.sender_phone);
    if (!senderPhone) throw Err.invalidInput("enter a valid Somali mobile number for the sender");
  }
  const reference = (input?.reference ?? "").replace(/[^\w\-./ #]/g, "").trim().slice(0, 64) || null;

  const t = now();
  // F6: the coupon use is held (uses + young pending orders, under the coupon's lock) with the row write
  const row = await prisma.$transaction(async (tx) => {
    if (amount > 0 && open) {
      // the row lock first, then the coupon lock: the order settle takes them in
      const updated = await tx.payment.update({
        where: { id: open.id },
        data: {
          amount: fromMinor(amount),
          currency,
          couponId,
          providerRefId: senderPhone ?? open.providerRefId,
          transactionId: reference ?? open.transactionId,
          updatedAt: t,
        },
      });
      await coupons.holdIn(tx, [couponId], { exclude: [open.id] });
      return updated;
    }
    await coupons.holdIn(tx, [couponId]);
    const created = await tx.payment.create({
      data: {
        id: newId(),
        userId: user.user_id,
        courseId,
        amount: fromMinor(amount),
        currency,
        status: amount === 0 ? "paid" : "pending",
        provider,
        couponId,
        providerRefId: senderPhone,
        transactionId: reference,
        paidAt: amount === 0 ? t : null,
        idempotencyKey: newId(),
        createdAt: t,
        updatedAt: t,
      },
    });
    if (amount === 0) await coupons.countUseIn(couponId, tx, { kind: "course", id: created.id });
    return created;
  });
  if (amount === 0) await activateEnrollment(user.user_id, courseId, t);
  return paymentView(row);
}

/**
 * WaafiPay (EVC Plus / Zaad / Sahal): the payer gets a USSD prompt and confirms with the PIN.
 * The amount is computed here, the payment row is written before the charge (referenceId = row id), and
 * access is granted only on an APPROVED answer. An unclear answer leaves the row pending for an admin.
 */
export async function payWithWaafi(
  user: AuthUser,
  courseId: string,
  input: { phone?: string; coupon_code?: string }
) {
  const { course, amount, currency, couponId } = await checkoutAmount(courseId, input.coupon_code, user.user_id);
  const existing = await findBestEnrollment(user.user_id, courseId);
  if (existing && hasCourseAccess(existing)) throw Err.alreadyEnrolled();
  await prerequisites.assertMet(user, courseId); // A5
  if (amount === 0) {
    const free = await createPayment(user, courseId, { coupon_code: input.coupon_code });
    return { ...free, outcome: "approved" as const, course_slug: course.slug, message: "Enrolled" };
  }
  if (!isWaafiPayConfigured()) {
    throw new ApiError(503, "waafipay_not_configured", "WaafiPay is not available right now. Please use manual payment.");
  }
  if (currency.toUpperCase() !== "USD") throw Err.invalidInput("WaafiPay accepts USD only");
  const msisdn = normalizeSomaliMobile(input.phone);
  if (!msisdn) throw Err.invalidInput("enter a valid Somali mobile number (e.g. 61 234 5678)");

  // abuse / double-charge guards
  const t = now();
  const since10 = new Date(t.getTime() - 10 * 60_000);
  const since3 = new Date(t.getTime() - 3 * 60_000);
  const recent = await prisma.payment.findMany({
    where: { userId: user.user_id, provider: "wafi", createdAt: { gte: since10 }, deletedAt: null },
    select: { courseId: true, status: true, createdAt: true },
  });
  if (recent.length >= 5) {
    throw new ApiError(429, "too_many_attempts", "Too many payment attempts. Please wait a few minutes.");
  }
  if (recent.some((r) => r.courseId === courseId && r.status === "pending" && r.createdAt && r.createdAt >= since3)) {
    throw Err.conflict(
      "payment_in_progress",
      "A payment for this course is already waiting for your PIN. Check your phone or try again in a few minutes."
    );
  }

  const result = await waafiCheckout({
    userId: user.user_id,
    msisdn,
    currency,
    description: `Laambad course: ${decodeHtmlEntities(course.title)}`,
    lines: [{ kind: "course", productId: courseId, amountMinor: amount, currency, couponId }],
  });
  const row = onlyRow(result, "course");
  const outcome = result.outcome;

  if (outcome.kind === "approved") {
    return {
      ...paymentView({ ...row, status: "paid", transactionId: outcome.transactionId }),
      outcome: "approved" as const,
      course_slug: course.slug,
      message: "Payment received. Your course is now open.",
    };
  }
  if (outcome.kind === "declined") {
    notifyPaymentFailed(user.user_id, courseId, decodeHtmlEntities(course.title)); // A49
    return {
      ...paymentView({ ...row, status: "failed" }),
      outcome: "declined" as const,
      course_slug: course.slug,
      message: outcome.message,
    };
  }
  return {
    ...paymentView(row),
    outcome: "unknown" as const,
    course_slug: course.slug,
    message:
      "We could not confirm the payment yet. If money was taken from your account, the course will be opened after we verify it.",
  };
}

/** Admin: approve a pending payment after checking the money arrived → access (F3: pending only). */
export async function completePayment(paymentId: string, reference?: string) {
  const p = await prisma.payment.findFirst({ where: { id: paymentId, deletedAt: null } });
  if (!p) throw Err.notFound("payment not found");
  if (PAYMENT_DONE.includes(p.status)) return { ok: true, already: true };
  assertSettleable(p.status);
  const ref = (reference ?? "").replace(/[^\w\-./ #]/g, "").trim().slice(0, 64);
  // F3: 0 rows changed → another settle got there first (and opened the course)
  if (!(await settlePaid({ kind: "course", id: paymentId }, { by: "admin", reference: ref }))) return { ok: true, already: true };
  // G11: migrated guest-checkout payments have no user; there is nobody to enroll.
  if (!p.userId) return { ok: true, enrolled: false };
  return { ok: true };
}

/**
 * Admin (A11): put a coupon on a pending course order. The amount is recomputed from the course price;
 * at 0 the order is settled and the course opens for the student.
 */
export async function adminApplyCouponToPayment(paymentId: string, code: string) {
  const p = await prisma.payment.findFirst({ where: { id: paymentId, deletedAt: null } });
  if (!p) throw Err.notFound("payment not found");
  if (p.status !== "pending") throw Err.conflict("not_pending", "only pending orders can get a coupon");
  const pricing = withLegacyPrice(
    await prisma.coursePricing.findFirst({ where: { courseId: p.courseId, isActive: true, deletedAt: null }, orderBy: { updatedAt: "desc" } })
  );
  if (!pricing) throw Err.notFound("pricing not found");
  const list = pricing.isFree ? 0 : toMinor(pricing.discountPrice ?? pricing.price);
  const r = await coupons.evaluate(code, "course", list, {
    courseId: p.courseId,
    userId: p.userId,
    excludeOrderId: p.id,
    onSale: coupons.courseOnSale(pricing),
  });
  if (!r.valid) throw Err.invalidInput(`coupon: ${r.message}`);
  const t = now();
  // F6: the order takes the coupon only while a use is free (its own reservation aside), under the coupon's lock
  await prisma.$transaction(async (tx) => {
    await tx.payment.update({ where: { id: p.id }, data: { amount: fromMinor(r.amount_minor), couponId: r.coupon_id, updatedAt: t } });
    await coupons.holdIn(tx, [r.coupon_id], { exclude: [p.id] });
  });
  if (r.amount_minor === 0) {
    await settlePaid({ kind: "course", id: p.id }, { by: "admin" });
    return { ok: true, status: "paid", amount: 0 };
  }
  return { ok: true, status: "pending", amount: r.amount_minor };
}

/** Admin: reject a pending payment request (money not received). Does not touch existing access. */
export async function rejectPayment(paymentId: string, reason?: string) {
  const p = await prisma.payment.findFirst({ where: { id: paymentId, deletedAt: null } });
  if (!p) throw Err.notFound("payment not found");
  if (p.status !== "pending") throw Err.conflict("not_pending", "only pending payments can be rejected");
  await prisma.payment.update({
    where: { id: paymentId },
    data: { status: "failed", refundReason: (reason || "rejected by admin").slice(0, 500), updatedAt: now() },
  });
  if (p.userId) {
    const c = await prisma.course.findFirst({ where: { id: p.courseId }, select: { title: true } });
    notifyPaymentRejected(p.userId, p.id, decodeHtmlEntities(c?.title ?? "your course"), reason?.trim() || undefined);
  }
  return { ok: true };
}

/**
 * Phase 2: a paid course order was cancelled / refunded / set back to pending by an admin → the course closes
 * for the student, unless they also have it another way (another paid order, a paid diploma). Progress,
 * notes and certificates stay; completing the order again re-opens the same enrolment.
 */
async function closeCourseAccess(
  userId: string,
  courseId: string,
  exceptPaymentId: string,
  to: "pending" | "cancelled" | "refunded",
  db: Db = prisma
) {
  const [otherPaid, diploma] = await Promise.all([
    db.payment.count({ where: { userId, courseId, deletedAt: null, status: { in: PAYMENT_DONE }, id: { not: exceptPaymentId } } }),
    db.bundleOrder.count({ where: { userId, status: { in: PAYMENT_DONE }, bundle: { courses: { some: { courseId } } } } }),
  ]);
  if (otherPaid || diploma) return false;
  const r = await db.enrollment.updateMany({
    where: { userId, courseId, deletedAt: null, paymentStatus: { equals: "paid", mode: "insensitive" } },
    data: { paymentStatus: to, updatedAt: now() },
  });
  return r.count > 0;
}

/** F7: the balance credit of a refund to the Laambad balance, written in the refund's transaction. */
export type BalanceCredit = { reason: string; watchedPercent: number | null; createdBy: string | null };

type OrderRow = { id: string; userId: string | null; courseId: string; couponId: string | null; amount: Prisma.Decimal };

/**
 * F3 + F7: moves a course order from `from` to `to` on the caller's transaction, all or nothing: the status update
 * (only from the status read: 0 rows → 409 status_changed), the balance credit when one is given (unique per
 * payment → 409 already_refunded), and for an order that was paid the coupon give-back and the closed course.
 * Returns true when the course closed.
 */
export async function moveOrderIn(
  tx: Prisma.TransactionClient,
  p: OrderRow,
  from: string,
  to: "pending" | "cancelled" | "refunded",
  opts: { t: Date; reference?: string; note?: string; credit?: BalanceCredit }
) {
  const { t, reference: ref, note, credit } = opts;
  const { count } = await tx.payment.updateMany({
    where: { id: p.id, status: from },
    data: {
      status: to,
      refundedAt: to === "refunded" ? t : null,
      ...(to === "pending" ? { paidAt: null } : {}),
      ...(ref ? { transactionId: ref } : {}),
      ...(note ? { refundReason: note } : {}),
      updatedAt: t,
    },
  });
  if (count === 0) throw Err.conflict("status_changed", "this order changed meanwhile: reload it and try again");
  if (credit && p.userId) {
    try {
      await tx.walletTransaction.create({
        data: {
          id: newId(),
          userId: p.userId,
          amount: p.amount,
          kind: "refund",
          paymentId: p.id,
          courseId: p.courseId,
          reason: credit.reason,
          watchedPercent: credit.watchedPercent,
          createdBy: credit.createdBy,
          createdAt: t,
        },
      });
    } catch (err) {
      if ((err as { code?: string }).code === "P2002") throw Err.conflict("already_refunded", "this order was already refunded");
      throw err;
    }
  }
  if (!PAYMENT_DONE.includes(from)) return false;
  await coupons.releaseUseIn(p.couponId, tx);
  return p.userId ? closeCourseAccess(p.userId, p.courseId, p.id, to, tx) : false;
}

/**
 * Admin (Phase 2): put a course order in another status by hand — e.g. WaafiPay took the money but the order
 * failed, or the money was given back. Completed opens the course; Pending / Cancelled / Refunded of a PAID
 * order closes it again (see closeCourseAccess) and gives the coupon use back.
 * Nothing is sent to WaafiPay: giving money back is done outside Laambad.
 * F7: an order whose student asked for a refund to the balance (`refund_requested`, over the automatic limit):
 * Refunded approves it (the balance is credited in the same transaction), Completed declines it (the order is paid
 * again, nothing else changes).
 */
export async function adminSetPaymentStatus(
  paymentId: string,
  to: "paid" | "pending" | "cancelled" | "refunded",
  input: { reference?: string; note?: string; wa?: WaMessage | false; by?: string } = {}
) {
  const p = await prisma.payment.findFirst({ where: { id: paymentId, deletedAt: null } });
  if (!p) throw Err.notFound("payment not found");
  const from = p.status;
  const wasPaid = PAYMENT_DONE.includes(from);
  const t = now();
  const ref = (input.reference ?? "").replace(/[^\w\-./ #]/g, "").trim().slice(0, 64);
  const note = (input.note ?? "").trim().slice(0, 500);
  const course = async () => decodeHtmlEntities((await prisma.course.findFirst({ where: { id: p.courseId }, select: { title: true } }))?.title ?? "your course");
  if (to === "paid" && from === "refund_requested") {
    const { count } = await prisma.payment.updateMany({ where: { id: p.id, status: from }, data: { status: "paid", updatedAt: t } });
    if (count === 0) throw Err.conflict("status_changed", "this order changed meanwhile: reload it and try again");
    if (p.userId) notifyRefundDeclined(p.userId, p.id, await course(), note || undefined);
    return { ok: true, from, status: "paid" };
  }
  if (to === "paid") {
    if (wasPaid) return { ok: true, already: true, from, status: from };
    assertSettleable(from);
    // F3: 0 rows changed → another settle got there first
    const changed = await settlePaid({ kind: "course", id: p.id }, { by: "admin", reference: ref, note });
    return changed ? { ok: true, from, status: "paid" } : { ok: true, already: true, from, status: "paid" };
  }
  if (from === to) return { ok: true, already: true, from, status: from };
  // F7: approving a refund the student asked for credits their balance, as the automatic refund does
  const credit: BalanceCredit | undefined =
    from === "refund_requested" && to === "refunded"
      ? { reason: (p.refundReason ?? "refund approved by an admin").slice(0, 1000), watchedPercent: null, createdBy: input.by ?? null }
      : undefined;
  // F3: one transaction, and only from the status read above: a settle or another change that came in
  // meanwhile makes this one stop (no second coupon release, no access closed for a row that is not paid)
  const closed = await prisma.$transaction((tx) => moveOrderIn(tx, p, from, to, { t, reference: ref, note, credit }));
  if (p.userId && (to !== "pending" || closed)) {
    const title = await course();
    // A49: an approved refund to the balance gets the same WhatsApp message as the automatic one
    const wa = credit ? { template: "refund_approved" as const, vars: [title, waMoney(p.amount.toString(), p.currency)] } : input.wa;
    notifyOrderStatus(p.userId, p.id, title, to, { kind: "course", note: note || undefined, closed, wa });
  }
  return { ok: true, from, status: to, access_closed: closed };
}

/** Admin: refund a course payment. F3 (SEC PAY-004): the same path as "Refunded" by hand, so access closes. */
export async function refundPayment(paymentId: string, reason?: string, by?: string) {
  const r = await adminSetPaymentStatus(paymentId, "refunded", { note: reason, by });
  return { ok: true, already: r.already ?? false, access_closed: r.access_closed ?? false };
}

export async function listMyPayments(userId: string) {
  const rows = await prisma.payment.findMany({
    where: { userId, deletedAt: null },
    orderBy: { createdAt: "desc" },
    include: { course: { select: { title: true, slug: true } } },
  });
  return ser(
    rows.map((p) => ({
      id: p.id,
      user_id: p.userId,
      course_id: p.courseId,
      course_title: p.course ? decodeHtmlEntities(p.course.title) : undefined,
      course_slug: p.course?.slug,
      amount: toMinor(p.amount),
      payer_phone: p.providerRefId && /^252\d{9}$/.test(p.providerRefId) ? maskMobile(p.providerRefId) : undefined,
      note: p.status === "failed" ? p.refundReason ?? undefined : undefined,
      currency: p.currency,
      status: p.status,
      provider: p.provider,
      transaction_id: p.transactionId ?? undefined,
      paid_at: p.paidAt?.toISOString() ?? null,
      refunded_at: p.refundedAt?.toISOString() ?? null,
      created_at: p.createdAt?.toISOString(),
    }))
  );
}

/** Admin "Orders" tab: payments still waiting for a decision (manual EVC requests, unconfirmed WaafiPay). Newest first. */
export async function adminPendingPayments() {
  const where = { deletedAt: null, status: "pending" };
  const [total, rows] = await Promise.all([
    prisma.payment.count({ where }),
    prisma.payment.findMany({
      where,
      take: 200,
      orderBy: { createdAt: "desc" },
      include: {
        user: { select: { id: true, name: true, email: true, phone: true } },
        course: { select: { id: true, title: true, slug: true } },
      },
    }),
  ]);
  return {
    total,
    data: ser(
      rows.map((p) => ({
        id: p.id,
        user_id: p.userId,
        course_id: p.courseId,
        course_title: p.course ? decodeHtmlEntities(p.course.title) : undefined,
        course_slug: p.course?.slug,
        student_name: p.user?.name ?? (p.userId ? undefined : "Guest checkout"),
        student_email: p.user?.email ?? undefined,
        student_phone: p.user?.phone ?? undefined,
        transaction_id: p.transactionId ?? undefined,
        payer_phone: p.providerRefId && /^252\d{9}$/.test(p.providerRefId) ? `+${p.providerRefId}` : undefined,
        amount: toMinor(p.amount),
        currency: p.currency,
        status: p.status,
        provider: p.provider,
        created_at: p.createdAt?.toISOString(),
      }))
    ),
  };
}

export async function adminListPayments(page = 1, pageSize = 20) {
  const take = Math.min(Math.max(pageSize, 1), 100);
  const skip = (Math.max(page, 1) - 1) * take;
  const where = { deletedAt: null };
  const [total, rows] = await Promise.all([
    prisma.payment.count({ where }),
    prisma.payment.findMany({
      where,
      skip,
      take,
      orderBy: { createdAt: "desc" },
      include: {
        user: { select: { id: true, name: true, email: true } },
        course: { select: { id: true, title: true, slug: true } },
      },
    }),
  ]);
  return {
    data: ser(
      rows.map((p) => ({
        id: p.id,
        user_id: p.userId,
        course_id: p.courseId,
        course_title: p.course ? decodeHtmlEntities(p.course.title) : undefined,
        course_slug: p.course?.slug,
        student_name: p.user?.name ?? (p.userId ? undefined : "Guest checkout"),
        student_email: p.user?.email ?? undefined,
        transaction_id: p.transactionId ?? undefined,
        // payer / sender wallet number (WaafiPay or manual EVC request): admin sees it in full
        payer_phone: p.providerRefId && /^252\d{9}$/.test(p.providerRefId) ? `+${p.providerRefId}` : undefined,
        note: p.status === "failed" ? p.refundReason ?? undefined : undefined,
        paid_at: p.paidAt?.toISOString() ?? null,
        refunded_at: p.refundedAt?.toISOString() ?? null,
        amount: toMinor(p.amount),
        currency: p.currency,
        status: p.status,
        provider: p.provider,
        // G11: guest checkout (no account) — the UI must tolerate a null user
        user: p.user ?? null,
        is_guest: !p.userId,
        course: p.course,
        created_at: p.createdAt?.toISOString(),
      }))
    ),
    total,
    page: Math.max(page, 1),
  };
}

export async function approveOfflineEnrollment(enrollmentId: string) {
  const e = await prisma.enrollment.findFirst({ where: { id: enrollmentId, deletedAt: null } });
  if (!e) throw Err.notFound("enrollment not found");
  const t = now();
  if (!hasCourseAccess(e)) notifyEnrolled(e.userId, e.courseId);
  await prisma.enrollment.update({
    where: { id: enrollmentId },
    data: { paymentStatus: "paid", status: "active", updatedAt: t },
  });
  await prisma.payment.create({
    data: {
      id: newId(),
      userId: e.userId,
      courseId: e.courseId,
      amount: fromMinor(0),
      currency: "USD",
      status: "paid",
      provider: "offline",
      paidAt: t,
      createdAt: t,
      updatedAt: t,
    },
  });
  return { ok: true };
}
