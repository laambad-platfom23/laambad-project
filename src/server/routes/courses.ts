/**
 * Courses, categories, the course builder (sections, lessons, resources) and certificate templates.
 * Called in order by server/router.ts: returns the answer of the first route that matches, or undefined.
 */
import { json, publicJson, pricedJson, noContent, paginated } from "@/lib/api/response";
import { requireAuth, requirePerm, requireAdminOr, requireTeacherOr } from "@/lib/auth/request";
import * as auth from "@/server/services/auth";
import * as courses from "@/server/services/courses";
import * as enrollments from "@/server/services/enrollments";
import * as courseCategories from "@/server/services/course-categories";
import * as resources from "@/server/services/resources";
import * as courseItems from "@/server/services/course-items";
import * as courseReview from "@/server/services/course-review";
import * as sequencing from "@/server/services/sequencing";
import * as certTemplates from "@/server/services/certificate-templates";
import { isUuid } from "@/lib/uuid";
import { type RouteContext, readJson, pageParams } from "./context";
import { rateLimit } from "@/server/rate-limit";

export async function handle(ctx: RouteContext): Promise<Response | undefined> {
  const { req, method, path, v1, url, meta } = ctx;
  // ── Public courses ──
  if (path === "courses" && method === "GET") {
    const { page, pageSize } = pageParams(url);
    const result = await courses.publicList(page, pageSize, url.searchParams.get("sort"));
    return pricedJson({ data: result.data, total: result.total, page: result.page });
  }
  // A44: home page "Discounts" — courses with a sale price or a campaign right now
  if (path === "courses/on-sale" && method === "GET") {
    return pricedJson(await courses.publicOnSale(Number(url.searchParams.get("limit") || 8)));
  }
  if (path === "course-categories" && method === "GET") {
    return publicJson(await courses.publicCategories(), 600);
  }
  if (path.startsWith("courses/by-slug/") && method === "GET") {
    const slug = decodeURIComponent(path.slice("courses/by-slug/".length));
    return pricedJson(await courses.publicBySlug(slug));
  }
  // A38: a "Free preview" lesson plays for anyone on the course page (Udemy-style samples)
  if (path.match(/^lessons\/[^/]+\/preview$/) && method === "GET") {
    await rateLimit(`preview:${meta.ip}`, 120, 3_600_000);
    let host: string | undefined;
    try {
      const ref = req.headers.get("referer") || req.headers.get("origin");
      host = ref ? new URL(ref).hostname : undefined;
    } catch {
      host = undefined;
    }
    return json(await enrollments.publicLessonPreview(path.split("/")[1], host));
  }

  // course categories
  if (v1 === "course-categories" && method === "GET") {
    await requireAuth(req);
    return json(await courseCategories.listCourseCategories());
  }
  if (v1 === "course-categories" && method === "POST") {
    const user = await requireAuth(req);
    requireTeacherOr(user, "catalog");
    const body = await readJson<{ name: string; slug?: string; sort_order?: number }>(req);
    return json(await courseCategories.createCourseCategory(body), 201);
  }
  if (v1.match(/^course-categories\/[^/]+$/) && method === "PATCH") {
    const user = await requireAuth(req);
    requireAdminOr(user, "catalog");
    const body = await readJson<{ name?: string; slug?: string; sort_order?: number }>(req);
    return json(await courseCategories.updateCourseCategory(v1.split("/")[1], body));
  }
  if (v1.match(/^course-categories\/[^/]+$/) && method === "DELETE") {
    const user = await requireAuth(req);
    requireAdminOr(user, "catalog");
    await courseCategories.deleteCourseCategory(v1.split("/")[1]);
    return noContent();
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

  // ── A5: certificate builder ──
  if (v1 === "certificate-templates" && method === "GET") {
    const user = await requireAuth(req);
    return json(await certTemplates.list(user));
  }
  // A56: the editable Laambad default design
  if (v1 === "certificate-templates/default" && method === "GET") {
    const user = await requireAuth(req);
    return json(await certTemplates.getDefault(user));
  }
  if (v1 === "certificate-templates/default" && method === "PUT") {
    const user = await requireAuth(req);
    return json(await certTemplates.saveDefault(user, await readJson(req)));
  }
  if (v1 === "certificate-templates/default" && method === "DELETE") {
    const user = await requireAuth(req);
    return json(await certTemplates.resetDefault(user));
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
  if (v1.match(/^courses\/[^/]+\/sections$/) && method === "POST") {
    const user = await requireAuth(req);
    const body = await readJson<{ title: string; sort_order?: number; schedule_days?: number | null }>(req);
    return json(await courses.addSection(user, v1.split("/")[1], body), 201);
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
  // A52: a section's lesson order + sub-sections in one save
  if (v1.match(/^sections\/[^/]+\/lesson-layout$/) && method === "PUT") {
    const user = await requireAuth(req);
    return json(await courses.layoutSectionLessons(user, v1.split("/")[1], await readJson<{ lessons?: unknown }>(req)));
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
  // A36: a VdoCipher video's length for the lesson editor (?source = embed code or video ID)
  if (v1 === "staff/video-length" && method === "GET") {
    const user = await requireAuth(req);
    return json(await courses.videoLength(user, url.searchParams.get("source") ?? ""));
  }
  // A36: fill missing lesson durations from VdoCipher (admin, Storage page)
  if (v1 === "admin/lessons/fill-video-durations" && method === "POST") {
    const user = await requireAuth(req);
    return json(await courses.fillVideoDurations(user));
  }
  // A45: re-read the minutes of every VdoCipher lesson in all courses (called again with the cursor until done)
  if (v1 === "admin/lessons/refresh-video-durations" && method === "POST") {
    const user = await requireAuth(req);
    const body = await readJson<{ cursor?: string | null; course_id?: string | null }>(req);
    return json(await courses.refreshAllVideoDurations(user, body?.cursor ?? null, body?.course_id ?? null));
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
  return undefined;
}
