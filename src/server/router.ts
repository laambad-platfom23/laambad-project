import { NextRequest } from "next/server";
import { ApiError, Err } from "@/lib/api/errors";
import { json, publicJson, noContent, paginated, wrapped, handleError, publicJsonVary, personalJson } from "@/lib/api/response";
import {
  requireAuth,
  requireRole,
  requirePerm,
  clientMeta,
  optionalAuth,
} from "@/lib/auth/request";
import * as auth from "@/server/services/auth";
import * as courses from "@/server/services/courses";
import * as enrollments from "@/server/services/enrollments";
import * as dashboard from "@/server/services/dashboard";
import * as siteSettings from "@/server/services/site-settings";
import * as uploads from "@/server/services/uploads";
import * as misc from "@/server/services/misc";
import * as wallet from "@/server/services/wallet";
import * as traffic from "@/server/services/traffic";
import * as reports from "@/server/services/reports";
import * as faqs from "@/server/services/faqs";
import * as systemAdmin from "@/server/services/system-admin";
import * as examPrep from "@/server/services/exam-prep";
import * as examAi from "@/server/services/exam-ai";
import * as quizzes from "@/server/services/quizzes";
import * as quizTaking from "@/server/services/quiz-taking";
import * as reminders from "@/server/services/reminders";
import * as resources from "@/server/services/resources";
import * as courseItems from "@/server/services/course-items";
import * as notes from "@/server/services/notes";
import * as announcements from "@/server/services/announcements";
import * as reviews from "@/server/services/reviews";
import * as courseReview from "@/server/services/course-review";
import * as sequencing from "@/server/services/sequencing";
import * as prerequisites from "@/server/services/prerequisites";
import * as certTemplates from "@/server/services/certificate-templates";
import * as bundles from "@/server/services/bundles";
import * as liveSessions from "@/server/services/live-sessions";
import { checkUnsubscribeToken } from "@/server/notify";
import { isUuid } from "@/lib/uuid";
import { prisma } from "@/lib/db";
import * as assignments from "@/server/services/assignments";
import * as publicStats from "@/server/services/public-stats";
import * as learning from "@/server/services/learning";
import * as discussions from "@/server/services/discussions";
import * as learningPaths from "@/server/services/learning-paths";
import * as books from "@/server/services/books";
import * as instructor from "@/server/services/instructor";
import * as presence from "@/server/services/presence";
import * as orders from "@/server/services/orders";
import * as bookReading from "@/server/services/book-reading";
import * as certificateRules from "@/server/services/certificate-rules";
import * as coupons from "@/server/services/coupons";
import * as whatsapp from "@/server/services/whatsapp";
import * as passkeys from "@/server/services/passkeys";
import * as studyPlan from "@/server/services/study-plan";
import * as leaderboard from "@/server/services/leaderboard";
import * as googleOAuth from "@/server/google";
import * as campaigns from "@/server/services/campaigns";
import * as earnings from "@/server/services/earnings";
import * as notificationRules from "@/server/notification-rules";
import * as channels from "@/server/channels";
import * as wishlist from "@/server/services/wishlist";
import * as lessonComments from "@/server/services/lesson-comments";
import * as qa from "@/server/services/qa";
import * as providers from "@/server/services/providers";
import * as profiles from "@/server/services/profiles";
import * as affiliates from "@/server/services/affiliates";
import * as storageStatus from "@/server/services/storage-status";
import * as studentNav from "@/server/services/student-nav";
import * as manualEnroll from "@/server/services/manual-enroll";
import * as instructorApps from "@/server/services/instructor-applications";
import { safeNextPath } from "@/lib/safe-redirect";

function pageParams(url: URL) {
  const page = Number(url.searchParams.get("page") || 1);
  const pageSize = Number(url.searchParams.get("page_size") || 20);
  return { page, pageSize };
}

/** Small in-memory per-IP limiter for public auth endpoints (per server instance; the DB limits per user still apply). */
const ipHits = new Map<string, number[]>();
function ipLimit(key: string, max: number, windowMs: number) {
  const t = Date.now();
  const hits = (ipHits.get(key) ?? []).filter((x) => t - x < windowMs);
  if (hits.length >= max) {
    throw new ApiError(429, "too_many_requests", "Too many attempts. Please try again later.");
  }
  hits.push(t);
  ipHits.set(key, hits);
  if (ipHits.size > 5000) {
    for (const [k, v] of ipHits) if (!v.some((x) => t - x < windowMs)) ipHits.delete(k);
  }
}

async function readJson<T = Record<string, unknown>>(req: NextRequest): Promise<T> {
  try {
    return (await req.json()) as T;
  } catch {
    throw Err.invalidJSON();
  }
}

/**
 * A21 — Security & audit: every change made by staff (admin / instructor: POST, PUT, PATCH, DELETE on the
 * API) is written to audit_logs with who, what, the answer code, the IP and the device. Request bodies are
 * never stored (they can hold passwords). Chatty endpoints (presence, chat, notes, progress) are left out.
 */
const AUDIT_SKIP = /^(me\/presence|presence|track|auth\/refresh|notifications|.*\/discussion|.*\/messages|.*\/notes|.*\/progress|.*\/heartbeat|lessons\/[^/]+\/(complete|watched))/;
export async function dispatch(req: NextRequest, pathParts: string[]) {
  const started = Date.now();
  const res = await dispatchInner(req, pathParts);
  const method = req.method.toUpperCase();
  if (method !== "GET" && method !== "HEAD" && method !== "OPTIONS" && pathParts[0] === "v1") {
    const rel = pathParts.slice(1).join("/");
    if (!AUDIT_SKIP.test(rel)) {
      try {
        const user = await optionalAuth(req).catch(() => null);
        if (user && (user.role === "admin" || user.role === "instructor")) {
          const meta = clientMeta(req);
          await prisma.auditLog.create({
            data: {
              id: crypto.randomUUID(),
              createdAt: new Date(),
              userId: user.user_id,
              roleSlug: user.role,
              method,
              path: `v1/${rel}`.slice(0, 512),
              statusCode: BigInt(res.status),
              durationMs: BigInt(Date.now() - started),
              clientIp: meta.ip.slice(0, 128) || null,
              userAgent: meta.userAgent.slice(0, 512) || null,
              requestId: res.headers.get("x-request-id")?.slice(0, 64) ?? null,
            },
          });
        }
      } catch (e) {
        console.error("[audit] not saved:", (e as { code?: string })?.code ?? (e as Error)?.message);
      }
    }
  }
  return res;
}

