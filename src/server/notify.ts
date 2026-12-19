/**
 * A4 — learning notifications: an in-app notification (notifications table) and, for important
 * events, an e-mail. Each e-mail is claimed in email_log first (unique user + kind + ref), so a
 * retry or a second trigger never sends it twice.
 *
 * Runs after the response (next/server `after`) when called inside a request, and never throws:
 * a failed e-mail must not break enrolment, payment or progress.
 */
import { after } from "next/server";
import { createHmac, timingSafeEqual } from "node:crypto";
import { prisma, newId, now } from "@/lib/db";
import { startupConfig } from "@/lib/config/runtime";
import { channelOn } from "@/server/notification-rules";
import { noticeMail, sendEmail } from "@/server/email";
import { fanOut, sendChannels } from "@/server/channels";
import { receiptNumber } from "@/lib/receipt-number";
import { decodeHtmlEntities } from "@/lib/html-entities";
import { waMoney, type WaMessage } from "@/server/wa-templates";

export function siteUrl() {
  return (process.env.NEXT_PUBLIC_APP_URL || process.env.APP_URL || "https://laambad.online").replace(/\/$/, "");
}

export type NotifyEvent = {
  userId: string;
  kind:
    | "enrolled"
    | "payment_rejected"
    | "certificate"
    | "book"
    | "reminder"
    | "discussion_reply"
    | "quiz_passed"
    | "course_approved"
    | "course_changes"
    | "live_session"
    | "bundle"
    | "assignment_submitted"
    | "assignment_graded"
    | "book_review"
    | "book_approved"
    | "book_changes"
    | "discussion_instructor"
    | "order_status"
    | "withdrawal"
    | "welcome"
    | "broadcast"
    | "qa_question"
    | "qa_answered"
    | "lesson_comment_reply"
    // A38
    | "affiliate_balance"
    | "badge_earned"
    // A44
    | "weekly_progress"
    | "monthly_progress"
    | "instructor_weekly"
    | "instructor_activity"
    | "instructor_deactivated"
    // A49
    | "instructor_accepted"
    | "affiliate_commission"
    | "assessment_due"
    // A68
    | "affiliate_approved"
    | "affiliate_rejected"
    // A83
    | "mentorship";
  ref: string;
  title: string;
  body: string;
  link?: string; // path on the site, e.g. /learn/<slug>
  /** A49: the event's own WhatsApp template ({{1}} = first name is added); false = not on WhatsApp */
  wa?: WaMessage | false;
  email?: {
    subject: string;
    lines: string[];
    cta?: string; // button label (goes to link)
    reminder?: boolean; // learning reminder: respects the opt-out + adds an unsubscribe link
  };
};

/** Signed link to turn reminder e-mails off without signing in. */
export function unsubscribeToken(userId: string) {
  return createHmac("sha256", startupConfig().unsubscribeSecret).update(`unsubscribe:${userId}`).digest("base64url").slice(0, 32);
}
export function checkUnsubscribeToken(userId: string, token: string) {
  const want = Buffer.from(unsubscribeToken(userId));
  const got = Buffer.from(String(token));
  return want.length === got.length && timingSafeEqual(want, got);
}

async function deliver(ev: NotifyEvent) {
  await deliverInAppAndEmail(ev);
  // A25: WhatsApp (opted-in numbers) + browser push
  await sendChannels([ev.userId], { kind: ev.kind, ref: ev.ref, title: ev.title, body: ev.body, link: ev.link, wa: ev.wa });
}

