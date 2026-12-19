/**
 * A20 + F7 — Refund to account balance.
 *
 * A student asks for a refund of a course they paid for. When the rules are met the course closes and the
 * amount goes to their Laambad balance at once (no money is paid back); the balance pays for other courses
 * and Exam Preps. Rules (REFUND_RULES), decided by the server's own evidence (F7):
 *   - asked within `days` days of the payment,
 *   - no more than `maxVideosOpened` % of the course's VdoCipher videos opened (`video_opened_at`, ticket 04),
 *   - none of the course's files downloaded since the payment (audit_logs, resources.recordDownload),
 *   - no finished attempt on a quiz that counts toward the certificate,
 *   - "no retake": the same course was never refunded to this student before; no certificate.
 * The browser's watched % is still shown but decides nothing.
 * F7: the credit, the "refunded" status, the coupon give-back and the closed course are one transaction
 * (payments.moveOrderIn). One automatic refund per `autoEveryDays` days (Decision 6); a later request makes the
 * payment `refund_requested` and an admin approves it with the existing admin refund, or declines it.
 */
import { Prisma } from "@prisma/client";
import { prisma, newId, now, type Db } from "@/lib/db";
import { ApiError, Err } from "@/lib/api/errors";
import type { AuthUser } from "@/lib/auth/request";
import { assertUuid } from "@/lib/uuid";
import { fromMinor, toMinor } from "@/server/money";
import { decodeHtmlEntities } from "@/lib/html-entities";
import { activateEnrollment, checkoutAmount, moveOrderIn } from "./payments";
import { notifyAdminsRefundRequested, notifyOrderStatus } from "@/server/notify";
import * as coupons from "@/server/services/coupons";
import * as prerequisites from "@/server/services/prerequisites";
import { fileDownloadPrefix } from "@/server/services/resources";
import { findBestEnrollment, hasCourseAccess } from "@/server/enrollment-status";
import { fanOut } from "@/server/channels";
import { waMoney } from "@/server/wa-templates";

/** F7: one automatic refund per `autoEveryDays` days (Decision 6); more go to an admin */
export const REFUND_RULES = { days: 14, maxVideosOpened: 25, autoEveryDays: 90 };
const PAID = ["paid", "success", "completed"];
const DAY = 86_400_000;

/** balance in cents */
export async function balanceMinor(userId: string, tx: Prisma.TransactionClient | typeof prisma = prisma) {
  const r = await tx.walletTransaction.aggregate({ where: { userId }, _sum: { amount: true } });
  return r._sum.amount ? toMinor(r._sum.amount) : 0;
}

/** share of the course the browser says the student watched: every lesson counts 100 when completed, else its watched % (shown, decides nothing) */
async function watchedPercent(userId: string, courseId: string, db: Db) {
  const lessons = await db.lesson.findMany({
    where: { deletedAt: null, section: { courseId, deletedAt: null } },
    select: { id: true },
  });
  if (!lessons.length) return 0;
  const progress = await db.lessonProgress.findMany({
    where: { userId, deletedAt: null, lessonId: { in: lessons.map((l) => l.id) } },
    select: { completed: true, completedPercent: true },
  });
  const sum = progress.reduce((s, p) => s + (p.completed ? 100 : Math.min(100, Number(p.completedPercent))), 0);
  return Math.round(sum / lessons.length);
}

/**
 * F7: share of the course's VdoCipher video lessons the server issued this student an OTP for (ticket 04's
 * `video_opened_at`). A soft-deleted progress row still counts: the video was opened.
 */
async function videosOpenedPercent(userId: string, courseId: string, db: Db) {
  const lessons = await db.lesson.findMany({
    where: {
      deletedAt: null,
      section: { courseId, deletedAt: null },
      OR: [{ vdocipherVideoId: { not: null } }, { videoProvider: { equals: "vdocipher", mode: "insensitive" } }],
    },
    select: { id: true },
  });
  if (!lessons.length) return 0;
  const opened = await db.lessonProgress.count({
    where: { userId, lessonId: { in: lessons.map((l) => l.id) }, videoOpenedAt: { not: null } },
  });
  return Math.round((opened * 100) / lessons.length);
}

/** F7: the student finished an attempt on a quiz of the course that counts toward the certificate (the final quiz). */
async function finalQuizAttempted(userId: string, courseId: string, db: Db) {
  const n = await db.quizAttempt.count({
    where: { userId, deletedAt: null, finishedAt: { not: null }, quiz: { courseId, requiredForCert: true, deletedAt: null } },
  });
  return n > 0;
}

