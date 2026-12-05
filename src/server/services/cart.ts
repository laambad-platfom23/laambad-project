/**
 * A39 — paying for the whole cart at once (courses and books, one coupon).
 *
 * Every item keeps its own order row (a course payment or a book order), priced by the same rules as its own
 * checkout (sale / campaign price, then the coupon when it is valid for that item), so the Orders page,
 * refunds, earnings, affiliates and reports work unchanged. What is shared:
 *  - WaafiPay: ONE charge (one PIN) for the total; every row is settled together when it is approved.
 *  - Manual (EVC / bank): one request per item with the same sender and a shared CART reference.
 *  - Balance: the courses are paid from the balance one by one after checking the total fits.
 * A coupon that does not apply to an item is skipped for that item (not an error for the whole cart).
 */
import { randomBytes } from "node:crypto";
import { prisma, newId, now } from "@/lib/db";
import { ApiError, Err } from "@/lib/api/errors";
import type { AuthUser } from "@/lib/auth/request";
import { isUuid } from "@/lib/uuid";
import { decodeHtmlEntities } from "@/lib/html-entities";
import { fromMinor } from "@/server/money";
import { findBestEnrollment, hasCourseAccess } from "@/server/enrollment-status";
import { isWaafiPayConfigured, normalizeSomaliMobile, waafiPurchase } from "@/server/waafipay";
import { notifyBook, notifyPaymentFailed } from "@/server/notify";
import * as coupons from "./coupons";
import * as prerequisites from "./prerequisites";
import * as books from "./books";
import * as wallet from "./wallet";
import { activateEnrollment, checkoutAmount, createPayment } from "./payments";

export type CartItemInput = { kind?: unknown; id?: unknown };
type Line = {
  kind: "course" | "book";
  id: string;
  title: string;
  slug: string;
  amount: number; // cents, after price rules + coupon
  list: number; // cents, before the coupon
  currency: string;
  coupon_applied: boolean;
  coupon_id: string | null;
  /** why this item is left out (owned already, not found, prerequisite …) */
  skipped?: string;
};

function cleanItems(raw: unknown): { kind: "course" | "book"; id: string }[] {
  const list = Array.isArray(raw) ? raw : [];
  const out: { kind: "course" | "book"; id: string }[] = [];
  for (const r of list as CartItemInput[]) {
    const kind = r?.kind === "book" ? "book" : r?.kind === "course" ? "course" : null;
    const id = String(r?.id ?? "");
    if (!kind || !isUuid(id) || out.some((x) => x.kind === kind && x.id === id)) continue;
    out.push({ kind, id });
  }
  if (!out.length) throw Err.invalidInput("the cart is empty");
  if (out.length > 30) throw Err.invalidInput("at most 30 items at once");
  return out;
}

const message = (e: unknown) => (e instanceof ApiError ? e.message : "not available");

async function lineFor(user: AuthUser, it: { kind: "course" | "book"; id: string }, code: string | undefined): Promise<Line> {
  if (it.kind === "course") {
    let base: Awaited<ReturnType<typeof checkoutAmount>>;
    try {
      base = await checkoutAmount(it.id, undefined, user.user_id);
    } catch (e) {
      return { kind: "course", id: it.id, title: "Course", slug: "", amount: 0, list: 0, currency: "USD", coupon_applied: false, coupon_id: null, skipped: message(e) };
    }
    const line: Line = {
      kind: "course",
      id: it.id,
      title: decodeHtmlEntities(base.course.title),
      slug: base.course.slug,
      amount: base.amount,
      list: base.amount,
      currency: base.currency,
      coupon_applied: false,
      coupon_id: null,
    };
    const existing = await findBestEnrollment(user.user_id, it.id);
    if (existing && hasCourseAccess(existing)) return { ...line, skipped: "you are already enrolled" };
    try {
      await prerequisites.assertMet(user, it.id);
    } catch (e) {
      return { ...line, skipped: message(e) };
    }
    if (code) {
      try {
        const c = await checkoutAmount(it.id, code, user.user_id);
        if (c.couponId) Object.assign(line, { amount: c.amount, coupon_applied: true, coupon_id: c.couponId });
      } catch {
        /* the coupon is not for this course: full price */
      }
    }
    return line;
  }
  let b: Awaited<ReturnType<typeof books.buyable>>;
  try {
    b = await books.buyable(user, it.id);
  } catch (e) {
    return { kind: "book", id: it.id, title: "Book", slug: "", amount: 0, list: 0, currency: "USD", coupon_applied: false, coupon_id: null, skipped: message(e) };
  }
  const base = await books.priceWithCoupon(b, undefined, user.user_id);
  const line: Line = { kind: "book", id: b.id, title: b.title, slug: b.slug, amount: base.amount, list: base.amount, currency: b.currency, coupon_applied: false, coupon_id: null };
  if (code) {
    try {
      const c = await books.priceWithCoupon(b, code, user.user_id);
      if (c.couponId) Object.assign(line, { amount: c.amount, coupon_applied: true, coupon_id: c.couponId });
    } catch {
      /* not for this book */
    }
  }
  return line;
}