async function deliverInAppAndEmail(ev: NotifyEvent) {
  const t = now();
  // A18: an admin can turn each kind off (in-app and / or e-mail)
  const [inAppOn, emailOn] = await Promise.all([channelOn(ev.kind, "in_app"), ev.email ? channelOn(ev.kind, "email") : Promise.resolve(false)]);
  if (inAppOn) try {
    await prisma.notification.create({
      data: {
        id: newId(),
        userId: ev.userId,
        type: ev.kind,
        title: ev.title.slice(0, 512),
        body: ev.body,
        meta: ev.link ? { link: ev.link } : undefined,
        createdAt: t,
        updatedAt: t,
      },
    });
  } catch (e) {
    console.error("[notify] in-app failed:", (e as { code?: string })?.code ?? (e as Error)?.message);
  }
  if (!ev.email || !emailOn) return;
  try {
    const user = await prisma.user.findFirst({
      where: { id: ev.userId, deletedAt: null, isActive: true },
      select: { id: true, name: true, email: true, emailVerifiedAt: true, emailRemindersOffAt: true },
    });
    if (!user?.email || !user.emailVerifiedAt) return; // only to confirmed addresses (no bounces / spam traps)
    if (ev.email.reminder && user.emailRemindersOffAt) return;
    // claim first: the unique index makes a second claim fail → nothing is sent twice
    const logId = newId();
    try {
      await prisma.emailLog.create({ data: { id: logId, userId: user.id, kind: ev.kind, refKey: ev.ref.slice(0, 120), createdAt: t } });
    } catch {
      return; // already sent (or being sent) for this event
    }
    const url = ev.link ? `${siteUrl()}${ev.link}` : siteUrl();
    const sent = await sendEmail(
      noticeMail({
        to: user.email,
        name: user.name,
        subject: ev.email.subject,
        title: ev.title,
        lines: ev.email.lines,
        cta: ev.email.cta ? { label: ev.email.cta, url } : undefined,
        unsubscribeUrl: ev.email.reminder
          ? `${siteUrl()}/api/email/unsubscribe?u=${user.id}&t=${unsubscribeToken(user.id)}`
          : undefined,
      })
    );
    await prisma.emailLog.update({ where: { id: logId }, data: { ok: sent.ok } });
  } catch (e) {
    console.error("[notify] e-mail failed:", (e as { code?: string })?.code ?? (e as Error)?.message);
  }
}

/** Queue a notification after the response (or run it now outside a request, e.g. the cron job). */
export function notify(ev: NotifyEvent) {
  try {
    after(() => deliver(ev));
  } catch {
    void deliver(ev);
  }
}

/** Same, but waits (for the cron job, which must finish its work before returning). */
export async function notifyNow(ev: NotifyEvent) {
  await deliver(ev);
}

// ── ready-made events ──

export function notifyEnrolled(userId: string, courseId: string) {
  try {
    after(async () => {
      const c = await prisma.course.findFirst({ where: { id: courseId }, select: { title: true, slug: true } }).catch(() => null);
      if (!c) return;
      // A49: a paid enrolment = "payment successful" (amount + receipt number), else "enrolment confirmed"
      const paid = await prisma.payment
        .findFirst({
          where: { userId, courseId, deletedAt: null, status: { in: ["paid", "success", "completed"] }, amount: { gt: 0 }, updatedAt: { gte: new Date(Date.now() - 6 * 3_600_000) } },
          orderBy: { updatedAt: "desc" },
          select: { id: true, amount: true, currency: true, paidAt: true, createdAt: true },
        })
        .catch(() => null);
      const title = decodeHtmlEntities(c.title);
      const wa: WaMessage = paid
        ? { template: "payment_successful", vars: [waMoney(paid.amount.toString(), paid.currency), title, receiptNumber(paid.paidAt ?? paid.createdAt ?? new Date(), paid.id)] }
        : { template: "enrollment_confirmed", vars: [title] };
      await deliver({
        wa,
        userId,
        kind: "enrolled",
        ref: courseId,
        title: `You're enrolled: ${c.title}`,
        body: "Your course is open. Start with the first lesson whenever you are ready.",
        link: `/learn/${encodeURIComponent(c.slug)}`,
        email: {
          subject: `You're enrolled in ${c.title}`,
          lines: [`Your access to "${c.title}" is active.`, "You can start learning right away — your progress is saved automatically."],
          cta: "Start learning",
        },
      });
    });
  } catch {
    /* outside a request: skip */
  }
}

export function notifyPaymentRejected(userId: string, paymentId: string, courseTitle: string, reason?: string) {
  notify({
    userId,
    wa: { template: "payment_failed", vars: [courseTitle] },
    kind: "payment_rejected",
    ref: paymentId,
    title: `Payment not confirmed: ${courseTitle}`,
    body: reason ? `Reason: ${reason}` : "We could not confirm your payment. Contact us if you already paid.",
    link: "/dashboard/payments",
    email: {
      subject: `We could not confirm your payment for ${courseTitle}`,
      lines: [
        `We could not confirm your payment for "${courseTitle}".`,
        ...(reason ? [`Reason: ${reason}`] : []),
        "If you already sent the money, reply on WhatsApp with the sender number or the transaction ID and we will check again.",
      ],
      cta: "See my payments",
    },
  });
}