/** F7: the student got the address of one of the course's files since the payment (resources.recordDownload). */
async function fileDownloaded(userId: string, courseId: string, since: Date | null, db: Db) {
  const n = await db.auditLog.count({
    where: { userId, path: { startsWith: fileDownloadPrefix(courseId) }, ...(since ? { createdAt: { gte: since } } : {}) },
  });
  return n > 0;
}

type PaymentRow = { id: string; courseId: string; amount: Prisma.Decimal; status: string; paidAt: Date | null; createdAt: Date | null; provider: string };

/** F7: the refund rules, decided by the server's own evidence; the browser's watched % is returned for the page only. */
async function eligibility(userId: string, p: PaymentRow, refundedCourses: Set<string>, db: Db = prisma) {
  const paidAt = p.paidAt ?? p.createdAt;
  const reasons: string[] = [];
  if (p.status === "refund_requested") reasons.push("your refund request for this order is waiting for an admin");
  else if (!PAID.includes(p.status)) reasons.push("this order is not paid");
  if (toMinor(p.amount) <= 0) reasons.push("free orders cannot be refunded");
  const deadline = paidAt ? new Date(paidAt.getTime() + REFUND_RULES.days * DAY) : null;
  if (!deadline || deadline.getTime() < Date.now()) reasons.push(`more than ${REFUND_RULES.days} days have passed since the payment`);
  if (refundedCourses.has(p.courseId)) reasons.push("this course was already refunded once (no retake)");
  const [watched, videosOpened, finalQuiz, downloaded] = await Promise.all([
    watchedPercent(userId, p.courseId, db),
    videosOpenedPercent(userId, p.courseId, db),
    finalQuizAttempted(userId, p.courseId, db),
    fileDownloaded(userId, p.courseId, paidAt, db),
  ]);
  if (videosOpened > REFUND_RULES.maxVideosOpened) {
    reasons.push(`you opened ${videosOpened}% of the course's videos (the limit is ${REFUND_RULES.maxVideosOpened}%)`);
  }
  if (downloaded) reasons.push("you downloaded files of the course");
  if (finalQuiz) reasons.push("you took the course's final quiz");
  const cert = await db.certificate.count({ where: { userId, courseId: p.courseId, deletedAt: null } });
  if (cert) reasons.push("you already have the certificate of this course");
  return { eligible: reasons.length === 0, reasons, watched, videos_opened: videosOpened, deadline: deadline?.toISOString() ?? null };
}

async function refundedCourseIds(userId: string, db: Prisma.TransactionClient | typeof prisma = prisma) {
  const rows = await db.walletTransaction.findMany({ where: { userId, kind: "refund" }, select: { courseId: true } });
  return new Set(rows.map((r) => r.courseId).filter(Boolean) as string[]);
}

