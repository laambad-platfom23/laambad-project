/**
 * Site settings and images, home-page numbers, FAQ, campaigns, marketing IDs and the traffic beacon.
 * Called in order by server/router.ts: returns the answer of the first route that matches, or undefined.
 */
import { Err } from "@/lib/api/errors";
import { NextResponse } from "next/server";
import { json, publicJson, pricedJson, wrapped } from "@/lib/api/response";
import { requireAuth, requireRole, requireAdminOr, requireAnyCap, optionalAuth, can } from "@/lib/auth/request";
import * as siteSettings from "@/server/services/site-settings";
import * as traffic from "@/server/services/traffic";
import * as faqs from "@/server/services/faqs";
import * as publicStats from "@/server/services/public-stats";
import * as leaderboard from "@/server/services/leaderboard";
import * as campaigns from "@/server/services/campaigns";
import * as badges from "@/server/services/badges";
import * as reviews from "@/server/services/reviews";
import * as hero from "@/server/services/hero";
import { type RouteContext, readJson } from "./context";
import { rateLimit } from "@/server/rate-limit";

export async function handle(ctx: RouteContext): Promise<Response | undefined> {
  const { req, method, path, v1, meta } = ctx;
  // home page: the 5 longest running learning streaks (first name + photo only; CDN 5 min)
  if (path === "public/top-streaks" && method === "GET") {
    return publicJson(await leaderboard.publicTopStreaks(5), 300);
  }
  // A45: public leaderboard (top 20, first names only) and the streak badge levels
  if (path === "public/leaderboard" && method === "GET") {
    return publicJson(await leaderboard.publicLeaderboard(ctx.url.searchParams.get("period")), 300);
  }
  // home page "What Our Learners Say": approved 4–5 star reviews with a comment (CDN 10 min)
  if (path === "public/testimonials" && method === "GET") {
    return publicJson({ data: await reviews.publicTestimonials(9) }, 600);
  }
  if (path === "public/badges" && method === "GET") {
    return publicJson(await badges.publicLevels(), 300);
  }
  // A81: the home header slides (pictures, offers, open registrations, top learners) — CDN 1 min
  if (path === "public/hero" && method === "GET") {
    return publicJson(await hero.publicHero(), 60);
  }
  // the mentorship classes of the home header, listed on the home page with Open / Closed — CDN 1 min
  if (path === "public/home-classes" && method === "GET") {
    return publicJson(await hero.publicHomeClasses(), 60);
  }
  // every mentorship class, for the public /mentorship page — CDN 1 min
  if (path === "public/mentorship" && method === "GET") {
    return publicJson(await hero.publicClassList(), 60);
  }
  if (path === "public/stats" && method === "GET") {
    return publicJson(await publicStats.publicStats(), 600);
  }
  if (path === "v1/public/site-settings" && method === "GET") {
    return wrapped(await siteSettings.getMap());
  }

  // ── A21: FAQ (public) ──
  if (path === "faqs" && method === "GET") {
    return publicJson(await faqs.publicList(), 30);
  }
  // ── A21: traffic analytics beacon (public; the user id is added when signed in) ──
  if (path === "track" && method === "POST") {
    await rateLimit(`track:${meta.ip}`, 240, 60_000);
    const user = await optionalAuth(req).catch(() => null);
    const body = await readJson<Record<string, unknown>>(req).catch(() => ({}) as Record<string, unknown>);
    return json(
      await traffic.track(user, body ?? {}, {
        userAgent: meta.userAgent,
        country: req.headers.get("x-vercel-ip-country"),
        host: (req.headers.get("host") ?? "").split(":")[0].toLowerCase(),
      })
    );
  }

  // ── A18: running campaigns for the homepage slider / pop-up ──
  if (path === "campaigns/active" && method === "GET") {
    return pricedJson(await campaigns.publicActive());
  }
  // A45: changes whenever a price, a sale or a campaign changes (or a campaign starts / ends): open pages
  // ask every 30 s and reload their prices when it changes — no page refresh needed
  if (path === "price-version" && method === "GET") {
    return NextResponse.json(await campaigns.priceVersion(), { headers: { "Cache-Control": "public, max-age=0, s-maxage=5" } });
  }
  if (v1 === "admin/site-settings" && method === "GET") {
    const user = await requireAuth(req);
    requireAdminOr(user, "site"); // A82: admin, editor
    const data = await siteSettings.getMap();
    return json({ data, keys: Object.keys(data) });
  }
  if (v1 === "admin/site-settings" && method === "PUT") {
    const user = await requireAuth(req);
    requireAdminOr(user, "site");
    const body = await readJson<{ settings?: Record<string, string> }>(req);
    const settings =
      body.settings && typeof body.settings === "object"
        ? body.settings
        : (body as unknown as Record<string, string>);
    const data = await siteSettings.upsertImages(settings);
    return json({ data });
  }
  if (v1 === "admin/site-images/upload" && method === "POST") {
    const user = await requireAuth(req);
    requireAnyCap(user, "site", "discounts");
    const form = await req.formData();
    const file = form.get("file");
    const key = String(form.get("key") || form.get("setting_key") || "");
    // A82: website pictures = Site CMS (admin, editor); a campaign picture = whoever makes discounts (also staff)
    if (!(can(user, "site") || (key === "campaign_image" && can(user, "discounts")))) throw Err.forbidden();
    if (!(file instanceof File) || !key) throw Err.invalidInput("file and key required");
    const url = await siteSettings.uploadSiteImage(key, file);
    return json({ url, key });
  }

  // ── A18: global discount campaigns (admin) ──
  if (v1 === "admin/campaigns" && method === "GET") {
    const user = await requireAuth(req);
    return json(await campaigns.list(user));
  }
  if (v1 === "admin/campaigns" && method === "POST") {
    const user = await requireAuth(req);
    return json(await campaigns.create(user, (await readJson<Record<string, unknown>>(req)) ?? {}), 201);
  }
  if (v1.match(/^admin\/campaigns\/[^/]+$/) && method === "PUT") {
    const user = await requireAuth(req);
    return json(await campaigns.update(user, v1.split("/")[2], (await readJson<Record<string, unknown>>(req)) ?? {}));
  }
  if (v1.match(/^admin\/campaigns\/[^/]+$/) && method === "DELETE") {
    const user = await requireAuth(req);
    return json(await campaigns.remove(user, v1.split("/")[2]));
  }
  if (v1 === "admin/faqs" && method === "GET") {
    const user = await requireAuth(req);
    return json(await faqs.adminList(user));
  }
  if (v1 === "admin/faqs" && method === "POST") {
    const user = await requireAuth(req);
    return json(await faqs.create(user, (await readJson<Record<string, unknown>>(req)) ?? {}), 201);
  }
  if (v1.match(/^admin\/faqs\/[^/]+$/) && method === "PUT") {
    const user = await requireAuth(req);
    return json(await faqs.update(user, v1.split("/")[2], (await readJson<Record<string, unknown>>(req)) ?? {}));
  }
  if (v1.match(/^admin\/faqs\/[^/]+$/) && method === "DELETE") {
    const user = await requireAuth(req);
    return json(await faqs.remove(user, v1.split("/")[2]));
  }
  // ── A25: marketing analytics IDs + channel status (admin) ──
  if (v1 === "admin/marketing" && method === "GET") {
    const user = await requireAuth(req);
    requireRole(user, "admin");
    return json(await siteSettings.marketing());
  }
  if (v1 === "admin/marketing" && method === "PUT") {
    const user = await requireAuth(req);
    requireRole(user, "admin");
    return json(await siteSettings.saveMarketing((await readJson<Record<string, unknown>>(req)) ?? {}));
  }
  return undefined;
}
