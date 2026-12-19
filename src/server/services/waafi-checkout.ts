/**
 * F1–F3: the one WaafiPay checkout flow behind the five checkouts (course, cart, book, bundle, exam prep).
 *
 * Each checkout keeps its own price and access rules (and its own guards) and then calls `waafiCheckout()`:
 * take the user's payment lock (F1) → create the pending rows, each with the reference sent (F2), holding
 * their coupon uses (F6) → call
 * WaafiPay → settle (`settlePaid`, one transaction for all rows) or fail (`failWaafi`) → release the lock
 * (after an unclear answer it is kept until it expires). An approval whose settle fails is answered as
 * unknown: the rows stay pending for an admin. The checkout turns the outcome into its own answer.
 */
import type { BookOrder, BundleOrder, ExamPrepPurchase, Payment } from "@prisma/client";
import { prisma, newId, now, type Db } from "@/lib/db";
import { Err } from "@/lib/api/errors";
import { fromMinor } from "@/server/money";
import { waafiPurchase, type WaafiOutcome } from "@/server/waafipay";
import { failWaafi, keepWaafiTransactionId, settlePaid, type ProductKind } from "./settle";
import { releasePaymentLock, takePaymentLock } from "./payment-lock";
import * as coupons from "./coupons";

/** One thing being bought: its kind, its id (course / book / bundle / exam prep) and its price in cents. */
export type CheckoutLine = {
  kind: ProductKind;
  productId: string;
  amountMinor: number;
  currency: string;
  /** coupon applied to this line (bundles and exam preps take none) */
  couponId?: string | null;
};

export type CreatedRow =
  | { kind: "course"; row: Payment }
  | { kind: "book"; row: BookOrder }
  | { kind: "bundle"; row: BundleOrder }
  | { kind: "exam_prep"; row: ExamPrepPurchase };

type RowOf<K extends ProductKind> = Extract<CreatedRow, { kind: K }>["row"];

export type CheckoutResult = { outcome: WaafiOutcome; rows: CreatedRow[] };

/** The row of a one-product checkout. */
export function onlyRow<K extends ProductKind>(result: CheckoutResult, kind: K): RowOf<K> {
  const [created] = result.rows;
  if (result.rows.length !== 1 || created.kind !== kind) throw new Error(`expected one ${kind} row`);
  return created.row as RowOf<K>;
}