/** POST v1/cart/quote {items, coupon_code} — the price of every item and the total */
export async function quote(user: AuthUser, input: { items?: unknown; coupon_code?: unknown }) {
  const items = cleanItems(input.items);
  const code = String(input.coupon_code ?? "").trim() || undefined;
  const lines: Line[] = [];
  for (const it of items) lines.push(await lineFor(user, it, code));
  const buy = lines.filter((l) => !l.skipped);
  const currencies = [...new Set(buy.map((l) => l.currency.toUpperCase()))];
  const total = buy.reduce((s, l) => s + l.amount, 0);
  const list = buy.reduce((s, l) => s + l.list, 0);
  const balance = await wallet.balanceMinor(user.user_id).catch(() => 0);
  return {
    lines: lines.map(({ coupon_id: _c, ...l }) => (void _c, l)),
    total,
    list_total: list,
    saved: list - total,
    currency: currencies[0] ?? "USD",
    mixed_currency: currencies.length > 1,
    coupon: code ? { code, applied: buy.some((l) => l.coupon_applied), items: buy.filter((l) => l.coupon_applied).length } : null,
    balance,
    // the balance pays courses (books are paid with WaafiPay or manually)
    balance_can_pay: buy.length > 0 && buy.every((l) => l.kind === "course" || l.amount === 0) && balance >= total,
    _lines: buy,
  };
}

async function settleFreeLines(user: AuthUser, lines: Line[], code: string | undefined) {
  for (const l of lines.filter((x) => x.amount === 0)) {
    if (l.kind === "course") await createPayment(user, l.id, { coupon_code: l.coupon_applied ? code : undefined });
    else {
      const b = await books.buyable(user, l.id);
      await books.settleFree(user, b, l.coupon_id);
    }
  }
}

function cartRef() {
  return `CART-${randomBytes(3).toString("hex").toUpperCase()}`;
}

/** POST v1/cart/pay/waafi {items, coupon_code, phone} — ONE WaafiPay charge for the whole cart */
export async function payWaafi(user: AuthUser, input: { items?: unknown; coupon_code?: unknown; phone?: unknown }) {
  const q = await quote(user, input);
  const code = String(input.coupon_code ?? "").trim() || undefined;
  const lines = q._lines;
  if (!lines.length) throw Err.invalidInput("nothing in the cart can be bought");
  if (q.mixed_currency) throw Err.invalidInput("the cart has items in different currencies: pay them one by one");
  await settleFreeLines(user, lines, code);
  const paid = lines.filter((l) => l.amount > 0);
  if (!paid.length) return { outcome: "approved" as const, total: 0, message: "Everything in your cart is now yours." };
  if (!isWaafiPayConfigured()) throw new ApiError(503, "waafipay_not_configured", "WaafiPay is not available right now. Please use manual payment.");
  if (q.currency.toUpperCase() !== "USD") throw Err.invalidInput("WaafiPay accepts USD only");
  const msisdn = normalizeSomaliMobile(String(input.phone ?? ""));
  if (!msisdn) throw Err.invalidInput("enter a valid Somali mobile number (e.g. 61 234 5678)");

  const t = now();
  const since = new Date(t.getTime() - 10 * 60_000);
  const [recentP, recentB] = await Promise.all([
    prisma.payment.count({ where: { userId: user.user_id, provider: "wafi", createdAt: { gte: since }, deletedAt: null } }),
    prisma.bookOrder.count({ where: { userId: user.user_id, provider: "wafi", createdAt: { gte: since } } }),
  ]);
  if (recentP + recentB >= 10) throw new ApiError(429, "too_many_attempts", "Too many payment attempts. Please wait a few minutes.");

  const ref = cartRef();
  const total = paid.reduce((s, l) => s + l.amount, 0);
  const payIds: string[] = [];
  const orderIds: string[] = [];
  const bookTitle = new Map<string, string>();
  for (const l of paid) {
    const id = newId();
    if (l.kind === "course") {
      payIds.push(id);
      await prisma.payment.create({
        data: { id, userId: user.user_id, courseId: l.id, amount: fromMinor(l.amount), currency: l.currency, status: "pending", provider: "wafi", couponId: l.coupon_id, providerRefId: msisdn, idempotencyKey: `${ref}:${id}`, createdAt: t, updatedAt: t },
      });
    } else {
      orderIds.push(id);
      bookTitle.set(id, l.title);
      await prisma.bookOrder.create({
        data: { id, bookId: l.id, userId: user.user_id, amount: fromMinor(l.amount), currency: l.currency, status: "pending", provider: "wafi", providerRefId: msisdn, couponId: l.coupon_id, note: ref, createdAt: t, updatedAt: t },
      });
    }
  }
  const cartId = newId();
  const outcome = await waafiPurchase({
    msisdn,
    amountMinor: total,
    currency: q.currency,
    referenceId: cartId,
    invoiceId: cartId.replace(/-/g, "").slice(0, 20),
    description: `Laambad ${ref}: ${paid.length} items`.slice(0, 100),
  });
  const t2 = now();
  if (outcome.kind === "approved") {
    await prisma.payment.updateMany({ where: { id: { in: payIds }, status: "pending" }, data: { status: "paid", paidAt: t2, transactionId: outcome.transactionId || ref, updatedAt: t2 } });
    await prisma.bookOrder.updateMany({ where: { id: { in: orderIds }, status: "pending" }, data: { status: "paid", paidAt: t2, transactionId: outcome.transactionId || ref, updatedAt: t2 } });
    for (const l of paid) {
      await coupons.countUse(l.coupon_id);
      if (l.kind === "course") await activateEnrollment(user.user_id, l.id, t2);
    }
    for (const id of orderIds) notifyBook(user.user_id, id, bookTitle.get(id) ?? "your book");
    return { outcome: "approved" as const, total, reference: ref, message: "Payment received. Everything in your cart is now open." };
  }
  if (outcome.kind === "declined") {
    const note = `waafipay ${outcome.code}: ${outcome.message}`.slice(0, 500);
    await prisma.payment.updateMany({ where: { id: { in: payIds }, status: "pending" }, data: { status: "failed", refundReason: note, updatedAt: t2 } });
    await prisma.bookOrder.updateMany({ where: { id: { in: orderIds }, status: "pending" }, data: { status: "failed", note, updatedAt: t2 } });
    // A49: WhatsApp "payment failed" (once a day for the same cart)
    const what = paid.length === 1 ? paid[0].title : `${paid[0].title} and ${paid.length - 1} more`;
    notifyPaymentFailed(user.user_id, `cart:${paid.map((l) => l.id).sort().join(",")}`.slice(0, 100), what);
    return { outcome: "declined" as const, total, reference: ref, message: outcome.message };
  }
  return {
    outcome: "unknown" as const,
    total,
    reference: ref,
    message: "We could not confirm the payment yet. If money was taken from your account, your items open after we verify it.",
  };
}

