/**
 * Instructor commission, earnings, withdrawals and affiliates.
 * Called in order by server/router.ts: returns the answer of the first route that matches, or undefined.
 */
import { json, personalJson } from "@/lib/api/response";
import { requireAuth, clientMeta } from "@/lib/auth/request";
import * as earnings from "@/server/services/earnings";
import * as affiliates from "@/server/services/affiliates";
import { type RouteContext, readJson, pageParams } from "./context";
import { rateLimit } from "@/server/rate-limit";

export async function handle(ctx: RouteContext): Promise<Response | undefined> {
  const { req, method, path, v1, url } = ctx;
  if (path === "affiliate/click" && method === "POST") {
    await rateLimit(`aff-click:${clientMeta(req).ip}`, 30, 600_000);
    const body = await readJson<{ code?: string }>(req);
    return json(await affiliates.click(body?.code));
  }

  // ── A18: commission, earnings, withdrawals ──
  if (v1 === "admin/earnings" && method === "GET") {
    const user = await requireAuth(req);
    return json(await earnings.adminOverview(user, { q: url.searchParams.get("q"), page: Number(url.searchParams.get("page") || 1) }));
  }
  if (v1.match(/^admin\/earnings\/instructors\/[^/]+$/) && method === "GET") {
    const user = await requireAuth(req);
    return json(await earnings.adminInstructor(user, v1.split("/")[3], Number(url.searchParams.get("page") || 1)));
  }
  if (v1 === "admin/earnings/rates" && method === "PUT") {
    const user = await requireAuth(req);
    const body = await readJson<{ user_id?: string | null; rate?: unknown; note?: unknown }>(req);
    return json(await earnings.setRate(user, body ?? {}));
  }
  if (v1.match(/^admin\/earnings\/rates\/[^/]+$/) && method === "DELETE") {
    const user = await requireAuth(req);
    return json(await earnings.useDefaultRate(user, v1.split("/")[3]));
  }
  if (v1 === "admin/earnings/settings" && method === "PUT") {
    const user = await requireAuth(req);
    const body = await readJson<{ min_withdrawal?: unknown }>(req);
    return json(await earnings.saveSettings(user, body ?? {}));
  }
  if (v1 === "admin/withdrawals" && method === "GET") {
    const user = await requireAuth(req);
    return json(
      await earnings.adminWithdrawals(user, {
        status: url.searchParams.get("status"),
        q: url.searchParams.get("q"),
        page: Number(url.searchParams.get("page") || 1),
      })
    );
  }
  if (v1.match(/^admin\/withdrawals\/[^/]+$/) && method === "POST") {
    const user = await requireAuth(req);
    const body = await readJson<{ action?: unknown; reference?: unknown; note?: unknown }>(req);
    return json(await earnings.processWithdrawal(user, v1.split("/")[2], body ?? {}));
  }
  if (v1 === "my/earnings" && method === "GET") {
    const user = await requireAuth(req);
    return json(await earnings.myEarnings(user, Number(url.searchParams.get("page") || 1)));
  }
  if (v1 === "my/withdrawals" && method === "POST") {
    const user = await requireAuth(req);
    const body = await readJson<Record<string, unknown>>(req);
    return json(await earnings.requestWithdrawal(user, body ?? {}), 201);
  }
  if (v1.match(/^my\/withdrawals\/[^/]+$/) && method === "DELETE") {
    const user = await requireAuth(req);
    return json(await earnings.cancelWithdrawal(user, v1.split("/")[2]));
  }
  // ── A25: affiliates ──
  if (v1 === "me/affiliate" && method === "GET") {
    const user = await requireAuth(req);
    const { page } = pageParams(url);
    const sp = url.searchParams;
    return personalJson(await affiliates.mine(user, page, { status: sp.get("status"), kind: sp.get("kind"), from: sp.get("from"), to: sp.get("to") }));
  }
  // A38: affiliate withdrawals (the whole balance, at least the minimum) + invoice
  if (v1 === "me/affiliate/withdrawals" && method === "POST") {
    const user = await requireAuth(req);
    return json(await affiliates.requestWithdrawal(user, (await readJson<Record<string, unknown>>(req)) ?? {}), 201);
  }
  if (v1.match(/^me\/affiliate\/withdrawals\/[^/]+$/) && method === "GET") {
    const user = await requireAuth(req);
    return personalJson(await affiliates.withdrawalInvoice(user, v1.split("/")[3]));
  }
  if (v1.match(/^me\/affiliate\/withdrawals\/[^/]+$/) && method === "DELETE") {
    const user = await requireAuth(req);
    return json(await affiliates.cancelWithdrawal(user, v1.split("/")[3]));
  }
  if (v1 === "admin/affiliate-withdrawals" && method === "GET") {
    const user = await requireAuth(req);
    const { page } = pageParams(url);
    return json(await affiliates.adminWithdrawals(user, { status: url.searchParams.get("status"), page }));
  }
  if (v1.match(/^admin\/affiliate-withdrawals\/[^/]+$/) && method === "GET") {
    const user = await requireAuth(req);
    return json(await affiliates.withdrawalInvoice(user, v1.split("/")[2]));
  }
  if (v1.match(/^admin\/affiliate-withdrawals\/[^/]+$/) && method === "PATCH") {
    const user = await requireAuth(req);
    return json(await affiliates.processWithdrawal(user, v1.split("/")[2], (await readJson<Record<string, unknown>>(req)) ?? {}));
  }
  // A68: affiliate requests waiting for an admin (sidebar badge)
  if (v1 === "admin/affiliates/pending-count" && method === "GET") {
    const user = await requireAuth(req);
    return json(await affiliates.pendingCount(user));
  }
  if (v1.match(/^admin\/affiliates\/[^/]+$/) && method === "GET") {
    const user = await requireAuth(req);
    return json(await affiliates.adminDetail(user, v1.split("/")[2]));
  }
  if (v1.match(/^admin\/affiliates\/[^/]+\/remind$/) && method === "POST") {
    const user = await requireAuth(req);
    return json(await affiliates.remind(user, v1.split("/")[2]));
  }
  if (v1 === "me/affiliate" && method === "POST") {
    const user = await requireAuth(req);
    return json(await affiliates.join(user));
  }
  if (v1 === "admin/affiliates" && method === "GET") {
    const user = await requireAuth(req);
    const { page } = pageParams(url);
    return json(await affiliates.adminList(user, { q: url.searchParams.get("q"), page, status: url.searchParams.get("status") }));
  }
  if (v1.match(/^admin\/affiliates\/[^/]+$/) && method === "PATCH") {
    const user = await requireAuth(req);
    return json(await affiliates.adminUpdate(user, v1.split("/")[2], (await readJson<{ rate?: unknown; status?: unknown }>(req)) ?? {}));
  }
  if (v1 === "admin/affiliate-commissions" && method === "GET") {
    const user = await requireAuth(req);
    const { page } = pageParams(url);
    return json(await affiliates.adminCommissions(user, { status: url.searchParams.get("status"), affiliate: url.searchParams.get("affiliate"), page }));
  }
  if (v1.match(/^admin\/affiliate-commissions\/[^/]+$/) && method === "PATCH") {
    const user = await requireAuth(req);
    return json(await affiliates.adminCommission(user, v1.split("/")[2], (await readJson<{ action?: unknown; reference?: unknown }>(req)) ?? {}));
  }
  if (v1 === "admin/affiliate-settings" && method === "PUT") {
    const user = await requireAuth(req);
    return json(await affiliates.saveSettings(user, (await readJson<{ rate?: unknown; days?: unknown }>(req)) ?? {}));
  }
  return undefined;
}
