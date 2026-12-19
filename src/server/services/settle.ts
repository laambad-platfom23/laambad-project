/**
 * F1–F3: the one way an order becomes paid (or a WaafiPay order fails), for every product kind.
 *
 * `settlePaid()` is the single entry point used both by the WaafiPay checkouts (an APPROVED answer; a cart
 * settles all its rows at once) and by the admin approvals (course `completePayment` / "Completed", book
 * approve / "Completed", bundle approve, exam-prep "paid", and an admin coupon that brings a pending course /
 * book order to 0).
 *
 * F3: everything happens in ONE transaction: for each row, the status update from `pending` (the only
 * status a settle starts from, for WaafiPay and admins alike) → if it changed
 * no row, someone else settled it first: stop there for that row (no coupon count, no access) → coupon count
 * → enrolment / book / bundle / exam-prep access. Any failure rolls the whole settle back, so the rows stay
 * as they were (pending) and can be approved again. Messages to the student go out only after the commit.
 */
import { prisma, now, type Db } from "@/lib/db";
import { Err } from "@/lib/api/errors";
import { notifyBook, notifyEnrolled } from "@/server/notify";
import * as coupons from "./coupons";
import { openEnrollment } from "./payments";
import { notifyBundleOpen, openBundle } from "./bundles";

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
  /** An admin checked the money arrived (the admin pages call `assertSettleable` first). */
  | {
      by: "admin";
      /** WaafiPay / EVC / bank reference, cleaned; empty keeps the stored one */
      reference?: string;
      /** course: kept as the payment's note (refund_reason); book: the order note */
      note?: string;
    };

/**
 * For the admin pages, before an approval: only a pending order can be settled (a failed, cancelled or
 * refunded one is set back to Pending first). Already-paid orders are answered `already` before this.
 */
export function assertSettleable(status: string) {
  if (status !== "pending") throw Err.conflict("not_pending", "only a pending order can be completed: set it back to Pending first");
}

/** The order every transaction that changes several order rows takes their row locks in: by kind, then id. */
export function inLockOrder(orders: OrderRef[]): OrderRef[] {
  return [...orders].sort((a, b) => (a.kind === b.kind ? (a.id < b.id ? -1 : a.id > b.id ? 1 : 0) : a.kind < b.kind ? -1 : 1));
}

/** Messages to the student, sent once the settle has committed. */
type PostCommit = (() => void)[];

/**
 * Settles one order, or all rows of a cart together, in one transaction. Returns how many rows it marked
 * paid: fewer than asked means another settle got there first (and did the coupon count and access).
 */
export async function settlePaid(orders: OrderRef | OrderRef[], how: SettleHow): Promise<number> {
  // F5: rows are always changed in one order, so two transactions over the same cart wait instead of deadlocking
  const list = inLockOrder(Array.isArray(orders) ? orders : [orders]);
  const postCommit: PostCommit = [];
  const changed = await prisma.$transaction(
    async (tx) => {
      let n = 0;
      for (const order of list) n += await settleOne(tx, order, how, postCommit);
      return n;
    },
    { timeout: 20_000 }
  );
  for (const send of postCommit) send();
  return changed;
}

async function settleOne(tx: Db, order: OrderRef, how: SettleHow, postCommit: PostCommit): Promise<number> {
  switch (order.kind) {
    case "course":
      return settleCourse(tx, order.id, how, postCommit);
    case "book":
      return settleBook(tx, order.id, how, postCommit);
    case "bundle":
      return settleBundle(tx, order.id, how, postCommit);
    case "exam_prep":
      return settleExamPrep(tx, order.id, how);
  }
}

/**
 * WaafiPay refused the charge (or an admin found no payment in the WaafiPay portal, F5): a row still `pending`
 * fails, with the reason where the kind keeps one. Returns 1 when it failed the row, 0 when it was no longer pending.
 */
export async function failWaafi(order: OrderRef, note: string, db: Db = prisma): Promise<number> {
  const t = now();
  const where = { id: order.id, status: "pending" };
  switch (order.kind) {
    case "course":
      return (await db.payment.updateMany({ where, data: { status: "failed", refundReason: note, updatedAt: t } })).count;
    case "book":
      return (await db.bookOrder.updateMany({ where, data: { status: "failed", note, updatedAt: t } })).count;
    case "bundle":
      return (await db.bundleOrder.updateMany({ where, data: { status: "failed", note, updatedAt: t } })).count;
    case "exam_prep":
      return (await db.examPrepPurchase.updateMany({ where, data: { status: "failed", updatedAt: t } })).count;
  }
}