export async function waafiCheckout(input: {
  userId: string;
  /** payer wallet, international form without "+" (normalizeSomaliMobile) */
  msisdn: string;
  /** the charge currency (USD; the checkout checked it) */
  currency: string;
  /** what the payer sees on the prompt (cut to 120 characters by waafiPurchase) */
  description: string;
  lines: CheckoutLine[];
  /**
   * Cart: one charge for several rows, with a CART-… reference shown to the student and kept on the rows,
   * and a fresh id as the WaafiPay reference. Without it there is one line and its row id is the reference.
   */
  cartRef?: string;
}): Promise<CheckoutResult> {
  if (!input.lines.length) throw new Error("waafiCheckout: no lines");
  if (!input.cartRef && input.lines.length !== 1) throw new Error("waafiCheckout: several lines need a cart reference");

  // F2: the reference sent to WaafiPay, kept on every row. One product: its row id. A cart: a fresh id.
  const rowIds = input.lines.map(() => newId());
  const referenceId = input.cartRef ? newId() : rowIds[0];

  // F1: one WaafiPay prompt per user at a time, any product
  if (!(await takePaymentLock(input.userId, referenceId))) {
    throw Err.conflict("payment_in_progress", "Another payment is already waiting for your PIN. Check your phone or try again in a few minutes.");
  }
  // released once the outcome is known: approved, declined, or the checkout broke before an answer
  let promptMayBeOpen = false;
  try {
    const t = now();
    // F6: the coupon uses are checked (uses + young pending orders) and reserved by the rows, under the
    // coupon's lock, in one transaction: parallel checkouts cannot pass the limit together
    const rows = await prisma.$transaction(async (tx) => {
      await coupons.holdIn(tx, input.lines.map((l) => l.couponId));
      const created: CreatedRow[] = [];
      for (const [i, line] of input.lines.entries()) {
        created.push(await createPendingRow(tx, { id: rowIds[i], userId: input.userId, msisdn: input.msisdn, line, t, referenceId, cartRef: input.cartRef }));
      }
      return created;
    });

    const gatewayAnswer = await waafiPurchase({
      msisdn: input.msisdn,
      amountMinor: input.lines.reduce((s, l) => s + l.amountMinor, 0),
      currency: input.currency,
      referenceId,
      invoiceId: referenceId.replace(/-/g, "").slice(0, 20),
      description: input.description,
    });
    // unknown: the rows stay pending for an admin, and the lock stays until it expires: the PIN prompt
    // may still be open on the payer's phone
    promptMayBeOpen = gatewayAnswer.kind === "unknown";

    let outcome: WaafiOutcome = gatewayAnswer;
    if (gatewayAnswer.kind === "approved") {
      const orders = rows.map((r) => ({ kind: r.kind, id: r.row.id }));
      try {
        // F3: one transaction for every row (a cart is all or nothing)
        await settlePaid(orders, { by: "waafi", transactionId: gatewayAnswer.transactionId, fallbackTransactionId: input.cartRef });
      } catch (err) {
        // the money was taken but the settle rolled back: the rows stay pending for an admin to approve
        console.error(`[waafi-checkout] approved ref=${referenceId} tx=${gatewayAnswer.transactionId || "-"} but the settle failed`, err);
        outcome = { kind: "unknown", message: "settle failed" };
        await keepWaafiTransactionId(orders, gatewayAnswer.transactionId).catch((e) =>
          console.error(`[waafi-checkout] could not keep tx=${gatewayAnswer.transactionId} on ref=${referenceId}`, e)
        );
      }
    } else if (gatewayAnswer.kind === "declined") {
      const note = `waafipay ${gatewayAnswer.code}: ${gatewayAnswer.message}`.slice(0, 500);
      for (const r of rows) await failWaafi({ kind: r.kind, id: r.row.id }, note);
    }
    return { outcome, rows };
  } finally {
    if (!promptMayBeOpen) await releasePaymentLock(input.userId, referenceId);
  }
}

async function createPendingRow(db: Db, input: {
  id: string;
  userId: string;
  msisdn: string;
  line: CheckoutLine;
  t: Date;
  referenceId: string;
  cartRef?: string;
}): Promise<CreatedRow> {
  const { id, userId, msisdn, line, t, referenceId, cartRef } = input;
  const base = {
    id,
    userId,
    amount: fromMinor(line.amountMinor),
    currency: line.currency,
    status: "pending",
    providerReference: referenceId,
    createdAt: t,
    updatedAt: t,
  };
  switch (line.kind) {
    case "course":
      return {
        kind: "course",
        row: await db.payment.create({
          data: {
            ...base,
            courseId: line.productId,
            provider: "wafi",
            couponId: line.couponId ?? null,
            providerRefId: msisdn,
            idempotencyKey: cartRef ? `${cartRef}:${id}` : newId(),
          },
        }),
      };
    case "book":
      return {
        kind: "book",
        row: await db.bookOrder.create({
          data: {
            ...base,
            bookId: line.productId,
            provider: "wafi",
            providerRefId: msisdn,
            couponId: line.couponId ?? null,
            ...(cartRef ? { note: cartRef } : {}),
          },
        }),
      };
    case "bundle":
      return {
        kind: "bundle",
        row: await db.bundleOrder.create({ data: { ...base, bundleId: line.productId, provider: "wafi", providerRefId: msisdn } }),
      };
    case "exam_prep":
      return {
        kind: "exam_prep",
        row: await db.examPrepPurchase.create({ data: { ...base, examId: line.productId, provider: "waafi", providerRef: msisdn } }),
      };
  }
}