/** POST v1/cart/pay/manual {items, coupon_code, sender_phone, reference} — one request per item, same CART reference */
export async function payManual(user: AuthUser, input: { items?: unknown; coupon_code?: unknown; sender_phone?: unknown; reference?: unknown }) {
  const q = await quote(user, input);
  const code = String(input.coupon_code ?? "").trim() || undefined;
  if (!q._lines.length) throw Err.invalidInput("nothing in the cart can be bought");
  const sender = String(input.sender_phone ?? "").trim();
  const ownRef = String(input.reference ?? "").replace(/[^\w\-./ #]/g, "").trim().slice(0, 40);
  if (!sender && !ownRef && q.total > 0) throw Err.invalidInput("enter the number you paid from, or the transaction / bank reference");
  const ref = cartRef();
  const reference = `${ownRef ? `${ownRef} ` : ""}${ref}`.slice(0, 64);
  for (const l of q._lines) {
    const coupon = l.coupon_applied ? code : undefined;
    if (l.kind === "course") await createPayment(user, l.id, { coupon_code: coupon, sender_phone: sender || undefined, reference });
    else if (l.amount === 0) await books.settleFree(user, await books.buyable(user, l.id), l.coupon_id);
    else await books.requestManual(user, l.id, { sender_phone: sender || undefined, reference, coupon_code: coupon });
  }
  return { ok: true, total: q.total, currency: q.currency, reference: ref, items: q._lines.length };
}

/** POST v1/cart/pay/wallet {items, coupon_code} — courses from the balance */
export async function payWallet(user: AuthUser, input: { items?: unknown; coupon_code?: unknown }) {
  const q = await quote(user, input);
  const code = String(input.coupon_code ?? "").trim() || undefined;
  if (!q._lines.length) throw Err.invalidInput("nothing in the cart can be bought");
  if (!q.balance_can_pay) throw Err.invalidInput(q.balance < q.total ? "your balance is not enough for the whole cart" : "books cannot be paid from the balance");
  await settleFreeLines(user, q._lines, code);
  for (const l of q._lines.filter((x) => x.amount > 0)) await wallet.buyCourse(user, l.id, { coupon_code: l.coupon_applied ? code : undefined });
  return { ok: true, total: q.total, balance: await wallet.balanceMinor(user.user_id) };
}