/**
 * WaafiPay approved but the settle rolled back: keep WaafiPay's transaction id on the rows still pending, so
 * the admin who approves them later sees it (an approval with no reference keeps it). Exam prep keeps the
 * payer number in its one reference column, so it gets nothing here (the id is in the log).
 */
export async function keepWaafiTransactionId(orders: OrderRef[], transactionId: string): Promise<void> {
  if (!transactionId) return;
  const t = now();
  for (const order of orders) {
    const where = { id: order.id, status: "pending" };
    const data = { transactionId, updatedAt: t };
    if (order.kind === "course") await prisma.payment.updateMany({ where, data });
    else if (order.kind === "book") await prisma.bookOrder.updateMany({ where, data });
    else if (order.kind === "bundle") await prisma.bundleOrder.updateMany({ where, data });
  }
}

function waafiTransactionId(how: Extract<SettleHow, { by: "waafi" }>) {
  return how.transactionId || how.fallbackTransactionId || null;
}

/** The fields the status update writes besides the status: WaafiPay's transaction id, or the admin's reference. */
function paidFields(how: SettleHow, t: Date) {
  return {
    status: "paid",
    paidAt: t,
    updatedAt: t,
    ...(how.by === "waafi" ? { transactionId: waafiTransactionId(how) } : how.reference ? { transactionId: how.reference } : {}),
  };
}


async function settleCourse(tx: Db, id: string, how: SettleHow, postCommit: PostCommit) {
  const t = now();
  const { count } = await tx.payment.updateMany({
    where: { id, status: "pending" },
    data: { ...paidFields(how, t), ...(how.by === "admin" && how.note ? { refundReason: how.note } : {}) },
  });
  if (count === 0) return 0;
  const p = await tx.payment.findUniqueOrThrow({ where: { id }, select: { userId: true, courseId: true, couponId: true } });
  await coupons.countUseIn(p.couponId, tx, { kind: "course", id });
  // G11: migrated guest-checkout payments have no user; there is nobody to enroll.
  const userId = p.userId;
  if (userId && (await openEnrollment(userId, p.courseId, t, tx))) postCommit.push(() => notifyEnrolled(userId, p.courseId));
  return count;
}

async function settleBook(tx: Db, id: string, how: SettleHow, postCommit: PostCommit) {
  const t = now();
  const { count } = await tx.bookOrder.updateMany({
    where: { id, status: "pending" },
    data: { ...paidFields(how, t), ...(how.by === "admin" && how.note ? { note: how.note } : {}) },
  });
  if (count === 0) return 0;
  // a book is the student's while a paid order exists: the status update is the access
  const o = await tx.bookOrder.findUniqueOrThrow({ where: { id }, include: { book: { select: { title: true } } } });
  await coupons.countUseIn(o.couponId, tx, { kind: "book", id });
  postCommit.push(() => notifyBook(o.userId, o.id, o.book?.title ?? "your book"));
  return count;
}

async function settleBundle(tx: Db, id: string, how: SettleHow, postCommit: PostCommit) {
  const t = now();
  const { count } = await tx.bundleOrder.updateMany({ where: { id, status: "pending" }, data: paidFields(how, t) });
  if (count === 0) return 0;
  const o = await tx.bundleOrder.findUniqueOrThrow({ where: { id }, select: { userId: true, bundleId: true } });
  const opened = await openBundle(o.userId, o.bundleId, tx);
  if (opened) postCommit.push(() => notifyBundleOpen(o.userId, id, opened));
  return count;
}

/** Exam prep has no coupon and no message; a paid purchase is the access (see exam-prep hasAccess). */
async function settleExamPrep(tx: Db, id: string, how: SettleHow) {
  const t = now();
  const { count } = await tx.examPrepPurchase.updateMany({
    where: { id, status: "pending" },
    // WaafiPay's transaction id replaces the payer number kept in provider_ref (none sent: the number stays)
    data: { status: "paid", paidAt: t, updatedAt: t, ...(how.by === "waafi" && how.transactionId ? { providerRef: how.transactionId } : {}) },
  });
  return count;
}
