/**
 * Learning paths and bundles (diplomas).
 * Called in order by server/router.ts: returns the answer of the first route that matches, or undefined.
 */
import { json, pricedJson, personalJson } from "@/lib/api/response";
import { requireAuth, requireAdminOr, requireRole, optionalAuth } from "@/lib/auth/request";
import * as auth from "@/server/services/auth";
import * as bundles from "@/server/services/bundles";
import * as learningPaths from "@/server/services/learning-paths";
import * as books from "@/server/services/books";
import { parseBody } from "@/server/validation";
import { manualPaymentBody, waafiPaymentBody } from "@/server/validation/payments";
import { type RouteContext, readJson } from "./context";

export async function handle(ctx: RouteContext): Promise<Response | undefined> {
  const { req, method, path, v1, url } = ctx;
  // ── A2: learning paths + books (public lists; personal flags when signed in) ──
  if (path === "learning-paths" && method === "GET") {
    const user = await optionalAuth(req);
    return user ? personalJson(await learningPaths.listPaths(user)) : pricedJson(await learningPaths.listPaths(null), true);
  }
  if (path.match(/^learning-paths\/[^/]+$/) && method === "GET") {
    const user = await optionalAuth(req);
    const slug = decodeURIComponent(path.split("/")[1]);
    return user ? personalJson(await learningPaths.getPath(user, slug)) : pricedJson(await learningPaths.getPath(null, slug), true);
  }

  // ── A5: bundles (public list; owned flags when signed in) ──
  if (path === "bundles" && method === "GET") {
    const user = await optionalAuth(req);
    return user ? personalJson(await bundles.listBundles(user)) : pricedJson(await bundles.listBundles(null), true);
  }
  if (path.match(/^bundles\/[^/]+$/) && method === "GET") {
    const user = await optionalAuth(req);
    const slug = decodeURIComponent(path.split("/")[1]);
    return user ? personalJson(await bundles.getBundle(user, slug)) : pricedJson(await bundles.getBundle(null, slug), true);
  }
  // ── A5: bundles (buy / admin) ──
  if (v1.match(/^bundles\/[^/]+\/enroll$/) && method === "POST") {
    const user = await requireAuth(req);
    await auth.requireVerifiedEmail(user);
    return json(await bundles.enrollFree(user, v1.split("/")[1]), 201);
  }
  if (v1.match(/^bundles\/[^/]+\/pay\/waafi$/) && method === "POST") {
    const user = await requireAuth(req);
    await auth.requireVerifiedEmail(user);
    const body = parseBody(waafiPaymentBody, await readJson(req));
    return json(await bundles.payWithWaafi(user, v1.split("/")[1], body ?? {}));
  }
  if (v1.match(/^bundles\/[^/]+\/pay\/manual$/) && method === "POST") {
    const user = await requireAuth(req);
    await auth.requireVerifiedEmail(user);
    const body = parseBody(manualPaymentBody, await readJson(req));
    return json(await bundles.requestManual(user, v1.split("/")[1], body ?? {}), 201);
  }
  if (v1 === "admin/bundles" && method === "POST") {
    const user = await requireAuth(req);
    return json(await bundles.saveBundle(user, null, await readJson(req)), 201);
  }
  if (v1.match(/^admin\/bundles\/[^/]+$/) && method === "PATCH") {
    const user = await requireAuth(req);
    return json(await bundles.saveBundle(user, v1.split("/")[2], await readJson(req)));
  }
  if (v1.match(/^admin\/bundles\/[^/]+$/) && method === "DELETE") {
    const user = await requireAuth(req);
    return json(await bundles.deleteBundle(user, v1.split("/")[2]));
  }
  // D5: bundle orders are money, so admin only (A82: "anything about money stays admin-only")
  if (v1 === "admin/bundle-orders" && method === "GET") {
    const user = await requireAuth(req);
    requireRole(user, "admin");
    return json(await bundles.adminOrders(user, url.searchParams.get("status")));
  }
  if (v1.match(/^admin\/bundle-orders\/[^/]+\/(approve|reject)$/) && method === "POST") {
    const user = await requireAuth(req);
    requireRole(user, "admin");
    const [, , id, action] = v1.split("/");
    const body = await readJson<{ reference?: string; reason?: string }>(req).catch(() => ({}) as { reference?: string; reason?: string });
    return json(await bundles.adminDecide(user, id, action === "approve", action === "approve" ? body?.reference : body?.reason));
  }
  if (v1.match(/^admin\/bundle-orders\/[^/]+\/reopen$/) && method === "POST") {
    const user = await requireAuth(req);
    requireRole(user, "admin");
    return json(await bundles.adminReopen(user, v1.split("/")[2]));
  }

  // ── A2: learning paths (admin) ──
  if (v1 === "learning-paths" && method === "POST") {
    const user = await requireAuth(req);
    requireAdminOr(user, "catalog");
    return json(await learningPaths.createPath(user, await readJson(req)), 201);
  }
  if (v1.match(/^learning-paths\/[^/]+$/) && method === "PATCH") {
    const user = await requireAuth(req);
    requireAdminOr(user, "catalog");
    return json(await learningPaths.updatePath(user, v1.split("/")[1], await readJson(req)));
  }
  if (v1.match(/^learning-paths\/[^/]+$/) && method === "DELETE") {
    const user = await requireAuth(req);
    requireAdminOr(user, "catalog");
    return json(await learningPaths.deletePath(v1.split("/")[1]));
  }
  if (v1.match(/^(books|bundles|learning-paths)\/[^/]+$/) && method === "GET") {
    const user = await requireAuth(req);
    const [kind, raw] = v1.split("/");
    const slug = decodeURIComponent(raw);
    if (kind === "books") return personalJson(await books.getBook(user, slug));
    if (kind === "bundles") return personalJson(await bundles.getBundle(user, slug));
    return personalJson(await learningPaths.getPath(user, slug));
  }
  return undefined;
}