/** GET me/wallet — balance, history, and the course orders that can still be refunded */
export async function myWallet(user: AuthUser) {
  const since = new Date(Date.now() - (REFUND_RULES.days + 1) * DAY);
  const [balance, history, payments, refunded] = await Promise.all([
    balanceMinor(user.user_id),
    prisma.walletTransaction.findMany({ where: { userId: user.user_id }, orderBy: { createdAt: "desc" }, take: 50 }),
    prisma.payment.findMany({
      // F7: an order whose refund waits for an admin stays on the page (its reason says so)
      where: { userId: user.user_id, deletedAt: null, status: { in: [...PAID, "refund_requested"] }, OR: [{ paidAt: { gte: since } }, { paidAt: null, createdAt: { gte: since } }] },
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

/** automatic refunds this student took (their own requests, not the ones an admin approved) since `since` */
async function automaticRefundsSince(userId: string, since: Date, db: Prisma.TransactionClient) {
  return db.walletTransaction.count({ where: { userId, kind: "refund", createdBy: userId, createdAt: { gte: since } } });
}

type RefundOutcome = { kind: "declined"; reasons: string[] } | { kind: "refunded"; amount: number; closed: boolean } | { kind: "queued" };

/**
 * POST me/refunds {payment_id, reason} — checks the rules and, in ONE transaction (F7), credits the balance, marks
 * the payment refunded, gives the coupon use back and closes the course (payments.moveOrderIn). The payment row is
 * locked first, so a WaafiPay approval or an admin change of the same order waits for it (or it for them), and the
 * rules are checked on the status that is really there.
 * Decision 6: one automatic refund per 90 days. A later request is not refused: the payment becomes
 * `refund_requested` (the course stays open), the admins are told, and an admin approves it with the existing
 * admin refund (payments.adminSetPaymentStatus) or declines it.
 */
export async function requestRefund(user: AuthUser, input: { payment_id?: unknown; reason?: unknown }) {
  const paymentId = String(input.payment_id ?? "");
  assertUuid(paymentId, "order not found");
  const reason = String(input.reason ?? "").trim().slice(0, 1000);
  if (reason.length < 5) throw Err.invalidInput("tell us briefly why you want a refund");
  const p = await prisma.payment.findFirst({ where: { id: paymentId, userId: user.user_id, deletedAt: null } });
  if (!p) throw Err.notFound("order not found");
  const note = `Refund to Laambad balance (student request): ${reason}`.slice(0, 500);

  const outcome = await prisma.$transaction(
    async (tx): Promise<RefundOutcome> => {
      // this student's refunds and spending take turns, so the 90-day count cannot be passed twice at once
      await tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtext(${"wallet:" + user.user_id}))`;
      await tx.$executeRaw`SELECT 1 FROM payments WHERE id = ${p.id}::uuid FOR UPDATE`;
      const row = await tx.payment.findUniqueOrThrow({ where: { id: p.id } });
      const e = await eligibility(user.user_id, row, await refundedCourseIds(user.user_id, tx), tx);
      if (!e.eligible) return { kind: "declined", reasons: e.reasons };
      const t = now();
      if ((await automaticRefundsSince(user.user_id, new Date(t.getTime() - REFUND_RULES.autoEveryDays * DAY), tx)) > 0) {
        const { count } = await tx.payment.updateMany({
          where: { id: row.id, status: row.status },
          data: { status: "refund_requested", refundReason: note, updatedAt: t },
        });
        if (count === 0) throw Err.conflict("status_changed", "this order changed meanwhile: reload it and try again");
        return { kind: "queued" };
      }
      const closed = await moveOrderIn(tx, row, row.status, "refunded", {
        t,
        note,
        credit: { reason, watchedPercent: e.watched, createdBy: user.user_id },
      });
      return { kind: "refunded", amount: toMinor(row.amount), closed };
    },
    { timeout: 20_000 }
  );

  const course = await prisma.course.findFirst({ where: { id: p.courseId }, select: { title: true } }).catch(() => null);
  const title = decodeHtmlEntities(course?.title ?? "your course");
  if (outcome.kind === "declined") {
    // A49: WhatsApp "refund declined" with the reason (once per order; the page shows it too)
    fanOut([user.user_id], {
      kind: "order_status",
      ref: `refund_declined:${p.id}`,
      title: `Refund not approved: ${title}`,
      body: `Reason: ${outcome.reasons.join("; ")}.`,
      link: "/dashboard/wallet",
      wa: { template: "refund_declined", vars: [title, outcome.reasons.join("; ")] },
    });
    throw new ApiError(409, "refund_not_allowed", `A refund is not possible: ${outcome.reasons.join("; ")}.`);
  }
  if (outcome.kind === "queued") {
    const who = await prisma.user.findFirst({ where: { id: user.user_id }, select: { name: true } });
    await notifyAdminsRefundRequested(p.id, who?.name ?? "A student", title).catch(() => undefined);
    return {
      ok: true,
      queued: true,
      status: "refund_requested",
      message: `You already had a refund in the last ${REFUND_RULES.autoEveryDays} days, so an admin will review this request. The course stays open until then.`,
    };
  }
  // A49: WhatsApp "refund approved — added to your Laambad balance"
  notifyOrderStatus(user.user_id, p.id, title, "refunded", {
    kind: "course",
    note,
    closed: outcome.closed,
    wa: { template: "refund_approved", vars: [title, waMoney(p.amount.toString(), p.currency)] },
  });
  return { ok: true, credited: outcome.amount, balance: await balanceMinor(user.user_id) };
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
  const [requests, refunds, balances] = await Promise.all([
    // F7: refunds over the automatic limit, waiting for an admin (oldest first)
    prisma.payment.findMany({
      where: { status: "refund_requested", deletedAt: null },
      orderBy: { updatedAt: "asc" },
      take: 200,
      include: { user: { select: { name: true, email: true } }, course: { select: { title: true } } },
    }),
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
    requests: requests.map((p) => ({
      payment_id: p.id,
      user_name: p.user?.name ?? "—",
      user_email: p.user?.email ?? "",
      course_title: decodeHtmlEntities(p.course?.title ?? "—"),
      amount: toMinor(p.amount),
      reason: p.refundReason,
      paid_at: (p.paidAt ?? p.createdAt)?.toISOString() ?? null,
      requested_at: p.updatedAt?.toISOString() ?? null,
    })),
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