/** F7: an admin declined a refund the student asked for (over the automatic limit); the course stays open. */
export function notifyRefundDeclined(userId: string, paymentId: string, courseTitle: string, reason?: string) {
  const why = reason || "an admin reviewed it";
  notify({
    userId,
    kind: "order_status",
    ref: `refund_declined:${paymentId}`,
    wa: { template: "refund_declined", vars: [courseTitle, why] },
    title: `Refund not approved: ${courseTitle}`,
    body: `Reason: ${why}. The course stays open for you.`,
    link: "/dashboard/wallet",
  });
}

/** F7: a student asked for a refund over the automatic limit: the admins decide it on the Refunds page. */
export async function notifyAdminsRefundRequested(paymentId: string, studentName: string, courseTitle: string) {
  const admins = await prisma.user.findMany({ where: { deletedAt: null, isActive: true, role: { slug: "admin" } }, select: { id: true }, take: 20 });
  for (const a of admins) {
    notify({
      userId: a.id,
      kind: "order_status",
      ref: `refund_requested:${paymentId}`,
      title: `Refund request to review: ${courseTitle}`,
      body: `${studentName} asked for a refund to their balance. They already had an automatic refund in the last 90 days.`,
      link: "/dashboard/refunds",
    });
  }
}

/**
 * A49: a WaafiPay attempt was declined. The payer saw it on screen, so: WhatsApp "payment failed" (+ push), no
 * bell entry, at most once per item per day (the WhatsApp send is claimed in email_log by kind + ref).
 */
export function notifyPaymentFailed(userId: string, itemKey: string, itemTitle: string) {
  const day = new Date().toISOString().slice(0, 10);
  fanOut([userId], {
    kind: "payment_rejected",
    ref: `failed:${itemKey}:${day}`,
    title: `Payment did not go through: ${itemTitle}`,
    body: "You can try again from your cart.",
    link: "/cart",
    wa: { template: "payment_failed", vars: [itemTitle] },
  });
}

export function notifyCertificate(userId: string, certificateId: string, courseTitle: string, verificationId?: string) {
  notify({
    userId,
    // A49: the button opens laambad…/certificates/<verification id>
    wa: verificationId ? { template: "course_completed", vars: [courseTitle, verificationId] } : undefined,
    kind: "certificate",
    ref: certificateId,
    title: `Certificate ready: ${courseTitle}`,
    body: "Congratulations on finishing the course! Your certificate is ready to view and share.",
    link: `/dashboard/certificates/${certificateId}`,
    email: {
      subject: `🎓 Your certificate for ${courseTitle} is ready`,
      lines: [`Congratulations — you completed "${courseTitle}".`, "Your certificate is ready. You can download it and share its verification link."],
      cta: "View certificate",
    },
  });
}

/** Phase 2: an admin set an order to cancelled / refunded / back to pending (by hand). */
export function notifyOrderStatus(
  userId: string,
  orderId: string,
  itemTitle: string,
  to: "pending" | "cancelled" | "refunded",
  opts: { kind: "course" | "book"; note?: string; closed?: boolean; wa?: WaMessage | false }
) {
  const what = opts.kind === "book" ? "book" : "course";
  const title =
    to === "refunded"
      ? `Payment refunded: ${itemTitle}`
      : to === "cancelled"
        ? `Order cancelled: ${itemTitle}`
        : `Order waiting for confirmation: ${itemTitle}`;
  const first =
    to === "refunded"
      ? `Your payment for "${itemTitle}" was refunded.`
      : to === "cancelled"
        ? `Your order for "${itemTitle}" was cancelled.`
        : `Your order for "${itemTitle}" is waiting for payment confirmation again.`;
  const more = [
    ...(opts.closed ? [`The ${what} is closed for now.`] : []),
    ...(opts.note ? [`Note: ${opts.note}`] : []),
  ];
  notify({
    userId,
    kind: "order_status",
    ref: `${orderId}:${to}`,
    wa: opts.wa,
    title,
    body: [first, ...more].join(" "),
    link: "/dashboard/payments",
    // e-mail only for a final change (cancelled / refunded)
    email: to === "pending" ? undefined : { subject: title, lines: [first, ...more, "Questions? Message us on WhatsApp and we will help."], cta: "See my orders" },
  });
}

export function notifyBook(userId: string, orderId: string, bookTitle: string) {
  notify({
    userId,
    kind: "book",
    ref: orderId,
    title: `Your book is ready: ${bookTitle}`,
    body: "Your payment was confirmed. Open Books → My purchases to read it.",
    link: "/dashboard/books",
    email: {
      subject: `Your book "${bookTitle}" is ready`,
      lines: [`Your payment for "${bookTitle}" was confirmed.`, "You can read it in Books, on the site and in the app."],
      cta: "Open my books",
    },
  });
}
