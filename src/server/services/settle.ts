/**
 * F1–F3: the one way an order becomes paid (or a WaafiPay order fails), for every product kind.
 *
 * `settlePaid()` is the single entry point used both by the WaafiPay checkouts (an APPROVED answer) and by
 * the admin approvals (course `completePayment` / "Completed", book approve / "Completed", bundle approve,
 * exam-prep "paid", and an admin coupon that brings a pending course / book order to 0). Behind it there is one settle function per product kind: mark the row paid, then count
 * the coupon and open the product.
 *
 * This prefactor keeps each kind's behaviour exactly as it was before the shared path; F3 makes all of them
 * stop when the status update changed no row, and runs each settle in one transaction.
 */
import { prisma, now } from "@/lib/db";
import { notifyBook } from "@/server/notify";
import * as coupons from "./coupons";
import { activateEnrollment } from "./payments";
import { grantBundle } from "./bundles";

export type ProductKind = "course" | "book" | "bundle" | "exam_prep";

/** One order row: a course payment, a book order, a bundle order or an exam-prep purchase. */
export type OrderRef = { kind: ProductKind; id: string };

export type SettleHow =
  /** WaafiPay answered APPROVED: only a row still `pending` is marked paid. */
  | {
      by: "waafi";
      transactionId: string;
      /** stored when WaafiPay sent no transaction id (the cart keeps its CART-… reference) */
      fallbackTransactionId?: string;
    }
  /** An admin checked the money arrived. */
  | {
      by: "admin";
      /** WaafiPay / EVC / bank reference, cleaned; empty keeps the stored one */
      reference?: string;
      /** course: kept as the payment's note (refund_reason); book: the order note */
      note?: string;
      /** course, set to Completed by hand: forget an earlier refund date */
      clearRefundedAt?: boolean;
    };

/** How many rows the status update changed (0: the row was not in a state that could be settled). */
export async function settlePaid(order: OrderRef, how: SettleHow): Promise<number> {
  switch (order.kind) {
    case "course":
      return settleCourse(order.id, how);
    case "book":
      return settleBook(order.id, how);
    case "bundle":
      return settleBundle(order.id, how);
    case "exam_prep":
      return settleExamPrep(order.id, how);
  }
}

/** WaafiPay refused the charge: a row still `pending` fails, with WaafiPay's reason where the kind keeps one. */
export async function failWaafi(order: OrderRef, note: string): Promise<void> {
  const t = now();
  const where = { id: order.id, status: "pending" };
  switch (order.kind) {
    case "course":
      await prisma.payment.updateMany({ where, data: { status: "failed", refundReason: note, updatedAt: t } });
      return;
    case "book":
      await prisma.bookOrder.updateMany({ where, data: { status: "failed", note, updatedAt: t } });
      return;
    case "bundle":
      await prisma.bundleOrder.updateMany({ where, data: { status: "failed", note, updatedAt: t } });
      return;
    case "exam_prep":
      await prisma.examPrepPurchase.updateMany({ where, data: { status: "failed", updatedAt: t } });
      return;
  }
}

function waafiTransactionId(how: Extract<SettleHow, { by: "waafi" }>) {
  return how.transactionId || how.fallbackTransactionId || null;
}

async function settleCourse(id: string, how: SettleHow) {
  const t = now();
  let count: number;
  if (how.by === "waafi") {
    ({ count } = await prisma.payment.updateMany({
      where: { id, status: "pending" },
      data: { status: "paid", paidAt: t, transactionId: waafiTransactionId(how), updatedAt: t },
    }));
  } else {
    await prisma.payment.update({
      where: { id },
      data: {
        status: "paid",
        paidAt: t,
        updatedAt: t,
        ...(how.clearRefundedAt ? { refundedAt: null } : {}),
        ...(how.reference ? { transactionId: how.reference } : {}),
        ...(how.note ? { refundReason: how.note } : {}),
      },
    });
    count = 1;
  }
  const p = await prisma.payment.findUniqueOrThrow({ where: { id }, select: { userId: true, courseId: true, couponId: true } });
  await coupons.countUse(p.couponId);
  // G11: migrated guest-checkout payments have no user; there is nobody to enroll.
  if (p.userId) await activateEnrollment(p.userId, p.courseId, t);
  return count;
}

async function settleBook(id: string, how: SettleHow) {
  const t = now();
  let count: number;
  if (how.by === "waafi") {
    ({ count } = await prisma.bookOrder.updateMany({
      where: { id, status: "pending" },
      data: { status: "paid", paidAt: t, transactionId: waafiTransactionId(how), updatedAt: t },
    }));
  } else {
    await prisma.bookOrder.update({
      where: { id },
      data: {
        status: "paid",
        paidAt: t,
        updatedAt: t,
        ...(how.reference ? { transactionId: how.reference } : {}),
        ...(how.note ? { note: how.note } : {}),
      },
    });
    count = 1;
  }
  const o = await prisma.bookOrder.findUniqueOrThrow({ where: { id }, include: { book: { select: { title: true } } } });
  await coupons.countUse(o.couponId);
  notifyBook(o.userId, o.id, o.book?.title ?? "your book");
  return count;
}

async function settleBundle(id: string, how: SettleHow) {
  const t = now();
  const o = await prisma.bundleOrder.findUniqueOrThrow({ where: { id }, select: { userId: true, bundleId: true } });
  if (how.by === "waafi") {
    const { count } = await prisma.bundleOrder.updateMany({
      where: { id, status: "pending" },
      data: { status: "paid", paidAt: t, transactionId: waafiTransactionId(how), updatedAt: t },
    });
    if (count === 1) await grantBundle(o.userId, o.bundleId, id);
    return count;
  }
  await prisma.bundleOrder.update({
    where: { id },
    data: { status: "paid", paidAt: t, updatedAt: t, ...(how.reference ? { transactionId: how.reference } : {}) },
  });
  await grantBundle(o.userId, o.bundleId, id);
  return 1;
}

/** Exam prep has no coupon and no message; a paid purchase is the access (see exam-prep hasAccess). */
async function settleExamPrep(id: string, how: SettleHow) {
  const t = now();
  const { count } = await prisma.examPrepPurchase.updateMany({
    where: { id, status: "pending" },
    // WaafiPay's transaction id replaces the payer number kept in provider_ref (none sent: the number stays)
    data: { status: "paid", paidAt: t, updatedAt: t, ...(how.by === "waafi" && how.transactionId ? { providerRef: how.transactionId } : {}) },
  });
  return count;
}
