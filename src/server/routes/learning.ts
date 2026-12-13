/**
 * Enrollments, progress, certificates, notes, streaks, study plans, leaderboard and wishlist.
 * Called in order by server/router.ts: returns the answer of the first route that matches, or undefined.
 */
import { Err } from "@/lib/api/errors";
import { json, publicJson, noContent, paginated, wrapped, personalJson } from "@/lib/api/response";
import { requireAuth, requireRole } from "@/lib/auth/request";
import * as auth from "@/server/services/auth";
import * as enrollments from "@/server/services/enrollments";
import * as certificates from "@/server/services/certificates";
import * as payments from "@/server/services/payments";
import * as notes from "@/server/services/notes";
import * as sequencing from "@/server/services/sequencing";
import * as prerequisites from "@/server/services/prerequisites";
import { isUuid } from "@/lib/uuid";
import * as learning from "@/server/services/learning";
import * as certificateRules from "@/server/services/certificate-rules";
import * as studyPlan from "@/server/services/study-plan";
import * as leaderboard from "@/server/services/leaderboard";
import * as badges from "@/server/services/badges";
import * as wishlist from "@/server/services/wishlist";
import * as manualEnroll from "@/server/services/manual-enroll";
import { type RouteContext, readJson, pageParams } from "./context";

export async function handle(ctx: RouteContext): Promise<Response | undefined> {
  const { req, method, path, v1, url, meta } = ctx;
  if (path.startsWith("certificates/verify/") && method === "GET") {
    const id = decodeURIComponent(path.slice("certificates/verify/".length));
    // D4: 5 minutes, so a status change shows soon after it is made
    return publicJson(await certificates.verifyCertificate(id), 300);
  }

  // my-courses
  if (v1 === "my-courses" && method === "GET") {
    const user = await requireAuth(req);
    return wrapped(await enrollments.myCourses(user.user_id));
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
    return json(await payments.approveOfflineEnrollment(v1.split("/")[2]));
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
  if (v1.match(/^courses\/[^/]+\/progress$/) && method === "GET") {
    const user = await requireAuth(req);
    return json(await enrollments.getProgress(user, v1.split("/")[1]));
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
    return json(await certificates.issueCertificate(user, v1.split("/")[1]), 201);
  }

  // enrollments create
  if (v1 === "enrollments" && method === "POST") {
    const user = await requireAuth(req);
    const body = await readJson<{ course_id: string; coupon_code?: string }>(req);
    await auth.requireVerifiedEmail(user);
    return json(await enrollments.enroll(user, body.course_id, body.coupon_code), 201);
  }
  if (v1.match(/^lessons\/[^/]+\/progress$/) && method === "PATCH") {
    const user = await requireAuth(req);
    const body = await readJson<{ completed?: boolean; completed_percent?: number; watched_percent?: number }>(req);
    if (isUuid(v1.split("/")[1])) await sequencing.assertLessonOpen(user, v1.split("/")[1]); // A5: in order
    return json(await enrollments.updateLessonProgress(user, v1.split("/")[1], body));
  }

  // certificates
  if (v1 === "certificates" && method === "GET") {
    const user = await requireAuth(req);
    return wrapped(await certificates.listCertificates(user.user_id));
  }
  if (v1.match(/^certificates\/[^/]+$/) && method === "GET") {
    const user = await requireAuth(req);
    return json(await certificates.getCertificate(user.user_id, v1.split("/")[1]));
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
  // ── A38: streak badges (named levels with gifts) ──
  if (v1 === "me/badges" && method === "GET") {
    const user = await requireAuth(req);
    return personalJson(await badges.mine(user));
  }
  if (v1 === "admin/badges" && method === "GET") {
    const user = await requireAuth(req);
    return json(await badges.adminList(user));
  }
  if (v1 === "admin/badges" && method === "POST") {
    const user = await requireAuth(req);
    return json(await badges.create(user, (await readJson<Record<string, unknown>>(req)) ?? {}), 201);
  }
  if (v1.match(/^admin\/badges\/[^/]+$/) && method === "PUT") {
    const user = await requireAuth(req);
    return json(await badges.update(user, v1.split("/")[2], (await readJson<Record<string, unknown>>(req)) ?? {}));
  }
  if (v1.match(/^admin\/badges\/[^/]+$/) && method === "DELETE") {
    const user = await requireAuth(req);
    return json(await badges.remove(user, v1.split("/")[2]));
  }
  if (v1 === "me/streak-report" && method === "GET") {
    const user = await requireAuth(req);
    return json(await leaderboard.myStreakReport(user));
  }
  // A44: the schedule page — planned lessons by day over all my courses (today / week / month / year / range)
  if (v1 === "me/schedule" && method === "GET") {
    const user = await requireAuth(req);
    const sp = url.searchParams;
    return json(await studyPlan.mySchedule(user, { from: sp.get("from"), to: sp.get("to"), course: sp.get("course"), status: sp.get("status"), q: sp.get("q") }));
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
  return undefined;
}
