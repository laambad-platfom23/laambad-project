/**
 * Class discussion, reviews, lesson Q&A and comments, announcements.
 * Called in order by server/router.ts: returns the answer of the first route that matches, or undefined.
 */
import { Err } from "@/lib/api/errors";
import { json, publicJson, noContent, wrapped, personalJson } from "@/lib/api/response";
import { requireAuth, requireAdminOr } from "@/lib/auth/request";
import * as lessonQuestions from "@/server/services/lesson-questions";
import * as quizzes from "@/server/services/quizzes";
import * as announcements from "@/server/services/announcements";
import * as reviews from "@/server/services/reviews";
import * as courseReview from "@/server/services/course-review";
import { isUuid } from "@/lib/uuid";
import * as discussions from "@/server/services/discussions";
import * as lessonComments from "@/server/services/lesson-comments";
import * as qa from "@/server/services/qa";
import { type RouteContext, readJson, pageParams } from "./context";

export async function handle(ctx: RouteContext): Promise<Response | undefined> {
  const { req, method, path, v1, url } = ctx;
  // A9: the course page's Reviews tab (anyone; published courses, approved reviews; CDN-cached 5 min)
  if (path.match(/^courses\/[^/]+\/reviews$/) && method === "GET") {
    return publicJson(await reviews.publicReviews(path.split("/")[1], Number(url.searchParams.get("page") || 1)), 300);
  }
  // D1: lesson Q&A is for course members only (the un-versioned path is the old public one)
  const qaList = path.match(/^(?:v1\/)?lessons\/([^/]+)\/questions$/);
  if (qaList && method === "GET") {
    const user = await requireAuth(req);
    const { page, pageSize } = pageParams(url);
    return personalJson(await lessonQuestions.listLessonQuestions(user, qaList[1], { page, pageSize }));
  }
  if (v1 === "admin/course-reviews" && method === "GET") {
    const user = await requireAuth(req);
    return json(await courseReview.queue(user));
  }
  if (v1 === "admin/course-reviews/count" && method === "GET") {
    const user = await requireAuth(req);
    requireAdminOr(user, "courses.status");
    return json(await courseReview.pendingCount());
  }
  if (v1.match(/^courses\/[^/]+\/reviews$/) && method === "GET") {
    await requireAuth(req);
    return json(await reviews.listReviews(v1.split("/")[1]));
  }
  // A7: only a student with access reviews a course, once (posting again updates the review)
  if (v1.match(/^courses\/[^/]+\/reviews$/) && method === "POST") {
    const user = await requireAuth(req);
    const body = await readJson<{ rating?: unknown; comment?: unknown }>(req);
    return json(await reviews.saveMine(user, v1.split("/")[1], body ?? {}), 201);
  }
  if (v1.match(/^courses\/[^/]+\/reviews\/stats$/) && method === "GET") {
    await requireAuth(req);
    return json(await reviews.reviewStats(v1.split("/")[1]));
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
  if (v1.match(/^lessons\/[^/]+\/questions$/) && method === "POST") {
    const user = await requireAuth(req);
    const body = await readJson<{ body?: unknown }>(req);
    return json({ data: await lessonQuestions.createLessonQuestion(user, v1.split("/")[1], body?.body) }, 201);
  }
  if (v1.match(/^lesson-questions\/[^/]+$/) && method === "PATCH") {
    const user = await requireAuth(req);
    // the Q&A panel sends { answer }; older callers sent { answer_body }
    const body = await readJson<{ answer?: string; answer_body?: string }>(req);
    return wrapped(await lessonQuestions.answerLessonQuestion(user, v1.split("/")[1], body.answer ?? body.answer_body ?? ""));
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
    await reviews.deleteReview(user, v1.split("/")[1]);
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
  return undefined;
}
