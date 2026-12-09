/**
 * A80 — Mentorship classes: the program page (link only) + registration, and the admin pages.
 * Called in order by server/router.ts: returns the answer of the first route that matches, or undefined.
 */
import { json, personalJson } from "@/lib/api/response";
import { requireAuth, optionalAuth } from "@/lib/auth/request";
import * as mentorship from "@/server/services/mentorship";
import { type RouteContext, readJson, ipLimit } from "./context";

export async function handle(ctx: RouteContext): Promise<Response | undefined> {
  const { req, method, v1, meta } = ctx;
  if (!v1.startsWith("mentorship/") && !v1.startsWith("admin/mentorship")) return undefined;

  // ── the program page (no cache: it shows the visitor's own registration) ──
  let m = v1.match(/^mentorship\/([^/]+)$/);
  if (m && method === "GET") {
    const user = await optionalAuth(req);
    return personalJson(await mentorship.publicGet(user, m[1]));
  }
  m = v1.match(/^mentorship\/([^/]+)\/register$/);
  if (m && method === "POST") {
    const user = await requireAuth(req);
    ipLimit(`mentorship:${meta.ip}`, 20, 10 * 60_000);
    return json(await mentorship.register(user, m[1], await readJson(req)));
  }

  // ── admin ──
  if (v1 === "admin/mentorship" && method === "GET") return json(await mentorship.adminList(await requireAuth(req)));
  if (v1 === "admin/mentorship" && method === "POST") {
    const user = await requireAuth(req);
    return json(await mentorship.create(user, await readJson(req)), 201);
  }
  m = v1.match(/^admin\/mentorship\/registrations\/([^/]+)$/);
  if (m && method === "POST") {
    const user = await requireAuth(req);
    const body = await readJson<{ action?: string }>(req);
    return json(await mentorship.decide(user, m[1], String(body.action ?? "")));
  }
  m = v1.match(/^admin\/mentorship\/([^/]+)\/registrations$/);
  if (m && method === "GET") return json(await mentorship.registrations(await requireAuth(req), m[1]));
  m = v1.match(/^admin\/mentorship\/([^/]+)$/);
  if (m && method === "PUT") {
    const user = await requireAuth(req);
    return json(await mentorship.update(user, m[1], await readJson(req)));
  }
  if (m && method === "DELETE") return json(await mentorship.remove(await requireAuth(req), m[1]));
  return undefined;
}
