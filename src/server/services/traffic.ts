/**
 * A21 — Traffic analytics (our own, no third-party script): the browser sends one small beacon per page
 * opened and one every minute while the tab is visible. A visit (visit_sessions) ends after 30 minutes
 * without activity. Only a random browser id is kept — no IP address, no personal data — plus the user id
 * when someone is signed in (to count active users and sign-ups per source).
 */
import { prisma, newId, now } from "@/lib/db";
import type { AuthUser } from "@/lib/auth/request";

const IDLE_MS = 30 * 60_000;
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const BOT = /bot|crawl|spider|slurp|preview|facebookexternalhit|whatsapp\/|headless|lighthouse|pingdom|monitor|curl|wget|python|axios|node-fetch/i;

/** where a visit came from: the utm_source, else the referring site, else "direct" */
export function classifySource(utmSource: string, referrer: string, ownHost: string): { source: string; host: string | null } {
  const utm = utmSource.trim().toLowerCase().replace(/[^a-z0-9_.-]/g, "").slice(0, 32);
  let host: string | null = null;
  try {
    host = referrer ? new URL(referrer).hostname.toLowerCase().replace(/^www\./, "") : null;
  } catch {
    host = null;
  }
  if (host && (host === ownHost || host.endsWith(`.${ownHost}`) || host.endsWith(".vercel.app") || host === "localhost")) host = null;
  const name = utm || host || "";
  const rules: [RegExp, string][] = [
    [/google|gclid/, "google"],
    [/facebook|fb\.|^fb$|messenger/, "facebook"],
    [/instagram|^ig$/, "instagram"],
    [/whatsapp|wa\.me|^wa$/, "whatsapp"],
    [/tiktok/, "tiktok"],
    [/youtube|youtu\.be/, "youtube"],
    [/t\.co$|twitter|^x\.com$|^x$/, "x"],
    [/linkedin|lnkd/, "linkedin"],
    [/telegram|t\.me/, "telegram"],
    [/bing|yahoo|duckduckgo|yandex/, "other_search"],
    [/mail|email|newsletter|resend/, "email"],
  ];
  if (!name) return { source: "direct", host: null };
  for (const [re, src] of rules) if (re.test(name)) return { source: src, host };
  return { source: utm ? utm.slice(0, 32) : "other", host };
}

function deviceOf(ua: string) {
  if (/ipad|tablet|kindle|silk/i.test(ua) || (/android/i.test(ua) && !/mobile/i.test(ua))) return "tablet";
  if (/mobi|iphone|android/i.test(ua)) return "mobile";
  return "desktop";
}

type TrackInput = { visitor_id?: unknown; session_id?: unknown; path?: unknown; referrer?: unknown; utm_source?: unknown; utm_campaign?: unknown; kind?: unknown };

/** POST track — a page view ("view") or a heartbeat ("ping"); returns the session id to keep using */
export async function track(user: AuthUser | null, input: TrackInput, meta: { userAgent: string; country: string | null; host: string }) {
  if (!meta.userAgent || BOT.test(meta.userAgent)) return { ok: true, skipped: true };
  const visitorId = String(input.visitor_id ?? "");
  if (!UUID.test(visitorId)) return { ok: false };
  const path = String(input.path ?? "/").split("#")[0].split("?")[0].slice(0, 500) || "/";
  // the staff pages and the API are not website traffic
  if (path.startsWith("/api/")) return { ok: true, skipped: true };
  const kind = input.kind === "ping" ? "ping" : "view";
  const t = now();
  const userId = user?.user_id ?? null;
  let sessionId = String(input.session_id ?? "");
  let session = UUID.test(sessionId) ? await prisma.visitSession.findFirst({ where: { id: sessionId, visitorId } }) : null;
  if (session && t.getTime() - session.lastSeenAt.getTime() > IDLE_MS) session = null;
  if (!session) {
    if (kind === "ping") return { ok: true, session_id: null };
    const { source, host } = classifySource(String(input.utm_source ?? ""), String(input.referrer ?? ""), meta.host.replace(/^www\./, ""));
    sessionId = newId();
    session = await prisma.visitSession.create({
      data: {
        id: sessionId,
        visitorId,
        userId,
        startedAt: t,
        lastSeenAt: t,
        pages: 0,
        source,
        referrerHost: host?.slice(0, 255) ?? null,
        utmCampaign: String(input.utm_campaign ?? "").trim().slice(0, 120) || null,
        landingPath: path,
        device: deviceOf(meta.userAgent),
        country: meta.country?.slice(0, 8) || null,
      },
    });
  }
  await prisma.visitSession.update({
    where: { id: session.id },
    data: { lastSeenAt: t, ...(kind === "view" ? { pages: { increment: 1 } } : {}), ...(userId && !session.userId ? { userId } : {}) },
  });
  if (kind === "view") {
    await prisma.pageView.create({ data: { id: newId(), sessionId: session.id, visitorId, userId, path, createdAt: t } });
  }
  return { ok: true, session_id: session.id };
}

/** daily cron: page views older than 180 days and visits older than 2 years are removed */
export async function prune() {
  const [views, visits] = await Promise.all([
    prisma.pageView.deleteMany({ where: { createdAt: { lt: new Date(Date.now() - 180 * 86_400_000) } } }),
    prisma.visitSession.deleteMany({ where: { startedAt: { lt: new Date(Date.now() - 730 * 86_400_000) } } }),
  ]);
  return { page_views: views.count, visits: visits.count };
}
