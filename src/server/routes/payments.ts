/**
 * Course payments, orders, coupons, wallet and refunds.
 * Called in order by server/router.ts: returns the answer of the first route that matches, or undefined.
 */
import { json, paginated, personalJson } from "@/lib/api/response";
import { requireAuth, requireRole, requireAdminOr } from "@/lib/auth/request";
import * as auth from "@/server/services/auth";
import * as courses from "@/server/services/courses";
import * as payments from "@/server/services/payments";
import * as wallet from "@/server/services/wallet";
import * as orders from "@/server/services/orders";
import * as unconfirmed from "@/server/services/unconfirmed-payments";
import * as coupons from "@/server/services/coupons";
import { parseBody } from "@/server/validation";
import { cartBody, coursePaymentBody, unconfirmedPaymentBody, waafiPaymentBody, walletPaymentBody } from "@/server/validation/payments";
import * as cart from "@/server/services/cart";
import { type RouteContext, readJson, pageParams } from "./context";

export async function handle(ctx: RouteContext): Promise<Response | undefined> {
  const { req, method, v1, url } = ctx;
  if (v1 === "admin/payments/pending" && method === "GET") {
    const user = await requireAuth(req);
    requireRole(user, "admin");
    return json(await payments.adminPendingPayments());
  }
  if (v1 === "admin/payments/pending-count" && method === "GET") {
    const user = await requireAuth(req);
    requireRole(user, "admin");
    return json(await orders.pendingCount()); // A11: course + book orders
  }
  // ── A11: one list of orders (courses + books), 12 per page ──
  if (v1 === "admin/orders" && method === "GET") {
    const user = await requireAuth(req);
    requireRole(user, "admin");
    const { page, pageSize } = pageParams(url);
    return json(
      await orders.adminOrders(
        { status: orders.parseStatus(url.searchParams.get("status")), kind: orders.parseKind(url.searchParams.get("type")), q: url.searchParams.get("q") },
        page,
        url.searchParams.get("page_size") ? pageSize : 12
      )
    );
  }
  if (v1.match(/^admin\/orders\/(course|book)\/[^/]+\/status$/) && method === "POST") {
    const user = await requireAuth(req);
    requireRole(user, "admin");
    const [, , kind, id] = v1.split("/"); // admin / orders / <kind> / <id> / status
    const body = (await readJson<{ status?: string; reference?: string; note?: string }>(req).catch(() => ({}))) as {
      status?: string;
      reference?: string;
      note?: string;
    };
    return json(
      await orders.setStatus(user, kind as orders.OrderKind, id, body.status, {
        reference: body.reference,
        note: body.note,
        ip: req.headers.get("x-forwarded-for")?.split(",")[0]?.trim() || null,
        userAgent: req.headers.get("user-agent"),
      })
    );
  }
  if (v1.match(/^admin\/orders\/(course|book)\/[^/]+\/(approve|reject|coupon)$/) && method === "POST") {
    const user = await requireAuth(req);
    requireRole(user, "admin");
    const [, , kind, id, action] = v1.split("/"); // admin / orders / <kind> / <id> / <action>
    const body = (await readJson<{ reference?: string; reason?: string; code?: string }>(req).catch(() => ({}))) as {
      reference?: string;
      reason?: string;
      code?: string;
    };
    const k = kind as orders.OrderKind;
    if (action === "approve") return json(await orders.approve(k, id, body.reference));
    if (action === "reject") return json(await orders.reject(k, id, body.reason));
    return json(await orders.applyCoupon(k, id, body.code));
  }
  // ── F5: WaafiPay payments with no clear answer after 10 minutes (search the reference in the WaafiPay portal) ──
  if (v1 === "admin/unconfirmed-payments" && method === "GET") {
    const user = await requireAuth(req);
    requireRole(user, "admin");
    return json(await unconfirmed.listUnconfirmed());
  }
  if (v1.match(/^admin\/unconfirmed-payments\/[a-z_]+\/[^/]+\/(approve|fail)$/) && method === "POST") {
    const user = await requireAuth(req);
    requireRole(user, "admin");
    const [, , kind, id, action] = v1.split("/"); // admin / unconfirmed-payments / <kind> / <id> / <action>
    const body = parseBody(unconfirmedPaymentBody, await readJson(req).catch(() => ({})));
    return json(
      action === "approve"
        ? await unconfirmed.approveUnconfirmed(kind, id, { reference: body.reference })
        : await unconfirmed.failUnconfirmed(kind, id, { note: body.note })
    );
  }
  if (v1 === "admin/payments" && method === "GET") {
    const user = await requireAuth(req);
    requireRole(user, "admin");
    const { page, pageSize } = pageParams(url);
    const result = await payments.adminListPayments(page, pageSize);
    return paginated(result.data, result.total, result.page);
  }
  // ── A11: coupons (courses and books) ──
  if (v1 === "admin/coupons" && method === "GET") {
    const user = await requireAuth(req);
    requireAdminOr(user, "discounts");
    const { page } = pageParams(url);
    return json(await coupons.adminList({ q: url.searchParams.get("q"), status: url.searchParams.get("status"), page: Math.max(1, page), pageSize: 12 }));
  }
  if (v1 === "admin/coupons" && method === "POST") {
    const user = await requireAuth(req);
    requireAdminOr(user, "discounts");
    return json(await coupons.adminCreate(await readJson(req)), 201);
  }
  if (v1.match(/^admin\/coupons\/[^/]+$/) && method === "PATCH") {
    const user = await requireAuth(req);
    requireAdminOr(user, "discounts");
    return json(await coupons.adminUpdate(v1.split("/")[2], await readJson(req)));
  }
  if (v1.match(/^admin\/coupons\/[^/]+$/) && method === "DELETE") {
    const user = await requireAuth(req);
    requireAdminOr(user, "discounts");
    return json(await coupons.adminDelete(v1.split("/")[2]));
  }
  if (v1.match(/^courses\/[^/]+\/coupon-preview$/) && method === "POST") {
    const user = await requireAuth(req);
    await coupons.limitPreview(user.user_id); // C5
    const courseId = v1.split("/")[1];
    const body = await readJson<{ code: string }>(req);
    return json(await courses.previewCoupon(courseId, body.code, user.user_id));
  }
  if (v1.match(/^courses\/[^/]+\/pricing$/) && method === "GET") {
    await requireAuth(req);
    return json(await courses.getPricing(v1.split("/")[1]));
  }
  if (
    (v1.match(/^courses\/[^/]+\/pricing$/) && method === "PATCH") ||
    (v1.match(/^courses\/[^/]+\/pricing$/) && method === "POST")
  ) {
    const user = await requireAuth(req);
    const body = await readJson<{
      is_free: boolean;
      price: number;
      currency: string;
      discount_price?: number | null;
      start_date?: string | null;
      end_date?: string | null;
    }>(req);
    return json(await courses.updatePricing(user, v1.split("/")[1], body));
  }
  // A20: account balance + refund to balance
  if (v1 === "me/wallet" && method === "GET") {
    const user = await requireAuth(req);
    return json(await wallet.myWallet(user));
  }
  if (v1 === "me/refunds" && method === "POST") {
    const user = await requireAuth(req);
    return json(await wallet.requestRefund(user, await readJson<Record<string, unknown>>(req)));
  }
  if (v1.match(/^courses\/[^/]+\/payments\/wallet$/) && method === "POST") {
    const user = await requireAuth(req);
    const body = parseBody(walletPaymentBody, await readJson(req).catch(() => ({})));
    await auth.requireVerifiedEmail(user);
    return json(await wallet.buyCourse(user, v1.split("/")[1], body ?? {}));
  }
  if (v1 === "admin/wallet" && method === "GET") {
    const user = await requireAuth(req);
    return json(await wallet.adminOverview(user));
  }
  if (v1 === "admin/wallet/adjust" && method === "POST") {
    const user = await requireAuth(req);
    return json(await wallet.adminAdjust(user, await readJson<Record<string, unknown>>(req)));
  }
  if (v1.match(/^courses\/[^/]+\/payments$/) && method === "POST") {
    const user = await requireAuth(req);
    const body = parseBody(coursePaymentBody, await readJson(req));
    await auth.requireVerifiedEmail(user);
    return json(await payments.createPayment(user, v1.split("/")[1], body), 201);
  }
  // WaafiPay USSD purchase: blocks until the payer confirms with the PIN on the phone (≈ up to 1–2 min)
  if (v1.match(/^courses\/[^/]+\/payments\/waafi$/) && method === "POST") {
    const user = await requireAuth(req);
    const body = parseBody(waafiPaymentBody, await readJson(req));
    await auth.requireVerifiedEmail(user);
    return json(await payments.payWithWaafi(user, v1.split("/")[1], body ?? {}));
  }

  // ── A39: the whole cart at once (courses + books, one coupon) ──
  if (v1 === "cart/quote" && method === "POST") {
    const user = await requireAuth(req);
    const body = parseBody(cartBody, await readJson(req));
    // C5: a quote with a code tells whether the code works: it counts as a coupon preview
    if (String(body.coupon_code ?? "").trim()) await coupons.limitPreview(user.user_id);
    const { _lines: _l, ...q } = await cart.quote(user, body);
    void _l;
    return json(q);
  }
  if (v1 === "cart/pay/waafi" && method === "POST") {
    const user = await requireAuth(req);
    const body = parseBody(cartBody, await readJson(req));
    await auth.requireVerifiedEmail(user);
    return json(await cart.payWaafi(user, body));
  }
  if (v1 === "cart/pay/manual" && method === "POST") {
    const user = await requireAuth(req);
    const body = parseBody(cartBody, await readJson(req));
    await auth.requireVerifiedEmail(user);
    return json(await cart.payManual(user, body), 201);
  }
  if (v1 === "cart/pay/wallet" && method === "POST") {
    const user = await requireAuth(req);
    const body = parseBody(cartBody, await readJson(req));
    await auth.requireVerifiedEmail(user);
    return json(await cart.payWallet(user, body));
  }

  // payments
  if (v1 === "payments" && method === "GET") {
    const user = await requireAuth(req);
    return json(await payments.listMyPayments(user.user_id));
  }
  if (v1.match(/^payments\/[^/]+\/complete$/) && method === "POST") {
    const user = await requireAuth(req);
    requireRole(user, "admin");
    const body = await readJson<{ reference?: string }>(req).catch(() => ({ reference: undefined }));
    return json(await payments.completePayment(v1.split("/")[1], body?.reference));
  }
  if (v1.match(/^payments\/[^/]+\/reject$/) && method === "POST") {
    const user = await requireAuth(req);
    requireRole(user, "admin");
    const body = await readJson<{ reason?: string }>(req).catch(() => ({ reason: undefined }));
    return json(await payments.rejectPayment(v1.split("/")[1], body?.reason));
  }
  if (v1.match(/^payments\/[^/]+\/refund$/) && method === "POST") {
    const user = await requireAuth(req);
    requireRole(user, "admin");
    const body = await readJson<{ reason?: string }>(req).catch(() => ({ reason: undefined }));
    return json(await payments.refundPayment(v1.split("/")[1], body?.reason, user.user_id));
  }
  // ── A25: invoice, password, instructor profile ──
  if (v1.match(/^my\/orders\/(course|book)\/[^/]+\/invoice$/) && method === "GET") {
    const user = await requireAuth(req);
    const [, , kind, id] = v1.split("/");
    return personalJson(await orders.myInvoice(user.user_id, kind, id));
  }
  // ── A11: my orders (courses + books), 12 per page ──
  if (v1 === "my/orders" && method === "GET") {
    const user = await requireAuth(req);
    const { page } = pageParams(url);
    return json(
      await orders.myOrders(user.user_id, { status: orders.parseStatus(url.searchParams.get("status")), kind: orders.parseKind(url.searchParams.get("type")) }, page, 12)
    );
  }
  return undefined;
}