async function dispatchInner(req: NextRequest, pathParts: string[]) {
  const requestId = crypto.randomUUID();
  try {
    const method = req.method.toUpperCase();
    const path = pathParts.join("/");
    const url = new URL(req.url);
    const meta = clientMeta(req);
    // A18: running discount campaigns (cached; at most one small query a minute) before any price is computed
    await campaigns.warmCampaigns();

    // ── Auth ──
    if (path === "auth/register" && method === "POST") {
      const body = await readJson<{
        name: string;
        email: string;
        username?: string;
        phone?: string;
        address?: string;
        gender?: string;
        password: string;
        accept_terms?: boolean;
      }>(req);
      return json(await auth.register({ ...body, ...meta, ref_code: req.cookies.get("lb_ref")?.value ?? null }), 201);
    }
    if (path === "auth/login" && method === "POST") {
      const body = await readJson<{ email: string; password: string }>(req);
      return json(await auth.login({ ...body, ...meta }));
    }
    if (path === "auth/refresh" && method === "POST") {
      const body = await readJson<{ refresh_token: string }>(req);
      return json(await auth.refresh(body.refresh_token, meta.ip, meta.userAgent));
    }
    if (path === "auth/logout" && method === "POST") {
      const body = await readJson<{ refresh_token: string }>(req);
      await auth.logout(body.refresh_token);
      return noContent();
    }
    // password reset by e-mail code (public; same answer whether or not the account exists)
    if (path === "auth/forgot-password" && method === "POST") {
      ipLimit(`forgot:${meta.ip}`, 10, 3_600_000);
      const body = await readJson<{ email?: string }>(req);
      return json(await auth.forgotPassword({ email: body?.email ?? "", ip: meta.ip, origin: req.headers.get("origin") ?? undefined }));
    }
    if (path === "auth/reset-password" && method === "POST") {
      ipLimit(`reset:${meta.ip}`, 20, 3_600_000);
      const body = await readJson<{ email?: string; code?: string; password?: string }>(req);
      return json(await auth.resetPassword({ email: body?.email ?? "", code: body?.code ?? "", password: body?.password ?? "" }));
    }

    // ── Public courses ──
    if (path === "courses" && method === "GET") {
      const { page, pageSize } = pageParams(url);
      const result = await courses.publicList(page, pageSize);
      return publicJson({ data: result.data, total: result.total, page: result.page }, 120);
    }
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
    if (path === "affiliate/click" && method === "POST") {
      ipLimit(`aff-click:${clientMeta(req).ip}`, 30, 600_000);
      const body = await readJson<{ code?: string }>(req);
      return json(await affiliates.click(body?.code));
    }
    if (path === "push/key" && method === "GET") {
      return publicJson({ configured: channels.pushConfigured(), public_key: channels.pushPublicKey() }, 300);
    }
    if (path === "public/instructors" && method === "GET") {
      const { page, pageSize } = pageParams(url);
      return publicJson(await publicStats.publicInstructors(page, url.searchParams.get("page_size") ? pageSize : 6), 600);
    }
    // home page: the 5 longest running learning streaks (first name + photo only; CDN 5 min)
    if (path === "public/top-streaks" && method === "GET") {
      return publicJson(await leaderboard.publicTopStreaks(5), 300);
    }
    if (path === "public/stats" && method === "GET") {
      return publicJson(await publicStats.publicStats(), 600);
    }
    if (path === "course-categories" && method === "GET") {
      return publicJson(await courses.publicCategories(), 600);
    }
    if (path.startsWith("courses/by-slug/") && method === "GET") {
      const slug = decodeURIComponent(path.slice("courses/by-slug/".length));
      return publicJson(await courses.publicBySlug(slug), 120);
    }
    // A9: the course page's Reviews tab (anyone; published courses, approved reviews; CDN-cached 5 min)
    if (path.match(/^courses\/[^/]+\/reviews$/) && method === "GET") {
      return publicJson(await reviews.publicReviews(path.split("/")[1], Number(url.searchParams.get("page") || 1)), 300);
    }

    // ── Public research / certificates / lesson QA / site settings ──
    if (path === "research" && method === "GET") {
      const { page, pageSize } = pageParams(url);
      const result = await misc.publicResearch(page, pageSize);
      return publicJson({ data: result.data, total: result.total, page: result.page }, 300);
    }
    if (path.startsWith("certificates/verify/") && method === "GET") {
      const id = decodeURIComponent(path.slice("certificates/verify/".length));
      return publicJson(await misc.verifyCertificate(id), 3600);
    }
    if (path.match(/^lessons\/[^/]+\/questions$/) && method === "GET") {
      const lessonId = path.split("/")[1];
      return wrapped(await misc.listLessonQuestions(lessonId));
    }
    if (path === "v1/public/site-settings" && method === "GET") {
      return wrapped(await siteSettings.getMap());
    }

    // ── A2: passkey sign-in (public; challenges are single-use and expire in 5 min) ──
    if (path === "auth/passkey/login-options" && method === "POST") {
      ipLimit(`pk-opt:${meta.ip}`, 60, 3_600_000);
      return json(await passkeys.loginOptions(req.headers.get("origin")));
    }
    if (path === "auth/passkey/login" && method === "POST") {
      ipLimit(`pk-login:${meta.ip}`, 30, 3_600_000);
      const body = await readJson<{ challenge_id?: string; response?: never }>(req);
      return json(await passkeys.loginVerify(req.headers.get("origin"), body ?? {}, meta));
    }

    // ── A2: learning paths + books (public lists; personal flags when signed in) ──
    if (path === "learning-paths" && method === "GET") {
      const user = await optionalAuth(req);
      return user ? personalJson(await learningPaths.listPaths(user)) : publicJsonVary(await learningPaths.listPaths(null), 300);
    }
    if (path.match(/^learning-paths\/[^/]+$/) && method === "GET") {
      const user = await optionalAuth(req);
      const slug = decodeURIComponent(path.split("/")[1]);
      return user ? personalJson(await learningPaths.getPath(user, slug)) : publicJsonVary(await learningPaths.getPath(null, slug), 300);
    }
    if (path === "books" && method === "GET") {
      const user = await optionalAuth(req);
      return user ? personalJson(await books.listBooks(user)) : publicJsonVary(await books.listBooks(null), 300);
    }
    // ── A12: anyone reads the reviews of a published book ──
    if (path.match(/^books\/[^/]+\/reviews$/) && method === "GET") {
      return publicJson(await bookReading.publicReviews(path.split("/")[1], Number(url.searchParams.get("page") || 1)), 300);
    }
    if (path.match(/^books\/[^/]+$/) && method === "GET") {
      const user = await optionalAuth(req);
      const slug = decodeURIComponent(path.split("/")[1]);
      return user ? personalJson(await books.getBook(user, slug)) : publicJsonVary(await books.getBook(null, slug), 300);
    }

    // ── A20: Exam Prep catalogue (public; owned flags when signed in) ──
    if (path === "exam-preps" && method === "GET") {
      const user = await optionalAuth(req);
      return user ? personalJson(await examPrep.listPublic(user)) : publicJsonVary(await examPrep.listPublic(null), 300);
    }
    if (path.match(/^exam-preps\/[^/]+$/) && method === "GET") {
      const user = await optionalAuth(req);
      const slug = decodeURIComponent(path.split("/")[1]);
      return user ? personalJson(await examPrep.getPublic(user, slug)) : publicJsonVary(await examPrep.getPublic(null, slug), 300);
    }

    // ── A5: bundles (public list; owned flags when signed in) ──
    if (path === "bundles" && method === "GET") {
      const user = await optionalAuth(req);
      return user ? personalJson(await bundles.listBundles(user)) : publicJsonVary(await bundles.listBundles(null), 300);
    }
    if (path.match(/^bundles\/[^/]+$/) && method === "GET") {
      const user = await optionalAuth(req);
      const slug = decodeURIComponent(path.split("/")[1]);
      return user ? personalJson(await bundles.getBundle(user, slug)) : publicJsonVary(await bundles.getBundle(null, slug), 300);
    }
    // ── A5: Google OAuth callback (redirect back to the live-sessions page) ──
    // ── A19: "Become an instructor" application (public, accepts the Instructor terms) ──
    if (path === "instructor-applications" && method === "POST") {
      ipLimit(`apply:${meta.ip}`, 20, 3_600_000);
      return json(await instructorApps.apply((await readJson<Record<string, unknown>>(req)) ?? {}), 201);
    }

    // ── A21: FAQ (public) ──
    if (path === "faqs" && method === "GET") {
      return publicJson(await faqs.publicList(), 30);
    }
    // ── A21: traffic analytics beacon (public; the user id is added when signed in) ──
    if (path === "track" && method === "POST") {
      ipLimit(`track:${meta.ip}`, 240, 60_000);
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
      return publicJson(await campaigns.publicActive(), 60);
    }

    // ── A17: Continue with Google (sign in / sign up) — same client + redirect URI as the Meet connection ──
    if (path === "auth/google/start" && method === "GET") {
      ipLimit(`google:${meta.ip}`, 30, 3_600_000);
      const next = safeNextPath(url.searchParams.get("next"));
      try {
        return Response.redirect(googleOAuth.loginAuthUrl(next), 302);
      } catch {
        return Response.redirect(new URL("/login?google=unavailable", req.url), 302);
      }
    }
    if (path === "auth/google/finish" && method === "POST") {
      ipLimit(`google-finish:${meta.ip}`, 30, 600_000);
      const body = await readJson<{ ticket?: string }>(req);
      return json(await auth.googleFinish(body?.ticket ?? "", meta.ip, meta.userAgent, req.cookies.get("lb_ref")?.value ?? null));
    }
    if (path === "google/oauth/callback" && method === "GET") {
      const code = url.searchParams.get("code");
      const state = url.searchParams.get("state") ?? "";
      const login = googleOAuth.readLoginState(state);
      if (login) {
        try {
          if (!code) throw new Error(url.searchParams.get("error") ?? "no code");
          const profile = await googleOAuth.exchangeLoginCode(code);
          const { ticket } = await auth.googleTicket(profile, meta.ip);
          const q = new URLSearchParams({ ticket, ...(login.next ? { next: login.next } : {}) });
          return Response.redirect(new URL(`/login/google?${q}`, req.url), 302);
        } catch (e) {
          const why = e instanceof ApiError && e.code === "account_disabled" ? "disabled" : url.searchParams.get("error") === "access_denied" ? "cancelled" : "failed";
          console.error("[google] sign-in failed:", (e as Error)?.message);
          return Response.redirect(new URL(`/login?google=${why}`, req.url), 302);
        }
      }
      let result = "connected";
      try {
        if (!code) throw new Error(url.searchParams.get("error") ?? "no code");
        await liveSessions.googleCallback(code, state);
      } catch (e) {
        console.error("[google] connect failed:", (e as Error)?.message);
        result = e instanceof ApiError && e.code === "google_no_calendar" ? "no_calendar" : "failed";
      }
      return Response.redirect(new URL(`/dashboard/live-sessions?google=${result}`, req.url), 302);
    }

    // ── A4: daily learning reminders (Vercel Cron sends "Authorization: Bearer <CRON_SECRET>") ──
    if (path === "cron/reminders" && method === "GET") {
      const secret = process.env.CRON_SECRET?.trim();
      if (!secret || req.headers.get("authorization") !== `Bearer ${secret}`) throw Err.unauthorized();
      const dryRun = url.searchParams.get("dry") === "1";
      // A18: keep instructor earnings in step with payments even when nobody opens the earnings pages
      const earningsSync = dryRun ? null : await earnings.syncEarnings(true).catch(() => null);
      // A21: old page views / visits are removed (traffic analytics keeps 180 days of pages)
      const trafficPrune = dryRun ? null : await traffic.prune().catch(() => null);
      return json({ ...(await reminders.runReminders({ dryRun })), earnings_sync: earningsSync, traffic_prune: trafficPrune });
    }
    // ── A4: one-click "stop reminders" link from the e-mail (signed, no sign-in needed) ──
    if (path === "email/unsubscribe" && method === "GET") {
      const u = url.searchParams.get("u") ?? "";
      const t = url.searchParams.get("t") ?? "";
      const ok = isUuid(u) && checkUnsubscribeToken(u, t);
      if (ok) await prisma.user.updateMany({ where: { id: u, emailRemindersOffAt: null }, data: { emailRemindersOffAt: new Date() } });
      const msg = ok
        ? "You will not receive learning reminder e-mails any more. You can turn them on again in Settings."
        : "This link is not valid.";
      return new Response(
        `<!doctype html><meta name="viewport" content="width=device-width,initial-scale=1"><title>Laambad</title><body style="font-family:Arial,sans-serif;background:#EEF1F5;margin:0;padding:48px 16px;text-align:center;color:#0B1F3A"><div style="max-width:420px;margin:auto;background:#fff;border-radius:16px;padding:28px"><h1 style="font-size:20px">Laambad</h1><p>${msg}</p><p><a href="/dashboard/settings" style="color:#E84A27">Open settings</a></p></div></body>`,
        { status: ok ? 200 : 400, headers: { "Content-Type": "text/html; charset=utf-8", "Cache-Control": "no-store" } }
      );
    }

    // ── Users (under /api/users) ──
    if (path === "users" && method === "GET") {
      const user = await requireAuth(req);
      requirePerm(user, "users.read");
      const { page, pageSize } = pageParams(url);
      const result = await misc.listUsers(page, pageSize, {
        q: url.searchParams.get("q") ?? undefined,
        role: url.searchParams.get("role") ?? undefined,
      });
      return paginated(result.data, result.total, result.page);
    }
    if (path.match(/^users\/[^/]+$/) && method === "GET") {
      const user = await requireAuth(req);
      requirePerm(user, "users.read");
      return json(await misc.getUser(path.split("/")[1]));
    }
    if (path.match(/^users\/[^/]+\/role$/) && method === "PATCH") {
      const user = await requireAuth(req);
      requirePerm(user, "users.write");
      const body = await readJson<{ role: string; role_slug?: string }>(req);
      return json(
        await misc.updateUserRole(path.split("/")[1], body.role_slug || body.role)
      );
    }
    if (path.match(/^users\/[^/]+\/active$/) && method === "PATCH") {
      const user = await requireAuth(req);
      requirePerm(user, "users.write");
      const body = await readJson<{ active?: boolean; is_active?: boolean }>(req);
      return json(
        await misc.setUserActive(
          path.split("/")[1],
          body.active ?? body.is_active ?? true
        )
      );
    }

    if (path.match(/^users\/[^/]+\/password$/) && method === "PATCH") {
      const user = await requireAuth(req);
      requirePerm(user, "users.write");
      const body = await readJson<{ password?: string }>(req);
      return json(await misc.setUserPassword(path.split("/")[1], body.password));
    }

    // ── Notifications public-ish ──
    if (path === "notifications" && method === "GET") {
      const user = await optionalAuth(req);
      if (!user) return json([]);
      return json(await misc.listNotifications(user.user_id));
    }

    // Everything below typically under v1
    if (!path.startsWith("v1/")) throw Err.notFound(`route not found: /api/${path}`);
    const v1 = path.slice(3);

    // me
    if (v1 === "me" && method === "GET") {
      const user = await requireAuth(req);
      return json(await auth.me(user.user_id));
    }
    if (v1 === "me/verify-email/send" && method === "POST") {
      const user = await requireAuth(req);
      return json(await auth.sendVerificationCode(user.user_id, meta.ip));
    }
    if (v1 === "me/verify-email" && method === "POST") {
      const user = await requireAuth(req);
      ipLimit(`verify:${meta.ip}`, 30, 3_600_000);
      const body = await readJson<{ code?: string }>(req);
      return json(await auth.verifyEmail(user.user_id, body?.code ?? ""));
    }
    if (v1 === "me" && method === "PATCH") {
      const user = await requireAuth(req);
      const body = await readJson<{ name?: string; phone?: string; avatar_url?: string }>(req);
      return json(await auth.updateMe(user.user_id, body));
    }

    // dashboard
    if (v1 === "dashboard" && method === "GET") {
      const user = await requireAuth(req);
      return json(await dashboard.overview(user.user_id, url.searchParams.get("course_slug")));
    }
    if (v1 === "dashboard/institute-stats" && method === "GET") {
      const user = await requireAuth(req);
      return json(await dashboard.instituteStats(user));
    }

    // my-courses
    if (v1 === "my-courses" && method === "GET") {
      const user = await requireAuth(req);
      return wrapped(await enrollments.myCourses(user.user_id));
    }

    // uploads
    if (v1 === "uploads/media" && method === "POST") {
      const user = await requireAuth(req);
      const form = await req.formData();
      const file = form.get("file");
      if (!(file instanceof File)) throw Err.invalidInput("file required");
      const folder = String(form.get("folder") || "assets");
      return json(await uploads.uploadMedia(user, file, folder));
    }

    // course categories
    if (v1 === "course-categories" && method === "GET") {
      await requireAuth(req);
      return json(await misc.listCourseCategories());
    }
    if (v1 === "course-categories" && method === "POST") {
      const user = await requireAuth(req);
      requireRole(user, "admin", "instructor");
      const body = await readJson<{ name: string; slug?: string; sort_order?: number }>(req);
      return json(await misc.createCourseCategory(body), 201);
    }
    if (v1.match(/^course-categories\/[^/]+$/) && method === "PATCH") {
      const user = await requireAuth(req);
      requireRole(user, "admin");
      const body = await readJson<{ name?: string; slug?: string; sort_order?: number }>(req);
      return json(await misc.updateCourseCategory(v1.split("/")[1], body));
    }
    if (v1.match(/^course-categories\/[^/]+$/) && method === "DELETE") {
      const user = await requireAuth(req);
      requireRole(user, "admin");
      await misc.deleteCourseCategory(v1.split("/")[1]);
      return noContent();
    }

    // admin
    if (v1 === "admin/ping" && method === "GET") {
      const user = await requireAuth(req);
      requireRole(user, "admin");
      return json({ status: "ok" });
    }
    // Which database is this app connected to? (identity only, never the connection string)
    if (v1 === "admin/db-info" && method === "GET") {
      const user = await requireAuth(req);
      requireRole(user, "admin");
      const { prisma } = await import("@/lib/db");
      const rows = await prisma.$queryRaw<
        { db: string; branch: string | null; endpoint: string | null; project: string | null; users: bigint; courses: bigint }[]
      >`SELECT current_database() AS db,
               current_setting('neon.branch_id', true) AS branch,
               current_setting('neon.endpoint_id', true) AS endpoint,
               current_setting('neon.project_id', true) AS project,
               (SELECT count(*) FROM users) AS users,
               (SELECT count(*) FROM courses) AS courses`;
      const r = rows[0];
      return json({
        target: process.env.LAAMBAD_DB_TARGET ?? "env-file",
        database: r.db,
        neon: r.branch ? { project: r.project, branch: r.branch, endpoint: r.endpoint } : null,
        users: Number(r.users),
        courses: Number(r.courses),
      });
    }
    if (v1 === "admin/site-settings" && method === "GET") {
      const user = await requireAuth(req);
      requireRole(user, "admin");
      const data = await siteSettings.getMap();
      return json({ data, keys: Object.keys(data) });
    }
    if (v1 === "admin/site-settings" && method === "PUT") {
      const user = await requireAuth(req);
      requireRole(user, "admin");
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
      requireRole(user, "admin");
      const form = await req.formData();
      const file = form.get("file");
      const key = String(form.get("key") || form.get("setting_key") || "");
      if (!(file instanceof File) || !key) throw Err.invalidInput("file and key required");
      const buf = Buffer.from(await file.arrayBuffer());
      const url = await siteSettings.uploadSiteImage(
        key,
        file.name,
        file.type || "image/jpeg",
        buf
      );
      return json({ url, key });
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
      return json(await instructorApps.review(user, v1.split("/")[2], (await readJson<Record<string, unknown>>(req)) ?? {}));
    }
    // A19: an admin enrolls an existing student by hand (paid outside the site, a gift …)
    if (v1 === "admin/enrollments" && method === "POST") {
      const user = await requireAuth(req);
      requireRole(user, "admin");
      return json(await manualEnroll.adminEnroll(user, (await readJson<Record<string, unknown>>(req)) ?? {}, meta), 201);
    }
    // A22: manual enrollment — real price + coupon, and books
    if (v1 === "admin/enrollments/quote" && method === "GET") {
      const user = await requireAuth(req);
      return json(await manualEnroll.quote(user, url.searchParams));
    }
    if (v1 === "admin/enrollments/books" && method === "GET") {
      const user = await requireAuth(req);
      return json(await manualEnroll.bookOptions(user));
    }
    if (v1 === "admin/students/search" && method === "GET") {
      const user = await requireAuth(req);
      return json(await manualEnroll.searchStudents(user, url.searchParams.get("q") ?? ""));
    }
    if (v1 === "admin/enrollments" && method === "GET") {
      const user = await requireAuth(req);
      requireRole(user, "admin");
      const { page, pageSize } = pageParams(url);
      const result = await enrollments.adminList(page, pageSize);
      return paginated(result.data, result.total, result.page);
    }
    if (v1.match(/^admin\/enrollments\/[^/]+\/cancel$/) && method === "POST") {
      const user = await requireAuth(req);
      requireRole(user, "admin");
      await enrollments.adminCancel(v1.split("/")[2]);
      return noContent();
    }
    if (v1.match(/^admin\/enrollments\/[^/]+$/) && method === "DELETE") {
      const user = await requireAuth(req);
      requireRole(user, "admin");
      await enrollments.adminDelete(v1.split("/")[2]);
      return noContent();
    }
    if (v1.match(/^admin\/enrollments\/[^/]+\/reactivate$/) && method === "POST") {
      const user = await requireAuth(req);
      requireRole(user, "admin");
      await enrollments.adminReactivate(v1.split("/")[2]);
      return noContent();
    }
    if (v1.match(/^admin\/enrollments\/[^/]+\/approve-offline$/) && method === "POST") {
      const user = await requireAuth(req);
      requireRole(user, "admin");
      return json(await misc.approveOfflineEnrollment(v1.split("/")[2]));
    }
    if (v1 === "admin/payments/pending" && method === "GET") {
      const user = await requireAuth(req);
      requireRole(user, "admin");
      return json(await misc.adminPendingPayments());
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
    if (v1 === "admin/payments" && method === "GET") {
      const user = await requireAuth(req);
      requireRole(user, "admin");
      const { page, pageSize } = pageParams(url);
      const result = await misc.adminListPayments(page, pageSize);
      return paginated(result.data, result.total, result.page);
    }
    // ── A11: coupons (courses and books) ──
    if (v1 === "admin/coupons" && method === "GET") {
      const user = await requireAuth(req);
      requireRole(user, "admin");
      const { page } = pageParams(url);
      return json(await coupons.adminList({ q: url.searchParams.get("q"), status: url.searchParams.get("status"), page: Math.max(1, page), pageSize: 12 }));
    }
    if (v1 === "admin/coupons" && method === "POST") {
      const user = await requireAuth(req);
      requireRole(user, "admin");
      return json(await coupons.adminCreate(await readJson(req)), 201);
    }
    if (v1.match(/^admin\/coupons\/[^/]+$/) && method === "PATCH") {
      const user = await requireAuth(req);
      requireRole(user, "admin");
      return json(await coupons.adminUpdate(v1.split("/")[2], await readJson(req)));
    }
    if (v1.match(/^admin\/coupons\/[^/]+$/) && method === "DELETE") {
      const user = await requireAuth(req);
      requireRole(user, "admin");
      return json(await coupons.adminDelete(v1.split("/")[2]));
    }
    if (v1 === "admin/audit-logs" && method === "GET") {
      const user = await requireAuth(req);
      requireRole(user, "admin");
      const { page, pageSize } = pageParams(url);
      const result = await misc.listAuditLogs(page, pageSize);
      return paginated(result.data, result.total, result.page);
    }

    // courses CRUD
    if (v1 === "courses" && method === "GET") {
      const user = await requireAuth(req);
      requirePerm(user, "courses.read");
      const { page, pageSize } = pageParams(url);
      const mine = url.searchParams.get("mine") === "1";
      const publishedOnly = url.searchParams.get("published_only") === "1";
      const result = await courses.listAuth(user, page, pageSize, mine, publishedOnly, {
        q: url.searchParams.get("q"),
        status: url.searchParams.get("status"),
      });
      return paginated(result.data, result.total, result.page);
    }
    if (v1 === "courses" && method === "POST") {
      const user = await requireAuth(req);
      const body = await readJson<{
        title: string;
        slug?: string;
        description?: string;
        category_id?: string;
      }>(req);
      return json(await courses.create(user, body), 201);
    }
    if (v1.match(/^courses\/slug\/[^/]+$/) && method === "GET") {
      const user = await requireAuth(req);
      const slug = decodeURIComponent(v1.slice("courses/slug/".length));
      return json(await courses.getBySlugAuth(slug, user));
    }
    if (v1.match(/^courses\/[^/]+\/enroll$/) && method === "POST") {
      const user = await requireAuth(req);
      const courseId = v1.split("/")[1];
      let coupon: string | undefined;
      try {
        const body = await readJson<{ coupon_code?: string }>(req);
        coupon = body.coupon_code || url.searchParams.get("coupon_code") || undefined;
      } catch {
        coupon = url.searchParams.get("coupon_code") || undefined;
      }
      await auth.requireVerifiedEmail(user);
      return json(await enrollments.enroll(user, courseId, coupon), 201);
    }
    if (v1.match(/^courses\/[^/]+\/coupon-preview$/) && method === "POST") {
      const user = await requireAuth(req);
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
    if (v1.match(/^courses\/[^/]+\/progress$/) && method === "GET") {
      const user = await requireAuth(req);
      return json(await enrollments.getProgress(user, v1.split("/")[1]));
    }
    if (v1.match(/^courses\/[^/]+\/status$/) && method === "POST") {
      const user = await requireAuth(req);
      const body = await readJson<{ status: string }>(req);
      return json(await courses.setStatus(user, v1.split("/")[1], body.status));
    }
    if (v1.match(/^courses\/[^/]+\/publish$/) && method === "POST") {
      const user = await requireAuth(req);
      return json(await courses.publish(user, v1.split("/")[1]));
    }
    if (v1.match(/^courses\/[^/]+\/unpublish$/) && method === "POST") {
      const user = await requireAuth(req);
      return json(await courses.unpublish(user, v1.split("/")[1]));
    }
    if (v1.match(/^courses\/[^/]+\/approve$/) && method === "POST") {
      const user = await requireAuth(req);
      const body = await readJson<{ note?: string }>(req).catch(() => ({}) as { note?: string });
      return json(await courseReview.approveCourse(user, v1.split("/")[1], body?.note));
    }
    if (v1.match(/^courses\/[^/]+\/reject$/) && method === "POST") {
      const user = await requireAuth(req);
      const body = await readJson<{ note?: string }>(req).catch(() => ({}) as { note?: string });
      return json(await courseReview.rejectCourse(user, v1.split("/")[1], body?.note));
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
      const body = await readJson<{ phone?: string }>(req);
      return json(await bundles.payWithWaafi(user, v1.split("/")[1], body ?? {}));
    }
    if (v1.match(/^bundles\/[^/]+\/pay\/manual$/) && method === "POST") {
      const user = await requireAuth(req);
      await auth.requireVerifiedEmail(user);
      const body = await readJson<{ sender_phone?: string; reference?: string }>(req);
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
    if (v1 === "admin/bundle-orders" && method === "GET") {
      const user = await requireAuth(req);
      return json(await bundles.adminOrders(user, url.searchParams.get("status")));
    }
    if (v1.match(/^admin\/bundle-orders\/[^/]+\/(approve|reject)$/) && method === "POST") {
      const user = await requireAuth(req);
      const [, , id, action] = v1.split("/");
      const body = await readJson<{ reference?: string; reason?: string }>(req).catch(() => ({}) as { reference?: string; reason?: string });
      return json(await bundles.adminDecide(user, id, action === "approve", action === "approve" ? body?.reference : body?.reason));
    }

    // ── A5: live sessions (Google Meet) ──
    if (v1 === "live-sessions" && method === "GET") {
      const user = await requireAuth(req);
      return json(await liveSessions.myUpcoming(user));
    }
    if (v1.match(/^courses\/[^/]+\/live-sessions$/) && method === "GET") {
      const user = await requireAuth(req);
      return json(await liveSessions.listForCourse(user, v1.split("/")[1]));
    }
    if (v1.match(/^courses\/[^/]+\/live-sessions$/) && method === "POST") {
      const user = await requireAuth(req);
      return json(await liveSessions.create(user, v1.split("/")[1], await readJson(req)), 201);
    }
    // A19: join (attendance), end, report
    if (v1.match(/^live-sessions\/[^/]+\/join$/) && method === "POST") {
      const user = await requireAuth(req);
      return json(await liveSessions.join(user, v1.split("/")[1]));
    }
    if (v1.match(/^live-sessions\/[^/]+\/end$/) && method === "POST") {
      const user = await requireAuth(req);
      return json(await liveSessions.end(user, v1.split("/")[1]));
    }
    if (v1.match(/^live-sessions\/[^/]+\/report$/) && method === "GET") {
      const user = await requireAuth(req);
      return json(await liveSessions.report(user, v1.split("/")[1]));
    }
    if (v1 === "staff/live-report" && method === "GET") {
      const user = await requireAuth(req);
      return json(await liveSessions.staffReport(user, { course: url.searchParams.get("course") }));
    }
    if (v1.match(/^live-sessions\/[^/]+$/) && method === "PATCH") {
      const user = await requireAuth(req);
      return json(await liveSessions.update(user, v1.split("/")[1], await readJson(req)));
    }
    if (v1.match(/^live-sessions\/[^/]+$/) && method === "DELETE") {
      const user = await requireAuth(req);
      return json(await liveSessions.cancel(user, v1.split("/")[1]));
    }
    if (v1 === "google/status" && method === "GET") {
      const user = await requireAuth(req);
      return json(await liveSessions.googleStatus(user));
    }
    if (v1 === "google/connect" && method === "POST") {
      const user = await requireAuth(req);
      return json(liveSessions.googleConnectUrl(user));
    }
    if (v1 === "google/connection" && method === "DELETE") {
      const user = await requireAuth(req);
      return json(await liveSessions.googleDisconnect(user));
    }

    // ── A5: certificate builder ──
    if (v1 === "certificate-templates" && method === "GET") {
      const user = await requireAuth(req);
      return json(await certTemplates.list(user));
    }
    if (v1 === "certificate-templates" && method === "POST") {
      const user = await requireAuth(req);
      return json(await certTemplates.create(user, await readJson(req)), 201);
    }
    if (v1.match(/^certificate-templates\/[^/]+$/) && method === "PATCH") {
      const user = await requireAuth(req);
      return json(await certTemplates.update(user, v1.split("/")[1], await readJson(req)));
    }
    if (v1.match(/^certificate-templates\/[^/]+$/) && method === "DELETE") {
      const user = await requireAuth(req);
      return json(await certTemplates.remove(user, v1.split("/")[1]));
    }
    // ── A5: prerequisites ──
    if (v1.match(/^courses\/[^/]+\/prerequisites$/) && method === "GET") {
      const user = await requireAuth(req);
      const id = v1.split("/")[1];
      if (!isUuid(id)) throw Err.notFound("course not found");
      return json({ data: await prerequisites.listFor(id), missing: await prerequisites.missingFor(user.user_id, id) });
    }
    if (v1.match(/^courses\/[^/]+\/prerequisites$/) && method === "PUT") {
      const user = await requireAuth(req);
      const body = await readJson<{ course_ids?: unknown }>(req);
      return json({ data: await prerequisites.setFor(user, v1.split("/")[1], body?.course_ids ?? []) });
    }
    if (v1 === "admin/course-reviews" && method === "GET") {
      const user = await requireAuth(req);
      return json(await courseReview.queue(user));
    }
    if (v1 === "admin/course-reviews/count" && method === "GET") {
      const user = await requireAuth(req);
      requireRole(user, "admin");
      return json(await courseReview.pendingCount());
    }
    if (v1.match(/^courses\/[^/]+\/sections$/) && method === "POST") {
      const user = await requireAuth(req);
      const body = await readJson<{ title: string; sort_order?: number; schedule_days?: number | null }>(req);
      return json(await courses.addSection(user, v1.split("/")[1], body), 201);
    }
    // A6: staff get every assignment of the course, students the ones in the curriculum + their status
    if (v1.match(/^courses\/[^/]+\/assignments$/) && method === "GET") {
      const user = await requireAuth(req);
      return json(await assignments.listForCourse(user, v1.split("/")[1]));
    }
    if (v1.match(/^courses\/[^/]+\/assignments$/) && method === "POST") {
      const user = await requireAuth(req);
      const body = await readJson<Parameters<typeof assignments.createForCourse>[2]>(req);
      return json(await assignments.createForCourse(user, v1.split("/")[1], body), 201);
    }
    // A6: everything besides the lessons, in one request (learn page / Course Builder)
    if (v1.match(/^courses\/[^/]+\/learning-items$/) && method === "GET") {
      const user = await requireAuth(req);
      return json(await courseItems.learningItems(user, v1.split("/")[1]));
    }
    if (v1.match(/^courses\/[^/]+\/builder-items$/) && method === "GET") {
      const user = await requireAuth(req);
      return json(await courseItems.builderItems(user, v1.split("/")[1]));
    }
    if (v1.match(/^courses\/[^/]+\/resources$/) && method === "POST") {
      const user = await requireAuth(req);
      const body = await readJson<Parameters<typeof resources.createResource>[2]>(req);
      return json(await resources.createResource(user, v1.split("/")[1], body), 201);
    }
    if (v1.match(/^courses\/[^/]+\/quizzes$/) && method === "GET") {
      const user = await requireAuth(req);
      const courseId = v1.split("/")[1];
      // staff of the course: full list (drafts too); students: published quizzes with their status
      const takeView = url.searchParams.get("view") === "take";
      if (!takeView && (await quizTaking.canManageCourse(user, courseId))) return json(await quizzes.listByCourse(courseId));
      return json({ data: await quizTaking.courseQuizzes(user, courseId) });
    }
    // Phase 2: what is left before the certificate (lessons, quizzes, assignments)
    if (v1.match(/^courses\/[^/]+\/certificate\/requirements$/) && method === "GET") {
      const user = await requireAuth(req);
      return json(await certificateRules.forCourse(user, v1.split("/")[1]));
    }
    if (v1 === "my/certificate-progress" && method === "GET") {
      const user = await requireAuth(req);
      return json(await certificateRules.inProgress(user));
    }
    if (v1.match(/^courses\/[^/]+\/certificate$/) && method === "POST") {
      const user = await requireAuth(req);
      return json(await misc.issueCertificate(user, v1.split("/")[1]), 201);
    }
    // A20: Exam Prep — students
    if (v1 === "me/exam-preps" && method === "GET") {
      const user = await requireAuth(req);
      return json(await examPrep.mine(user));
    }
    if (v1.match(/^exam-preps\/[^/]+\/buy$/) && method === "POST") {
      const user = await requireAuth(req);
      await auth.requireVerifiedEmail(user);
      return json(await examPrep.buy(user, v1.split("/")[1], (await readJson<Record<string, unknown>>(req)) ?? {}));
    }
    if (v1.match(/^exam-preps\/[^/]+\/enroll$/) && method === "POST") {
      const user = await requireAuth(req);
      return json(await examPrep.enroll(user, v1.split("/")[1]));
    }
    if (v1.match(/^staff\/exam-preps\/[^/]+\/sections$/) && method === "POST") {
      const user = await requireAuth(req);
      return json(await examPrep.addSection(user, v1.split("/")[2], (await readJson<Record<string, unknown>>(req)) ?? {}), 201);
    }
    // A24: the AI writes a section's questions from the book pages
    if (v1.match(/^staff\/exam-prep-sections\/[^/]+\/generate$/) && method === "POST") {
      const user = await requireAuth(req);
      return json(await examAi.generateSection(user, v1.split("/")[2]));
    }
    if (v1.match(/^staff\/exam-prep-sections\/[^/]+$/) && method === "PATCH") {
      const user = await requireAuth(req);
      return json(await examPrep.updateSection(user, v1.split("/")[2], (await readJson<Record<string, unknown>>(req)) ?? {}));
    }
    if (v1.match(/^staff\/exam-prep-sections\/[^/]+$/) && method === "DELETE") {
      const user = await requireAuth(req);
      return json(await examPrep.deleteSection(user, v1.split("/")[2]));
    }
    if (v1.match(/^exam-preps\/[^/]+\/attempts$/) && method === "POST") {
      const user = await requireAuth(req);
      return json(await examPrep.start(user, v1.split("/")[1]), 201);
    }
    if (v1.match(/^exam-prep-attempts\/[^/]+\/submit$/) && method === "POST") {
      const user = await requireAuth(req);
      return json(await examPrep.submit(user, v1.split("/")[1], (await readJson<Record<string, unknown>>(req)) ?? {}));
    }
    if (v1.match(/^exam-prep-attempts\/[^/]+$/) && method === "GET") {
      const user = await requireAuth(req);
      return json(await examPrep.review(user, v1.split("/")[1]));
    }
    // A20: Exam Prep — staff
    if (v1 === "staff/exam-preps" && method === "GET") {
      const user = await requireAuth(req);
      return json(await examPrep.staffList(user));
    }
    if (v1 === "staff/exam-preps/pending-count" && method === "GET") {
      const user = await requireAuth(req);
      return json(await examPrep.pendingCount(user));
    }
    if (v1 === "staff/exam-preps" && method === "POST") {
      const user = await requireAuth(req);
      return json(await examPrep.create(user, (await readJson<Record<string, unknown>>(req)) ?? {}), 201);
    }
    if (v1 === "staff/exam-prep-payments" && method === "GET") {
      const user = await requireAuth(req);
      return json(await examPrep.pendingPayments(user));
    }
    if (v1.match(/^staff\/exam-prep-payments\/[^/]+$/) && method === "POST") {
      const user = await requireAuth(req);
      return json(await examPrep.settlePayment(user, v1.split("/")[2], (await readJson<Record<string, unknown>>(req)) ?? {}));
    }
    if (v1.match(/^staff\/exam-preps\/[^/]+$/) && method === "GET") {
      const user = await requireAuth(req);
      return json(await examPrep.staffGet(user, v1.split("/")[2]));
    }
    if (v1.match(/^staff\/exam-preps\/[^/]+$/) && method === "PATCH") {
      const user = await requireAuth(req);
      return json(await examPrep.update(user, v1.split("/")[2], (await readJson<Record<string, unknown>>(req)) ?? {}));
    }
    if (v1.match(/^staff\/exam-preps\/[^/]+$/) && method === "DELETE") {
      const user = await requireAuth(req);
      return json(await examPrep.remove(user, v1.split("/")[2]));
    }
    if (v1.match(/^staff\/exam-preps\/[^/]+\/status$/) && method === "POST") {
      const user = await requireAuth(req);
      return json(await examPrep.setStatus(user, v1.split("/")[2], (await readJson<Record<string, unknown>>(req)) ?? {}));
    }
    if (v1.match(/^staff\/exam-preps\/[^/]+\/questions$/) && method === "POST") {
      const user = await requireAuth(req);
      return json(await examPrep.addQuestion(user, v1.split("/")[2], (await readJson<Record<string, unknown>>(req)) ?? {}), 201);
    }
    if (v1.match(/^staff\/exam-prep-questions\/[^/]+$/) && method === "PATCH") {
      const user = await requireAuth(req);
      return json(await examPrep.updateQuestion(user, v1.split("/")[2], (await readJson<Record<string, unknown>>(req)) ?? {}));
    }
    if (v1.match(/^staff\/exam-prep-questions\/[^/]+$/) && method === "DELETE") {
      const user = await requireAuth(req);
      return json(await examPrep.deleteQuestion(user, v1.split("/")[2]));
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
      const body = await readJson<{ coupon_code?: string }>(req).catch(() => ({}) as { coupon_code?: string });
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
      const body = await readJson<{ coupon_code?: string; provider?: string; sender_phone?: string; reference?: string }>(req);
      await auth.requireVerifiedEmail(user);
      return json(await misc.createPayment(user, v1.split("/")[1], body), 201);
    }
    // WaafiPay USSD purchase: blocks until the payer confirms with the PIN on the phone (≈ up to 1–2 min)
    if (v1.match(/^courses\/[^/]+\/payments\/waafi$/) && method === "POST") {
      const user = await requireAuth(req);
      const body = await readJson<{ phone?: string; coupon_code?: string }>(req);
      await auth.requireVerifiedEmail(user);
      return json(await misc.payWithWaafi(user, v1.split("/")[1], body ?? {}));
    }
    if (v1.match(/^courses\/[^/]+\/reviews$/) && method === "GET") {
      await requireAuth(req);
      return json(await misc.listReviews(v1.split("/")[1]));
    }
    // A7: only a student with access reviews a course, once (posting again updates the review)
    if (v1.match(/^courses\/[^/]+\/reviews$/) && method === "POST") {
      const user = await requireAuth(req);
      const body = await readJson<{ rating?: unknown; comment?: unknown }>(req);
      return json(await reviews.saveMine(user, v1.split("/")[1], body ?? {}), 201);
    }
    if (v1.match(/^courses\/[^/]+\/reviews\/stats$/) && method === "GET") {
      await requireAuth(req);
      return json(await misc.reviewStats(v1.split("/")[1]));
    }
    if (v1.match(/^courses\/[^/]+\/reviews\/summary$/) && method === "GET") {
      const user = await requireAuth(req);
      return json(await reviews.summary(user, v1.split("/")[1]));
    }
    // A7: course announcements
    if (v1.match(/^courses\/[^/]+\/announcements$/) && method === "GET") {
      const user = await requireAuth(req);
      return json(await announcements.listForCourse(user, v1.split("/")[1]));
    }
    if (v1.match(/^courses\/[^/]+\/announcements$/) && method === "POST") {
      const user = await requireAuth(req);
      const body = await readJson<{ title?: unknown; body?: unknown }>(req);
      return json(await announcements.create(user, v1.split("/")[1], body ?? {}), 201);
    }
    if (v1.match(/^courses\/[^/]+$/) && method === "GET") {
      const user = await requireAuth(req);
      return json(await courses.getById(v1.split("/")[1], false, user));
    }
    if (v1.match(/^courses\/[^/]+$/) && method === "PATCH") {
      const user = await requireAuth(req);
      const body = await readJson<Parameters<typeof courses.update>[2]>(req);
      return json(await courses.update(user, v1.split("/")[1], body));
    }
    if (v1.match(/^courses\/[^/]+$/) && method === "DELETE") {
      const user = await requireAuth(req);
      await courses.remove(user, v1.split("/")[1]);
      return noContent();
    }

    // enrollments create
    if (v1 === "enrollments" && method === "POST") {
      const user = await requireAuth(req);
      const body = await readJson<{ course_id: string; coupon_code?: string }>(req);
      await auth.requireVerifiedEmail(user);
      return json(await enrollments.enroll(user, body.course_id, body.coupon_code), 201);
    }

    // sections / lessons
    if (v1.match(/^sections\/[^/]+\/lessons$/) && method === "POST") {
      const user = await requireAuth(req);
      const body = await readJson<{
        title: string;
        description?: string;
        content?: string;
        video_provider?: string;
        video_url?: string;
        attachments?: { name: string; url: string }[];
        sort_order?: number;
      }>(req);
      return json(await courses.addLesson(user, v1.split("/")[1], body), 201);
    }
    if (v1.match(/^sections\/[^/]+$/) && method === "PATCH") {
      const user = await requireAuth(req);
      const body = await readJson<{ title?: string; sort_order?: number; schedule_days?: number | null }>(req);
      return json(await courses.updateSection(user, v1.split("/")[1], body));
    }
    if (v1.match(/^sections\/[^/]+$/) && method === "DELETE") {
      const user = await requireAuth(req);
      await courses.deleteSection(user, v1.split("/")[1]);
      return noContent();
    }
    if (v1.match(/^lessons\/[^/]+\/progress$/) && method === "PATCH") {
      const user = await requireAuth(req);
      const body = await readJson<{ completed?: boolean; completed_percent?: number; watched_percent?: number }>(req);
      if (isUuid(v1.split("/")[1])) await sequencing.assertLessonOpen(user, v1.split("/")[1]); // A5: in order
      return json(await enrollments.updateLessonProgress(user, v1.split("/")[1], body));
    }
    if (v1.match(/^lessons\/[^/]+\/vdocipher$/) && method === "GET") {
      const user = await requireAuth(req);
      // the page that embeds the player: its hostname goes into the OTP as the allowed domain
      let host: string | undefined;
      try {
        const ref = req.headers.get("referer") || req.headers.get("origin");
        host = ref ? new URL(ref).hostname : (req.headers.get("host") ?? "").split(":")[0] || undefined;
      } catch {
        host = undefined;
      }
      await auth.requireVerifiedEmail(user);
      if (isUuid(v1.split("/")[1])) await sequencing.assertLessonOpen(user, v1.split("/")[1]); // A5: in order
      return json(await enrollments.vdocipherPlayback(user, v1.split("/")[1], host));
    }
    if (v1.match(/^lessons\/[^/]+\/questions$/) && method === "POST") {
      const user = await requireAuth(req);
      const body = await readJson<{ body: string }>(req);
      return json({ data: await misc.createLessonQuestion(user, v1.split("/")[1], body.body) }, 201);
    }
    if (v1.match(/^lessons\/[^/]+$/) && method === "PATCH") {
      const user = await requireAuth(req);
      const body = await readJson<Parameters<typeof courses.updateLesson>[2]>(req);
      return json(await courses.updateLesson(user, v1.split("/")[1], body));
    }
    if (v1.match(/^lessons\/[^/]+$/) && method === "DELETE") {
      const user = await requireAuth(req);
      await courses.deleteLesson(user, v1.split("/")[1]);
      return noContent();
    }
    if (v1.match(/^lesson-questions\/[^/]+$/) && method === "PATCH") {
      const user = await requireAuth(req);
      // the Q&A panel sends { answer }; older callers sent { answer_body }
      const body = await readJson<{ answer?: string; answer_body?: string }>(req);
      return wrapped(await misc.answerLessonQuestion(user, v1.split("/")[1], body.answer ?? body.answer_body ?? ""));
    }

    // A6: course resources (Course Builder)
    if (v1.match(/^course-resources\/[^/]+$/) && method === "PATCH") {
      const user = await requireAuth(req);
      const body = await readJson<{ title?: string; lesson_id?: string | null }>(req);
      return json(await resources.updateResource(user, v1.split("/")[1], body));
    }
    if (v1.match(/^course-resources\/[^/]+$/) && method === "DELETE") {
      const user = await requireAuth(req);
      await resources.deleteResource(user, v1.split("/")[1]);
      return noContent();
    }

    // A6: files for course resources / assignment briefs (staff) and assignment answers (students)
    if (v1 === "uploads/ticket" && method === "POST") {
      const user = await requireAuth(req);
      return json(await uploads.fileTicket(user, await readJson(req)));
    }
    if (v1 === "uploads/file" && method === "POST") {
      const user = await requireAuth(req);
      return json(await uploads.uploadFileLocally(user, await req.formData()), 201);
    }

    // assignments
    if (v1 === "my/assignments" && method === "GET") {
      const user = await requireAuth(req);
      return json(await assignments.myAssignments(user));
    }
    if (v1 === "staff/assignments" && method === "GET") {
      const user = await requireAuth(req);
      return json(await assignments.staffAssignments(user));
    }
    if (v1.match(/^assignments\/[^/]+\/submissions\/me$/) && method === "GET") {
      const user = await requireAuth(req);
      return json(await assignments.mySubmission(user, v1.split("/")[1]));
    }
    if (v1.match(/^assignments\/[^/]+\/submissions$/) && method === "POST") {
      const user = await requireAuth(req);
      const body = await readJson<{ body?: string; files?: unknown; file_url?: string }>(req);
      await auth.requireVerifiedEmail(user);
      return json(await assignments.submit(user, v1.split("/")[1], body ?? {}), 201);
    }
    if (v1.match(/^assignments\/[^/]+\/submissions$/) && method === "GET") {
      const user = await requireAuth(req);
      return json(await assignments.listSubmissions(user, v1.split("/")[1]));
    }
    if (v1.match(/^assignments\/[^/]+$/) && method === "GET") {
      const user = await requireAuth(req);
      return json(await assignments.getAssignment(user, v1.split("/")[1]));
    }
    if (v1.match(/^assignments\/[^/]+$/) && method === "PATCH") {
      const user = await requireAuth(req);
      const body = await readJson<Parameters<typeof assignments.updateAssignment>[2]>(req);
      return json(await assignments.updateAssignment(user, v1.split("/")[1], body));
    }
    if (v1.match(/^assignments\/[^/]+$/) && method === "DELETE") {
      const user = await requireAuth(req);
      await assignments.deleteAssignment(user, v1.split("/")[1]);
      return noContent();
    }
    if (v1.match(/^submissions\/[^/]+\/grade$/) && method === "PATCH") {
      const user = await requireAuth(req);
      const body = await readJson<{ grade?: unknown; feedback?: unknown }>(req);
      return json(await assignments.gradeSubmission(user, v1.split("/")[1], body ?? {}));
    }

    // quizzes
    if (v1 === "quizzes" && method === "POST") {
      const user = await requireAuth(req);
      const body = await readJson<Parameters<typeof quizzes.saveQuiz>[2]>(req);
      return json(await quizzes.saveQuiz(user, null, body), 201);
    }
    // A6: Course Builder saves a quiz with all its questions at once
    if (v1.match(/^quizzes\/[^/]+$/) && method === "PUT") {
      const user = await requireAuth(req);
      const body = await readJson<Parameters<typeof quizzes.saveQuiz>[2]>(req);
      return json(await quizzes.saveQuiz(user, v1.split("/")[1], body));
    }
    if (v1.match(/^quizzes\/[^/]+\/questions$/) && method === "POST") {
      const user = await requireAuth(req);
      const body = await readJson<{
        type: string;
        text: string;
        explanation?: string;
        points?: number;
        sort_order?: number;
        options_json?: unknown;
        correct_answer?: string;
      }>(req);
      return json(await quizzes.addQuestion(user, v1.split("/")[1], body), 201);
    }
    if (v1.match(/^quizzes\/[^/]+\/attempts$/) && method === "POST") {
      const user = await requireAuth(req);
      return json(await quizTaking.startAttempt(user, v1.split("/")[1], meta), 201);
    }
    if (v1.match(/^quizzes\/[^/]+\/attempts$/) && method === "GET") {
      const user = await requireAuth(req);
      return json(await quizzes.listAttempts(user, v1.split("/")[1]));
    }
    if (v1.match(/^quizzes\/[^/]+$/) && method === "GET") {
      const user = await requireAuth(req);
      const quizId = v1.split("/")[1];
      // the answer key only for the course staff; students get the quiz without answers
      const takeView = url.searchParams.get("view") === "take";
      if (!takeView && (await quizTaking.canManageQuiz(user, quizId))) return json(await quizzes.staffQuiz(user, quizId));
      return json(await quizTaking.quizForTaking(user, quizId));
    }
    if (v1.match(/^quizzes\/[^/]+$/) && method === "PATCH") {
      const user = await requireAuth(req);
      const body = await readJson<Record<string, unknown>>(req);
      return json(await quizzes.updateQuiz(user, v1.split("/")[1], body as never));
    }
    if (v1.match(/^quizzes\/[^/]+$/) && method === "DELETE") {
      const user = await requireAuth(req);
      await quizzes.deleteQuiz(user, v1.split("/")[1]);
      return noContent();
    }
    if (v1.match(/^questions\/[^/]+$/) && method === "PATCH") {
      const user = await requireAuth(req);
      const body = await readJson<Record<string, unknown>>(req);
      return json(await quizzes.updateQuestion(user, v1.split("/")[1], body as never));
    }
    if (v1.match(/^questions\/[^/]+$/) && method === "DELETE") {
      const user = await requireAuth(req);
      await quizzes.deleteQuestion(user, v1.split("/")[1]);
      return noContent();
    }
    if (v1.match(/^attempts\/[^/]+\/submit$/) && method === "POST") {
      const user = await requireAuth(req);
      const body = await readJson<{ answers: { question_id: string; keys?: string[]; answer?: string }[] }>(req);
      return json(await quizTaking.submitAttempt(user, v1.split("/")[1], body?.answers || []));
    }
    if (v1.match(/^attempts\/[^/]+$/) && method === "GET") {
      const user = await requireAuth(req);
      return json(await quizTaking.attemptResult(user, v1.split("/")[1]));
    }

    // certificates
    if (v1 === "certificates" && method === "GET") {
      const user = await requireAuth(req);
      return wrapped(await misc.listCertificates(user.user_id));
    }
    if (v1.match(/^certificates\/[^/]+$/) && method === "GET") {
      const user = await requireAuth(req);
      return json(await misc.getCertificate(user.user_id, v1.split("/")[1]));
    }

    // payments
    if (v1 === "payments" && method === "GET") {
      const user = await requireAuth(req);
      return json(await misc.listMyPayments(user.user_id));
    }
    if (v1.match(/^payments\/[^/]+\/complete$/) && method === "POST") {
      const user = await requireAuth(req);
      requireRole(user, "admin");
      const body = await readJson<{ reference?: string }>(req).catch(() => ({ reference: undefined }));
      return json(await misc.completePayment(v1.split("/")[1], body?.reference));
    }
    if (v1.match(/^payments\/[^/]+\/reject$/) && method === "POST") {
      const user = await requireAuth(req);
      requireRole(user, "admin");
      const body = await readJson<{ reason?: string }>(req).catch(() => ({ reason: undefined }));
      return json(await misc.rejectPayment(v1.split("/")[1], body?.reason));
    }
    if (v1.match(/^payments\/[^/]+\/refund$/) && method === "POST") {
      const user = await requireAuth(req);
      requireRole(user, "admin");
      const body = await readJson<{ reason?: string }>(req).catch(() => ({ reason: undefined }));
      return json(await misc.refundPayment(v1.split("/")[1], body.reason));
    }

    // notifications
    if (v1 === "notifications" && method === "GET") {
      const user = await requireAuth(req);
      if (!url.searchParams.get("page")) return json(await misc.listNotifications(user.user_id));
      const { page, pageSize } = pageParams(url);
      return json(
        await misc.pagedNotifications(user.user_id, {
          page,
          pageSize: url.searchParams.get("page_size") ? pageSize : 12,
          unreadOnly: url.searchParams.get("unread") === "1",
        })
      );
    }
    if (v1 === "notifications/unread-count" && method === "GET") {
      const user = await requireAuth(req);
      return json(await misc.unreadNotificationCount(user.user_id));
    }
    if (v1.match(/^notifications\/[^/]+\/read$/) && method === "PATCH") {
      const user = await requireAuth(req);
      await misc.markNotificationRead(user.user_id, v1.split("/")[1]);
      return noContent();
    }
    if (v1 === "notifications/read-all" && method === "POST") {
      const user = await requireAuth(req);
      await misc.markAllNotificationsRead(user.user_id);
      return noContent();
    }

    // research
    if (v1 === "research/categories" && method === "GET") {
      await requireAuth(req);
      return json(await misc.listResearchCategories());
    }
    if (v1 === "research/categories" && method === "POST") {
      const user = await requireAuth(req);
      requirePerm(user, "research.moderate");
      const body = await readJson<{ name: string; slug?: string }>(req);
      return json(await misc.createResearchCategory(body), 201);
    }
    if (v1.match(/^research\/categories\/[^/]+$/) && method === "PATCH") {
      const user = await requireAuth(req);
      requirePerm(user, "research.moderate");
      const body = await readJson<{ name?: string; slug?: string }>(req);
      return json(await misc.updateResearchCategory(v1.split("/")[2], body));
    }
    if (v1.match(/^research\/categories\/[^/]+$/) && method === "DELETE") {
      const user = await requireAuth(req);
      requirePerm(user, "research.moderate");
      await misc.deleteResearchCategory(v1.split("/")[2]);
      return noContent();
    }
    if (v1 === "research/papers" && method === "GET") {
      await requireAuth(req);
      const { page, pageSize } = pageParams(url);
      const result = await misc.listResearchPapers(page, pageSize);
      return paginated(result.data, result.total, result.page);
    }
    if (v1 === "research/papers" && method === "POST") {
      const user = await requireAuth(req);
      const body = await readJson<{
        title: string;
        abstract?: string;
        pdf_url: string;
        category_ids?: string[];
      }>(req);
      return json(await misc.createResearchPaper(user, body), 201);
    }
    if (v1.match(/^research\/papers\/[^/]+\/submit$/) && method === "POST") {
      const user = await requireAuth(req);
      return json(await misc.submitResearchPaper(user, v1.split("/")[2]));
    }
    if (v1.match(/^research\/papers\/[^/]+\/status$/) && method === "PATCH") {
      const user = await requireAuth(req);
      requirePerm(user, "research.moderate");
      const body = await readJson<{ status: string }>(req);
      return json(await misc.setResearchPaperStatus(v1.split("/")[2], body.status));
    }
    if (v1.match(/^research\/papers\/[^/]+\/reviews$/) && method === "POST") {
      const user = await requireAuth(req);
      requirePerm(user, "research.review");
      const body = await readJson<{ comment: string; rating?: number }>(req);
      return json(await misc.addResearchReview(user, v1.split("/")[2], body), 201);
    }
    if (v1.match(/^research\/papers\/[^/]+$/) && method === "GET") {
      await requireAuth(req);
      return json(await misc.getResearchPaper(v1.split("/")[2]));
    }
    if (v1.match(/^research\/papers\/[^/]+$/) && method === "PATCH") {
      const user = await requireAuth(req);
      const body = await readJson<{ title?: string; abstract?: string; pdf_url?: string }>(req);
      return json(await misc.updateResearchPaper(user, v1.split("/")[2], body));
    }

    // A17: staff → Reviews: every review of my courses (old + new), with an overview
    if (v1 === "staff/reviews" && method === "GET") {
      const user = await requireAuth(req);
      return json(
        await reviews.staffReviews(user, {
          course: url.searchParams.get("course"),
          rating: url.searchParams.get("rating"),
          status: url.searchParams.get("status"),
          q: url.searchParams.get("q"),
          page: Number(url.searchParams.get("page") || 1),
        })
      );
    }
    if (v1.match(/^staff\/reviews\/[^/]+$/) && method === "PATCH") {
      const user = await requireAuth(req);
      const body = await readJson<{ approved?: boolean }>(req);
      return json(await reviews.setApproved(user, v1.split("/")[2], body?.approved !== false));
    }
    // reviews delete/update
    if (v1.match(/^reviews\/[^/]+$/) && method === "PATCH") {
      const user = await requireAuth(req);
      const body = await readJson<{ rating?: unknown; comment?: unknown }>(req);
      return json(await reviews.updateOne(user, v1.split("/")[1], body ?? {}));
    }
    if (v1.match(/^reviews\/[^/]+$/) && method === "DELETE") {
      const user = await requireAuth(req);
      if (!isUuid(v1.split("/")[1])) throw Err.notFound("review not found");
      await misc.deleteReview(user, v1.split("/")[1]);
      return noContent();
    }
    // A7: dashboard → Reviews (my open courses) / Announcements
    if (v1 === "my/reviews" && method === "GET") {
      const user = await requireAuth(req);
      return json(await reviews.myCourses(user));
    }
    if (v1 === "announcements" && method === "GET") {
      const user = await requireAuth(req);
      return json(await announcements.forDashboard(user));
    }
    if (v1.match(/^announcements\/[^/]+$/) && method === "PATCH") {
      const user = await requireAuth(req);
      const body = await readJson<{ title?: unknown; body?: unknown }>(req);
      return json(await announcements.update(user, v1.split("/")[1], body ?? {}));
    }
    if (v1.match(/^announcements\/[^/]+$/) && method === "DELETE") {
      const user = await requireAuth(req);
      await announcements.remove(user, v1.split("/")[1]);
      return noContent();
    }
    // A7: the student's notebook
    if (v1 === "notes" && method === "GET") {
      const user = await requireAuth(req);
      return json(
        await notes.listNotes(user, {
          course_id: url.searchParams.get("course_id"),
          lesson_id: url.searchParams.get("lesson_id"),
          q: url.searchParams.get("q"),
        })
      );
    }
    if (v1 === "notes" && method === "POST") {
      const user = await requireAuth(req);
      const body = await readJson<{ lesson_id?: unknown; body?: unknown; position_secs?: unknown }>(req);
      return json(await notes.createNote(user, body ?? {}), 201);
    }
    if (v1.match(/^notes\/[^/]+$/) && method === "PATCH") {
      const user = await requireAuth(req);
      const body = await readJson<{ body?: unknown }>(req);
      return json(await notes.updateNote(user, v1.split("/")[1], body ?? {}));
    }
    if (v1.match(/^notes\/[^/]+$/) && method === "DELETE") {
      const user = await requireAuth(req);
      await notes.deleteNote(user, v1.split("/")[1]);
      return noContent();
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

    // ── A18: notification management (admin) ──
    // ── A21: reports (filters + CSV) ──
    if (v1 === "admin/reports-options" && method === "GET") {
      const user = await requireAuth(req);
      return json(await reports.options(user));
    }
    if (v1.match(/^admin\/reports\/[a-z]+$/) && method === "GET") {
      const user = await requireAuth(req);
      const r = await reports.run(user, v1.split("/")[2], url.searchParams);
      if (url.searchParams.get("format") === "csv") {
        return new Response(reports.toCsv(r), {
          headers: {
            "Content-Type": "text/csv; charset=utf-8",
            "Content-Disposition": `attachment; filename="laambad-${r.name}-${r.filters.from}-to-${r.filters.to}.csv"`,
            "Cache-Control": "no-store",
          },
        });
      }
      return json(r);
    }
    // ── A21: security, sessions, notification center, backups, FAQ (admin) ──
    if (v1 === "admin/audit" && method === "GET") {
      const user = await requireAuth(req);
      return json(await systemAdmin.auditLogs(user, url.searchParams));
    }
    if (v1 === "admin/logins" && method === "GET") {
      const user = await requireAuth(req);
      return json(await systemAdmin.logins(user, url.searchParams));
    }
    if (v1 === "admin/sessions" && method === "GET") {
      const user = await requireAuth(req);
      return json(await systemAdmin.openSessions(user, url.searchParams));
    }
    if (v1.match(/^admin\/sessions\/[^/]+$/) && method === "DELETE") {
      const user = await requireAuth(req);
      return json(await systemAdmin.endSession(user, v1.split("/")[2]));
    }
    if (v1 === "admin/notification-center" && method === "GET") {
      const user = await requireAuth(req);
      return json(await systemAdmin.notificationCenter(user, url.searchParams));
    }
    if (v1 === "admin/backups/run" && method === "POST") {
      const user = await requireAuth(req);
      return json(await systemAdmin.requestBackup(user, (await readJson<Record<string, unknown>>(req)) ?? {}));
    }
    if (v1 === "admin/backups" && method === "GET") {
      const user = await requireAuth(req);
      return json(await systemAdmin.backups(user));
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
    if (v1 === "admin/notification-rules" && method === "GET") {
      const user = await requireAuth(req);
      requireRole(user, "admin");
      return json({ data: await notificationRules.listRules() });
    }
    if (v1.match(/^admin\/notification-rules\/[a-z_]+$/) && method === "PUT") {
      const user = await requireAuth(req);
      requireRole(user, "admin");
      const body = await readJson<{ in_app?: boolean; email?: boolean; whatsapp?: boolean; push?: boolean }>(req);
      const r = await notificationRules.saveRule(v1.split("/")[2], body ?? {}, user.user_id);
      if (!r) throw Err.notFound("unknown notification");
      return json(r);
    }
    if (v1 === "admin/notifications/broadcast" && method === "POST") {
      const user = await requireAuth(req);
      requireRole(user, "admin");
      const r = await notificationRules.broadcast(user.user_id, (await readJson<Record<string, unknown>>(req)) ?? {});
      if ("error" in r) throw Err.invalidInput(r.error);
      return json(r);
    }

    // ── A18: AWS / storage status (admin) ──
    if (v1 === "admin/storage" && method === "GET") {
      const user = await requireAuth(req);
      return json(await storageStatus.storageStatus(user));
    }

    // ── A17: streak report, leaderboard, course contents schedule (study plan) ──
    // student sidebar: which "my" tabs to show (diplomas / books / learning paths)
    if (v1 === "me/nav" && method === "GET") {
      const user = await requireAuth(req);
      return json(await studentNav.myNav(user));
    }
    if (v1 === "me/streak-report" && method === "GET") {
      const user = await requireAuth(req);
      return json(await leaderboard.myStreakReport(user));
    }
    if (v1 === "me/study-plan" && method === "GET") {
      const user = await requireAuth(req);
      return json(await studyPlan.myPlans(user));
    }
    if (v1.match(/^courses\/[^/]+\/study-plan$/) && method === "GET") {
      const user = await requireAuth(req);
      return json(await studyPlan.coursePlan(user, v1.split("/")[1]));
    }
    if (v1.match(/^courses\/[^/]+\/study-plan\/restart$/) && method === "POST") {
      const user = await requireAuth(req);
      return json(await studyPlan.restartPlan(user, v1.split("/")[1]));
    }
    if (v1 === "leaderboard" && method === "GET") {
      const user = await requireAuth(req);
      return json(await leaderboard.leaderboard(user, { period: url.searchParams.get("period"), course: url.searchParams.get("course") }));
    }
    if (v1 === "staff/streaks" && method === "GET") {
      const user = await requireAuth(req);
      const { page, pageSize } = pageParams(url);
      return json(
        await leaderboard.staffStreaks(user, {
          course: url.searchParams.get("course"),
          q: url.searchParams.get("q"),
          sort: url.searchParams.get("sort"),
          page,
          pageSize: url.searchParams.get("page_size") ? pageSize : 12,
        })
      );
    }

    // ── A2: streak, retake, WhatsApp consent, passkeys ──
    if (v1 === "me/streak" && method === "GET") {
      const user = await requireAuth(req);
      return json(await learning.streak(user.user_id));
    }
    if (v1.match(/^courses\/[^/]+\/retake$/) && method === "POST") {
      const user = await requireAuth(req);
      return json(await learning.retakeCourse(user, v1.split("/")[1], meta));
    }
    // A17: staff → Files: every file / link of my courses (admins: all)
    if (v1 === "staff/files" && method === "GET") {
      const user = await requireAuth(req);
      return json(await resources.staffFiles(user, { course: url.searchParams.get("course"), q: url.searchParams.get("q"), page: Number(url.searchParams.get("page") || 1) }));
    }
    // ── course resources (downloads) ──
    if (v1.match(/^courses\/[^/]+\/resources$/) && method === "GET") {
      const user = await requireAuth(req);
      return json(await resources.courseResources(user, v1.split("/")[1]));
    }
    if (v1.match(/^resources\/[^/]+\/link$/) && method === "GET") {
      const user = await requireAuth(req);
      await auth.requireVerifiedEmail(user);
      return json(await resources.resourceLink(user, decodeURIComponent(v1.split("/")[1])));
    }
    if (v1 === "me/email-prefs" && method === "GET") {
      const user = await requireAuth(req);
      const u = await prisma.user.findFirst({ where: { id: user.user_id }, select: { emailRemindersOffAt: true } });
      return json({ reminders: !u?.emailRemindersOffAt });
    }
    if (v1 === "me/email-prefs" && method === "PUT") {
      const user = await requireAuth(req);
      const body = await readJson<{ reminders?: boolean }>(req);
      await prisma.user.update({
        where: { id: user.user_id },
        data: { emailRemindersOffAt: body?.reminders === false ? new Date() : null, updatedAt: new Date() },
      });
      return json({ reminders: body?.reminders !== false });
    }
    if (v1 === "me/whatsapp" && method === "GET") {
      const user = await requireAuth(req);
      return json(await whatsapp.getMyWhatsapp(user.user_id));
    }
    if (v1 === "me/whatsapp" && method === "PUT") {
      const user = await requireAuth(req);
      const body = await readJson<{ consent?: boolean; whatsapp_phone?: string }>(req);
      return json(await whatsapp.setMyWhatsapp(user.user_id, body ?? {}));
    }
    if (v1 === "admin/whatsapp/contacts" && method === "GET") {
      const user = await requireAuth(req);
      requireRole(user, "admin");
      return json(
        await whatsapp.adminContacts(user, {
          segment: url.searchParams.get("segment"),
          days: Number(url.searchParams.get("days") || 7),
          q: url.searchParams.get("q"),
          site: req.headers.get("origin") ?? undefined,
        })
      );
    }
    if (v1 === "me/passkeys" && method === "GET") {
      const user = await requireAuth(req);
      return json(await passkeys.listMine(user));
    }
    if (v1 === "me/passkeys/options" && method === "POST") {
      const user = await requireAuth(req);
      return json(await passkeys.registrationOptions(user, req.headers.get("origin")));
    }
    if (v1 === "me/passkeys" && method === "POST") {
      const user = await requireAuth(req);
      const body = await readJson<{ challenge_id?: string; response?: never; name?: string }>(req);
      return json(await passkeys.registrationVerify(user, req.headers.get("origin"), body ?? {}), 201);
    }
    if (v1.match(/^me\/passkeys\/[^/]+$/) && method === "DELETE") {
      const user = await requireAuth(req);
      return json(await passkeys.removeMine(user, v1.split("/")[2]));
    }

    // ── Phase 2 (batch 6): the instructor's students and quiz attempts (admins: every course) ──
    if (v1 === "staff/students" && method === "GET") {
      const user = await requireAuth(req);
      const { page, pageSize } = pageParams(url);
      return json(
        await instructor.staffStudents(user, {
          course: url.searchParams.get("course"),
          q: url.searchParams.get("q"),
          page,
          pageSize: url.searchParams.get("page_size") ? pageSize : 12,
        })
      );
    }
    if (v1 === "staff/quiz-attempts" && method === "GET") {
      const user = await requireAuth(req);
      const { page, pageSize } = pageParams(url);
      return json(
        await instructor.staffQuizAttempts(user, {
          course: url.searchParams.get("course"),
          quiz: url.searchParams.get("quiz"),
          result: url.searchParams.get("result"),
          q: url.searchParams.get("q"),
          page,
          pageSize: url.searchParams.get("page_size") ? pageSize : 12,
        })
      );
    }

    // ── A15: "active now" — every open signed-in page checks in about once a minute ──
    if (v1 === "me/presence" && method === "POST") {
      const user = await requireAuth(req);
      const body = await readJson<{ place?: string }>(req).catch(() => ({}) as { place?: string });
      return json(await presence.heartbeat(user, body?.place));
    }

    // ── A2: group discussion (one class room per course) ──
    if (v1 === "discussions" && method === "GET") {
      const user = await requireAuth(req);
      return json(await discussions.myRooms(user));
    }
    if (v1.match(/^courses\/[^/]+\/discussion$/) && method === "GET") {
      const user = await requireAuth(req);
      const room = decodeURIComponent(v1.split("/")[1]);
      const q = url.searchParams.get("q");
      if (q !== null) return json(await discussions.searchMessages(user, room, q));
      return json(
        await discussions.listMessages(user, room, { before: url.searchParams.get("before"), around: url.searchParams.get("around") })
      );
    }
    if (v1.match(/^courses\/[^/]+\/discussion\/images$/) && method === "POST") {
      const user = await requireAuth(req);
      const form = await req.formData();
      const file = form.get("file");
      if (!(file instanceof File)) throw Err.invalidInput("file required");
      return json(await discussions.uploadImage(user, decodeURIComponent(v1.split("/")[1]), file), 201);
    }
    // A19: a voice message for the class chat (members only)
    if (v1.match(/^courses\/[^/]+\/discussion\/audio$/) && method === "POST") {
      const user = await requireAuth(req);
      const form = await req.formData();
      const file = form.get("file");
      if (!(file instanceof File)) throw Err.invalidInput("file required");
      return json(await discussions.uploadAudio(user, decodeURIComponent(v1.split("/")[1]), file), 201);
    }
    if (v1.match(/^courses\/[^/]+\/discussion$/) && method === "POST") {
      const user = await requireAuth(req);
      const body = await readJson<{ body?: string; parent_id?: string | null; image_url?: string | null; audio_url?: string | null; audio_seconds?: number | null }>(req);
      return json(await discussions.postMessage(user, decodeURIComponent(v1.split("/")[1]), body ?? {}), 201);
    }
    if (v1.match(/^discussion-messages\/[^/]+$/) && method === "DELETE") {
      const user = await requireAuth(req);
      return json(await discussions.deleteMessage(user, v1.split("/")[1]));
    }
    if (v1.match(/^discussion-messages\/[^/]+\/pin$/) && method === "PATCH") {
      const user = await requireAuth(req);
      const body = await readJson<{ pinned?: boolean }>(req);
      return json(await discussions.pinMessage(user, v1.split("/")[1], !!body?.pinned));
    }

    // ── A2: learning paths (admin) ──
    if (v1 === "learning-paths" && method === "POST") {
      const user = await requireAuth(req);
      requireRole(user, "admin");
      return json(await learningPaths.createPath(user, await readJson(req)), 201);
    }
    if (v1.match(/^learning-paths\/[^/]+$/) && method === "PATCH") {
      const user = await requireAuth(req);
      requireRole(user, "admin");
      return json(await learningPaths.updatePath(user, v1.split("/")[1], await readJson(req)));
    }
    if (v1.match(/^learning-paths\/[^/]+$/) && method === "DELETE") {
      const user = await requireAuth(req);
      requireRole(user, "admin");
      return json(await learningPaths.deletePath(v1.split("/")[1]));
    }

    // ── Phase 2: the signed-in answer of the public books / diplomas / learning paths (never cached) ──
    if ((v1 === "books" || v1 === "bundles" || v1 === "learning-paths") && method === "GET") {
      const user = await requireAuth(req);
      if (v1 === "books") return personalJson(await books.listBooks(user));
      if (v1 === "bundles") return personalJson(await bundles.listBundles(user));
      return personalJson(await learningPaths.listPaths(user));
    }
    if (v1.match(/^(books|bundles|learning-paths)\/[^/]+$/) && method === "GET") {
      const user = await requireAuth(req);
      const [kind, raw] = v1.split("/");
      const slug = decodeURIComponent(raw);
      if (kind === "books") return personalJson(await books.getBook(user, slug));
      if (kind === "bundles") return personalJson(await bundles.getBundle(user, slug));
      return personalJson(await learningPaths.getPath(user, slug));
    }
    // ── A25: wishlist ──
    if (v1 === "my/wishlist" && method === "GET") {
      const user = await requireAuth(req);
      return personalJson(await wishlist.list(user));
    }
    if (v1 === "my/wishlist/ids" && method === "GET") {
      const user = await requireAuth(req);
      return personalJson(await wishlist.ids(user));
    }
    if (v1 === "my/wishlist" && method === "POST") {
      const user = await requireAuth(req);
      const body = await readJson<{ course_id?: string }>(req);
      return json(await wishlist.add(user, body?.course_id));
    }
    if (v1.match(/^my\/wishlist\/[^/]+$/) && method === "DELETE") {
      const user = await requireAuth(req);
      return json(await wishlist.remove(user, v1.split("/")[2]));
    }
    // ── A25: lesson comments ──
    if (v1.match(/^lessons\/[^/]+\/comments$/) && method === "GET") {
      const user = await requireAuth(req);
      return personalJson(await lessonComments.list(user, v1.split("/")[1]));
    }
    if (v1.match(/^lessons\/[^/]+\/comments$/) && method === "POST") {
      const user = await requireAuth(req);
      const body = await readJson<{ body?: string; parent_id?: string }>(req);
      return json(await lessonComments.create(user, v1.split("/")[1], body ?? {}), 201);
    }
    if (v1.match(/^lesson-comments\/[^/]+$/) && method === "DELETE") {
      const user = await requireAuth(req);
      return json(await lessonComments.remove(user, v1.split("/")[1]));
    }
    // ── A25: Q&A management (instructors) ──
    if (v1 === "staff/questions" && method === "GET") {
      const user = await requireAuth(req);
      const { page } = pageParams(url);
      return json(await qa.staffQuestions(user, { status: url.searchParams.get("status"), course: url.searchParams.get("course"), q: url.searchParams.get("q"), page }));
    }
    if (v1 === "staff/questions/count" && method === "GET") {
      const user = await requireAuth(req);
      return json(await qa.openCount(user));
    }
    // ── A25: question bank ──
    if (v1 === "staff/question-bank" && method === "GET") {
      const user = await requireAuth(req);
      const { page } = pageParams(url);
      return json(await quizzes.questionBank(user, { q: url.searchParams.get("q"), type: url.searchParams.get("type"), course: url.searchParams.get("course"), page }));
    }
    // ── A25: invoice, password, instructor profile ──
    if (v1.match(/^my\/orders\/(course|book)\/[^/]+\/invoice$/) && method === "GET") {
      const user = await requireAuth(req);
      const [, , kind, id] = v1.split("/");
      return personalJson(await orders.myInvoice(user.user_id, kind, id));
    }
    if (v1 === "me/password" && method === "POST") {
      const user = await requireAuth(req);
      ipLimit(`pw-change:${user.user_id}`, 10, 600_000);
      const body = await readJson<{ current_password?: string; new_password?: string }>(req);
      return json(await auth.changePassword(user.user_id, body ?? {}));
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
    // ── A25: affiliates ──
    if (v1 === "me/affiliate" && method === "GET") {
      const user = await requireAuth(req);
      const { page } = pageParams(url);
      return personalJson(await affiliates.mine(user, page));
    }
    if (v1 === "me/affiliate" && method === "POST") {
      const user = await requireAuth(req);
      return json(await affiliates.join(user));
    }
    if (v1 === "admin/affiliates" && method === "GET") {
      const user = await requireAuth(req);
      const { page } = pageParams(url);
      return json(await affiliates.adminList(user, { q: url.searchParams.get("q"), page }));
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
    // ── A25: browser push ──
    if (v1 === "me/push" && method === "GET") {
      const user = await requireAuth(req);
      return personalJson(await channels.myPushStatus(user.user_id));
    }
    if (v1 === "me/push" && method === "POST") {
      const user = await requireAuth(req);
      const r = await channels.savePushSubscription(user.user_id, (await readJson<{ endpoint?: unknown; keys?: { p256dh?: unknown; auth?: unknown } }>(req)) ?? {});
      if (!r.ok) throw Err.invalidInput("this browser's push subscription is not valid");
      return json(r);
    }
    if (v1 === "me/push/remove" && method === "POST") {
      const user = await requireAuth(req);
      const body = await readJson<{ endpoint?: string }>(req);
      return json(await channels.removePushSubscription(user.user_id, body?.endpoint ?? ""));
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
    if (v1 === "admin/channels" && method === "GET") {
      const user = await requireAuth(req);
      requireRole(user, "admin");
      return json({ whatsapp: channels.whatsappConfigured(), push: channels.pushConfigured() });
    }
    // ── A11: my orders (courses + books), 12 per page ──
    if (v1 === "my/orders" && method === "GET") {
      const user = await requireAuth(req);
      const { page } = pageParams(url);
      return json(
        await orders.myOrders(user.user_id, { status: orders.parseStatus(url.searchParams.get("status")), kind: orders.parseKind(url.searchParams.get("type")) }, page, 12)
      );
    }
    // ── A12: reading progress + bookmarks, reviews ──
    if (v1.match(/^books\/[^/]+\/progress$/) && method === "GET") {
      const user = await requireAuth(req);
      return json(await bookReading.getProgress(user, v1.split("/")[1]));
    }
    if (v1.match(/^books\/[^/]+\/progress$/) && method === "PUT") {
      const user = await requireAuth(req);
      return json(await bookReading.saveProgress(user, v1.split("/")[1], (await readJson(req)) ?? {}));
    }
    if (v1.match(/^books\/[^/]+\/reviews\/mine$/) && method === "GET") {
      const user = await requireAuth(req);
      return json(await bookReading.myReview(user, v1.split("/")[1]));
    }
    if (v1.match(/^books\/[^/]+\/reviews$/) && method === "POST") {
      const user = await requireAuth(req);
      return json(await bookReading.saveReview(user, v1.split("/")[1], (await readJson(req)) ?? {}), 201);
    }
    if (v1.match(/^book-reviews\/[^/]+$/) && method === "DELETE") {
      const user = await requireAuth(req);
      return json(await bookReading.deleteReview(user, v1.split("/")[1]));
    }
    if (v1.match(/^books\/[^/]+\/coupon-preview$/) && method === "POST") {
      const user = await requireAuth(req);
      const body = await readJson<{ code?: string }>(req);
      return json(await books.previewCoupon(v1.split("/")[1], String(body?.code ?? ""), user.user_id));
    }
    // ── A2: books ──
    if (v1 === "my-books" && method === "GET") {
      const user = await requireAuth(req);
      return json(await books.myBooks(user));
    }
    if (v1.match(/^books\/[^/]+\/file$/) && method === "GET") {
      const user = await requireAuth(req);
      await auth.requireVerifiedEmail(user);
      // A12: read in the app only (inline), in parts for pdf.js (HTTP Range)
      return await books.streamFile(user, v1.split("/")[1], req.headers.get("range"));
    }
    if (v1.match(/^books\/[^/]+\/pay\/waafi$/) && method === "POST") {
      const user = await requireAuth(req);
      await auth.requireVerifiedEmail(user);
      const body = await readJson<{ phone?: string }>(req);
      return json(await books.payWithWaafi(user, v1.split("/")[1], body ?? {}));
    }
    if (v1.match(/^books\/[^/]+\/pay\/manual$/) && method === "POST") {
      const user = await requireAuth(req);
      await auth.requireVerifiedEmail(user);
      const body = await readJson<{ sender_phone?: string; reference?: string }>(req);
      return json(await books.requestManual(user, v1.split("/")[1], body ?? {}), 201);
    }
    // A14: instructors add and edit their own books (the service checks who owns the book); admins review them
    if (v1 === "admin/books" && method === "GET") {
      const user = await requireAuth(req);
      requireRole(user, "admin", "instructor");
      return json(await books.staffBooks(user));
    }
    if (v1 === "admin/books/pending-count" && method === "GET") {
      const user = await requireAuth(req);
      requireRole(user, "admin");
      return json(await books.pendingBookCount());
    }
    if (v1 === "admin/books" && method === "POST") {
      const user = await requireAuth(req);
      requireRole(user, "admin", "instructor");
      return json(await books.createBook(user, await readJson(req)), 201);
    }
    if (v1.match(/^admin\/books\/[^/]+$/) && method === "PATCH") {
      const user = await requireAuth(req);
      requireRole(user, "admin", "instructor");
      return json(await books.updateBook(user, v1.split("/")[2], await readJson(req)));
    }
    if (v1.match(/^admin\/books\/[^/]+$/) && method === "DELETE") {
      const user = await requireAuth(req);
      requireRole(user, "admin", "instructor");
      return json(await books.deleteBook(user, v1.split("/")[2]));
    }
    if (v1.match(/^admin\/books\/[^/]+\/submit$/) && method === "POST") {
      const user = await requireAuth(req);
      requireRole(user, "admin", "instructor");
      return json(await books.submitBook(user, v1.split("/")[2]));
    }
    if (v1.match(/^admin\/books\/[^/]+\/review$/) && method === "POST") {
      const user = await requireAuth(req);
      requireRole(user, "admin");
      const body = await readJson<{ approve?: boolean; note?: string }>(req);
      return json(await books.reviewBook(user, v1.split("/")[2], body ?? {}));
    }
    if (v1.match(/^admin\/books\/[^/]+\/upload-ticket$/) && method === "POST") {
      const user = await requireAuth(req);
      requireRole(user, "admin", "instructor");
      return json(await books.uploadTicket(user, v1.split("/")[2]));
    }
    if (v1.match(/^admin\/books\/[^/]+\/file$/) && method === "POST") {
      const user = await requireAuth(req);
      requireRole(user, "admin", "instructor");
      const id = v1.split("/")[2];
      if ((req.headers.get("content-type") || "").includes("multipart/form-data")) {
        const form = await req.formData();
        const file = form.get("file");
        if (!(file instanceof File)) throw Err.invalidInput("file required");
        return json(await books.uploadServerFile(user, id, file));
      }
      return json(await books.attachBlobFile(user, id, await readJson(req)));
    }
    if (v1 === "admin/book-orders" && method === "GET") {
      const user = await requireAuth(req);
      requireRole(user, "admin");
      return json(await books.adminOrders(url.searchParams.get("status")));
    }
    if (v1.match(/^admin\/book-orders\/[^/]+\/approve$/) && method === "POST") {
      const user = await requireAuth(req);
      requireRole(user, "admin");
      const body = await readJson<{ reference?: string }>(req).catch(() => ({}) as { reference?: string });
      return json(await books.adminApproveOrder(v1.split("/")[2], body?.reference));
    }
    if (v1.match(/^admin\/book-orders\/[^/]+\/reject$/) && method === "POST") {
      const user = await requireAuth(req);
      requireRole(user, "admin");
      const body = await readJson<{ reason?: string }>(req).catch(() => ({}) as { reason?: string });
      return json(await books.adminRejectOrder(v1.split("/")[2], body?.reason));
    }

    // files
    if (v1 === "files" && method === "POST") {
      const user = await requireAuth(req);
      const form = await req.formData();
      const file = form.get("file");
      if (!(file instanceof File)) throw Err.invalidInput("file required");
      return json(await misc.uploadFile(user, file), 201);
    }
    if (v1.match(/^files\/[^/]+$/) && method === "GET") {
      await requireAuth(req);
      return json(await misc.getFile(v1.split("/")[1]));
    }

    throw Err.notFound(`route not found: /api/${path}`);
  } catch (err) {
    return handleError(err, requestId);
  }
}
