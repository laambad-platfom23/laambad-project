/**
 * Public instructor profiles, training providers and instructor applications.
 * Called in order by server/router.ts: returns the answer of the first route that matches, or undefined.
 */
import { json, publicJson, personalJson } from "@/lib/api/response";
import { requireAuth } from "@/lib/auth/request";
import * as publicStats from "@/server/services/public-stats";
import * as providers from "@/server/services/providers";
import * as profiles from "@/server/services/profiles";
import * as instructorApps from "@/server/services/instructor-applications";
import { type RouteContext, readJson, pageParams } from "./context";
import { rateLimit } from "@/server/rate-limit";

export async function handle(ctx: RouteContext): Promise<Response | undefined> {
  const { req, method, path, v1, url, meta } = ctx;
  // ── Public home-page data (real numbers from the database) ──
  // These answers are the same for every visitor, so the CDN caches them (publicJson) and the
  // database only sees ~1 request per few minutes per URL instead of one per visitor.
  // ── A25: public instructor profile, training providers, affiliate clicks, push key ──
  if (path.match(/^public\/instructors\/[^/]+$/) && method === "GET") {
    return publicJson(await profiles.publicInstructor(path.split("/")[2]), 300);
  }
  if (path === "public/providers" && method === "GET") {
    return publicJson(await providers.publicList(), 300);
  }
  if (path.match(/^public\/providers\/[^/]+$/) && method === "GET") {
    return publicJson(await providers.publicBySlug(decodeURIComponent(path.split("/")[2])), 300);
  }
  if (path === "public/instructors" && method === "GET") {
    const { page, pageSize } = pageParams(url);
    return publicJson(await publicStats.publicInstructors(page, url.searchParams.get("page_size") ? pageSize : 6), 600);
  }
  // ── A5: Google OAuth callback (redirect back to the live-sessions page) ──
  // ── A19: "Become an instructor" application (public, accepts the Instructor terms) ──
  if (path === "instructor-applications" && method === "POST") {
    await rateLimit(`apply:${meta.ip}`, 20, 3_600_000);
    return json(await instructorApps.apply((await readJson<Record<string, unknown>>(req)) ?? {}), 201);
  }
  // A19: instructor applications (admin)
  if (v1 === "admin/instructor-applications" && method === "GET") {
    const user = await requireAuth(req);
    return json(await instructorApps.list(user, url.searchParams.get("status")));
  }
  if (v1 === "admin/instructor-applications/count" && method === "GET") {
    const user = await requireAuth(req);
    return json(await instructorApps.pendingCount(user));
  }
  if (v1.match(/^admin\/instructor-applications\/[^/]+$/) && method === "POST") {
    const user = await requireAuth(req);
    return json(await instructorApps.review(user, v1.split("/")[2], (await readJson<Record<string, unknown>>(req)) ?? {}, ctx.meta));
  }
  if (v1 === "me/profile" && method === "GET") {
    const user = await requireAuth(req);
    return personalJson(await profiles.myProfile(user));
  }
  if (v1 === "me/profile" && method === "PUT") {
    const user = await requireAuth(req);
    const body = await readJson<Record<string, unknown>>(req);
    return json(await profiles.saveMyProfile(user, body ?? {}));
  }
  // ── A25: training providers ──
  if (v1 === "staff/providers" && method === "GET") {
    const user = await requireAuth(req);
    return json(await providers.staffList(user));
  }
  if (v1 === "admin/providers" && method === "POST") {
    const user = await requireAuth(req);
    return json(await providers.create(user, (await readJson<Record<string, unknown>>(req)) ?? {}), 201);
  }
  if (v1.match(/^admin\/providers\/[^/]+$/) && method === "PATCH") {
    const user = await requireAuth(req);
    return json(await providers.update(user, v1.split("/")[2], (await readJson<Record<string, unknown>>(req)) ?? {}));
  }
  if (v1.match(/^admin\/providers\/[^/]+$/) && method === "DELETE") {
    const user = await requireAuth(req);
    return json(await providers.remove(user, v1.split("/")[2]));
  }
  return undefined;
}
