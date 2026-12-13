/**
 * A80 — Mentorship classes: the program page (link only) + registration, and the admin pages.
 * A83 — the class workspace (team / mentor) and the learner's workspace (My Learning → Mentorship).
 * Called in order by server/router.ts: returns the answer of the first route that matches, or undefined.
 */
import { json, personalJson } from "@/lib/api/response";
import { requireAuth, optionalAuth } from "@/lib/auth/request";
import * as mentorship from "@/server/services/mentorship";
import * as klass from "@/server/services/mentorship-class";
import { type RouteContext, readJson } from "./context";
import { rateLimit } from "@/server/rate-limit";

export async function handle(ctx: RouteContext): Promise<Response | undefined> {
  const { req, method, v1, url, meta } = ctx;
  if (!v1.startsWith("mentorship/") && !v1.startsWith("admin/mentorship") && v1 !== "me/mentorship" && !v1.startsWith("me/mentorship/")) return undefined;

  // ── the program page (no cache: it shows the visitor's own registration) ──
  let m = v1.match(/^mentorship\/([^/]+)$/);
  if (m && method === "GET") {
    const user = await optionalAuth(req);
    return personalJson(await mentorship.publicGet(user, m[1]));
  }
  m = v1.match(/^mentorship\/([^/]+)\/register$/);
  if (m && method === "POST") {
    const user = await requireAuth(req);
    await rateLimit(`mentorship:${meta.ip}`, 20, 10 * 60_000);
    return json(await mentorship.register(user, m[1], await readJson(req)));
  }

  // ── A83: the learner's workspace ──
  if (v1 === "me/mentorship" && method === "GET") return personalJson(await klass.myClasses(await requireAuth(req)));
  m = v1.match(/^me\/mentorship\/([^/]+)$/);
  if (m && method === "GET") return personalJson(await klass.myClass(await requireAuth(req), m[1]));

  // ── admin / mentor ──
  if (v1 === "admin/mentorship" && method === "GET") return json(await mentorship.adminList(await requireAuth(req)));
  if (v1 === "admin/mentorship" && method === "POST") {
    const user = await requireAuth(req);
    return json(await mentorship.create(user, await readJson(req)), 201);
  }
  if (v1 === "admin/mentorship/course-options" && method === "GET") {
    return json(await klass.courseOptions(await requireAuth(req), url.searchParams.get("q") ?? ""));
  }
  if (v1 === "admin/mentorship/people" && method === "GET") {
    return json(await klass.findPeople(await requireAuth(req), url.searchParams.get("q") ?? ""));
  }
  m = v1.match(/^admin\/mentorship\/registrations\/([^/]+)$/);
  if (m && method === "POST") {
    const user = await requireAuth(req);
    const body = await readJson<{ action?: string }>(req);
    return json(await mentorship.decide(user, m[1], String(body.action ?? "")));
  }
  if (m && method === "PATCH") return json(await klass.extend(await requireAuth(req), m[1], await readJson(req)));
  m = v1.match(/^admin\/mentorship\/registrations\/([^/]+)\/unlock$/);
  if (m && method === "POST") return json(await klass.unlock(await requireAuth(req), m[1], await readJson(req)));
  m = v1.match(/^admin\/mentorship\/registrations\/([^/]+)\/payment$/);
  if (m && method === "POST") return json(await klass.recordPayment(await requireAuth(req), m[1], await readJson(req), meta), 201);

  m = v1.match(/^admin\/mentorship\/([^/]+)\/registrations$/);
  if (m && method === "GET") return json(await mentorship.registrations(await requireAuth(req), m[1]));
  m = v1.match(/^admin\/mentorship\/([^/]+)\/(courses|students|attendance|payments|reports|reminders)$/);
  if (m) {
    const user = await requireAuth(req);
    const [, id, part] = m;
    if (part === "courses" && method === "PUT") return json(await klass.setCourses(user, id, await readJson(req)));
    if (part === "students" && method === "GET") return json(await klass.students(user, id));
    if (part === "students" && method === "POST") return json(await klass.addStudent(user, id, await readJson(req)), 201);
    if (part === "attendance" && method === "GET") return json(await klass.attendance(user, id));
    if (part === "payments" && method === "GET") return json(await klass.payments(user, id));
    if (part === "reports" && method === "GET") return json(await klass.reports(user, id));
    if (part === "reminders" && method === "PUT") return json(await klass.saveReminders(user, id, await readJson(req)));
    return undefined;
  }
  m = v1.match(/^admin\/mentorship\/([^/]+)$/);
  if (m && method === "GET") return json(await klass.getClass(await requireAuth(req), m[1]));
  if (m && method === "PUT") {
    const user = await requireAuth(req);
    return json(await mentorship.update(user, m[1], await readJson(req)));
  }
  if (m && method === "DELETE") return json(await mentorship.remove(await requireAuth(req), m[1]));
  return undefined;
}
