/**
 * A7 — course reviews (star rating + comment).
 *  - Only a student with access to the course can review it, and only once: writing again updates the
 *    same review. (Before, anyone signed in could post any number of reviews on any course.)
 *  - Lists show approved reviews only, as on the old site (18 migrated reviews were never approved);
 *    the author always sees their own review.
 */
import { prisma, newId, now } from "@/lib/db";
import { Err } from "@/lib/api/errors";
import type { AuthUser } from "@/lib/auth/request";
import { assertUuid } from "@/lib/uuid";
import { hasCourseAccess, isCancelledStatus } from "@/server/enrollment-status";
import { userPhotoUrl } from "@/server/legacy-uploads";
import { courseCoverUrl } from "./courses";
import { decodeHtmlEntities } from "@/lib/html-entities";
import { plain } from "@/lib/plain-text";
import { courseContext } from "./curriculum";
import { ser } from "@/server/serialize";

type ReviewRow = { id: string; rating: bigint; comment: string | null; isApproved: boolean; createdAt: Date | null; updatedAt: Date | null };

function mineView(r: ReviewRow) {
  return {
    id: r.id,
    rating: Number(r.rating),
    comment: plain(r.comment) || null,
    approved: r.isApproved,
    created_at: r.createdAt?.toISOString() ?? null,
    updated_at: r.updatedAt?.toISOString() ?? null,
  };
}

async function stats(courseId: string) {
  const groups = await prisma.courseReview.groupBy({
    by: ["rating"],
    where: { courseId, deletedAt: null, isApproved: true },
    _count: { _all: true },
  });
  const count = groups.reduce((n, g) => n + g._count._all, 0);
  const sum = groups.reduce((n, g) => n + Number(g.rating) * g._count._all, 0);
  return {
    average: count ? Math.round((sum / count) * 10) / 10 : 0,
    count,
    distribution: [5, 4, 3, 2, 1].map((stars) => ({ stars, count: groups.find((g) => Number(g.rating) === stars)?._count._all ?? 0 })),
  };
}

/**
 * Public course page → Reviews: anyone may read the approved reviews of a published course,
 * 10 per page, newest first. Only the reviewer's name and photo are shown (as on the old site).
 */
export async function publicReviews(courseId: string, page = 1) {
  assertUuid(courseId, "course not found");
  const c = await prisma.course.findFirst({ where: { id: courseId, deletedAt: null, status: "published" }, select: { id: true } });
  if (!c) throw Err.notFound("course not found");
  const size = 10;
  const p = Math.max(1, Math.min(200, Math.floor(Number(page)) || 1));
  const [s, rows] = await Promise.all([
    stats(c.id),
    prisma.courseReview.findMany({
      where: { courseId: c.id, deletedAt: null, isApproved: true },
      include: { user: { select: { id: true, name: true, avatarUrl: true } } },
      orderBy: [{ createdAt: "desc" }, { id: "asc" }],
      skip: (p - 1) * size,
      take: size + 1,
    }),
  ]);
  return {
    ...s,
    page: p,
    has_more: rows.length > size,
    reviews: rows.slice(0, size).map((r) => ({
      id: r.id,
      rating: Number(r.rating),
      comment: plain(r.comment) || null,
      user: { name: r.user.name, avatar_url: userPhotoUrl(r.user.id, r.user.avatarUrl) },
      created_at: r.createdAt?.toISOString() ?? null,
    })),
  };
}

let testimonialsCache: { at: number; data: PublicTestimonial[] } | null = null;
export type PublicTestimonial = {
  id: string;
  rating: number;
  comment: string;
  name: string;
  avatar_url: string | null;
  course: string;
  category: string | null;
};

/**
 * Home page → "What Our Learners Say": real, approved 4–5 star reviews with a written comment,
 * newest first (first name + photo only, like the course page). Cached 10 minutes.
 */
export async function publicTestimonials(limit = 9): Promise<PublicTestimonial[]> {
  if (testimonialsCache && Date.now() - testimonialsCache.at < 600_000) return testimonialsCache.data.slice(0, limit);
  const rows = await prisma.courseReview.findMany({
    where: {
      deletedAt: null,
      isApproved: true,
      rating: { gte: 4 },
      comment: { not: null },
      course: { deletedAt: null, status: "published" },
    },
    include: {
      user: { select: { id: true, name: true, avatarUrl: true } },
      course: { select: { title: true, category: { select: { name: true } } } },
    },
    orderBy: [{ rating: "desc" }, { createdAt: "desc" }],
    take: 60,
  });
  const data: PublicTestimonial[] = [];
  for (const r of rows) {
    const comment = plain(r.comment)?.trim() ?? "";
    // short "good" / "thanks" comments do not read as a testimonial
    if (comment.length < 40 || comment.length > 420) continue;
    data.push({
      id: r.id,
      rating: Number(r.rating),
      comment,
      // A68: the learner's whole name (it was cut to 2 words)
      name: decodeHtmlEntities((r.user.name ?? "").trim().replace(/\s+/g, " ")) || "Laambad learner",
      avatar_url: userPhotoUrl(r.user.id, r.user.avatarUrl),
      course: decodeHtmlEntities(r.course.title),
      category: r.course.category?.name ?? null,
    });
    if (data.length >= 12) break;
  }
  testimonialsCache = { at: Date.now(), data };
  return data.slice(0, limit);
}

/** Learn page → Reviews: average, 5…1 star bars, my review, and the newest reviews. */
export async function summary(user: AuthUser, courseId: string) {
  const ctx = await courseContext(user, courseId, "member");
  const [s, rows, mine] = await Promise.all([
    stats(ctx.id),
    prisma.courseReview.findMany({
      where: { courseId: ctx.id, deletedAt: null, isApproved: true },
      include: { user: { select: { id: true, name: true, avatarUrl: true } } },
      orderBy: { createdAt: "desc" },
      take: 100,
    }),
    prisma.courseReview.findFirst({ where: { courseId: ctx.id, userId: user.user_id, deletedAt: null }, orderBy: { createdAt: "desc" } }),
  ]);
  return {
    ...s,
    can_review: !ctx.staff,
    mine: mine ? mineView(mine) : null,
    reviews: rows.map((r) => ({
      id: r.id,
      rating: Number(r.rating),
      comment: plain(r.comment) || null,
      user: { id: r.user.id, name: r.user.name, avatar_url: userPhotoUrl(r.user.id, r.user.avatarUrl) },
      mine: r.userId === user.user_id,
      created_at: r.createdAt?.toISOString() ?? null,
    })),
  };
}

function clean(input: { rating?: unknown; comment?: unknown }) {
  const rating = Number(input.rating);
  if (!Number.isInteger(rating) || rating < 1 || rating > 5) throw Err.invalidInput("choose 1 to 5 stars");
  const comment = String(input.comment ?? "").trim();
  if (comment.length > 5000) throw Err.invalidInput("the review is too long (max 5,000 characters)");
  return { rating, comment: comment || null };
}

/** Write or update MY review of a course I can open (one per student and course). */
export async function saveMine(user: AuthUser, courseId: string, input: { rating?: unknown; comment?: unknown }) {
  const ctx = await courseContext(user, courseId, "member");
  if (ctx.staff) throw Err.invalidInput("the course staff cannot review their own course");
  const { rating, comment } = clean(input);
  const t = now();
  const existing = await prisma.courseReview.findFirst({
    where: { courseId: ctx.id, userId: user.user_id, deletedAt: null },
    orderBy: { createdAt: "desc" },
  });
  const row = existing
    ? await prisma.courseReview.update({ where: { id: existing.id }, data: { rating: BigInt(rating), comment, updatedAt: t } })
    : await prisma.courseReview.create({
        data: { id: newId(), userId: user.user_id, courseId: ctx.id, rating: BigInt(rating), comment, isApproved: true, createdAt: t, updatedAt: t },
      });
  return mineView(row);
}

/** PATCH reviews/:id — the author (or an admin) changes stars / text. */
export async function updateOne(user: AuthUser, id: string, input: { rating?: unknown; comment?: unknown }) {
  assertUuid(id, "review not found");
  const r = await prisma.courseReview.findFirst({ where: { id, deletedAt: null } });
  if (!r) throw Err.notFound("review not found");
  if (r.userId !== user.user_id && user.role !== "admin") throw Err.forbidden();
  const { rating, comment } = clean({ rating: input.rating ?? Number(r.rating), comment: input.comment === undefined ? r.comment : input.comment });
  const row = await prisma.courseReview.update({ where: { id }, data: { rating: BigInt(rating), comment, updatedAt: now() } });
  return mineView(row);
}

/** Dashboard → Reviews: only the courses I can open, with my review (or none yet) and the course rating. */
export async function myCourses(user: AuthUser) {
  const enrollments = await prisma.enrollment.findMany({
    where: { userId: user.user_id, deletedAt: null, course: { deletedAt: null } },
    select: { courseId: true, status: true, paymentStatus: true, completedAt: true, enrolledAt: true },
    orderBy: { enrolledAt: "desc" },
  });
  const ids = [...new Set(enrollments.filter((e) => !isCancelledStatus(e.status) && hasCourseAccess(e)).map((e) => e.courseId))];
  if (!ids.length) return { data: [] };
  const [courses, mine, ratings] = await Promise.all([
    prisma.course.findMany({ where: { id: { in: ids } }, select: { id: true, title: true, slug: true, legacyThumbnailId: true, coverUrl: true, instructorId: true } }),
    prisma.courseReview.findMany({ where: { userId: user.user_id, courseId: { in: ids }, deletedAt: null }, orderBy: { createdAt: "desc" } }),
    prisma.courseReview.groupBy({
      by: ["courseId"],
      where: { courseId: { in: ids }, deletedAt: null, isApproved: true },
      _avg: { rating: true },
      _count: { _all: true },
    }),
  ]);
  const byId = new Map(courses.map((c) => [c.id, c]));
  return {
    data: ids
      .map((id) => byId.get(id))
      .filter((c): c is NonNullable<typeof c> => !!c && c.instructorId !== user.user_id)
      .map((c) => {
        const r = mine.find((x) => x.courseId === c.id);
        const g = ratings.find((x) => x.courseId === c.id);
        return {
          course: { id: c.id, title: decodeHtmlEntities(c.title), slug: c.slug, cover_image_url: courseCoverUrl(c) },
          rating: { average: g ? Math.round(Number(g._avg.rating ?? 0) * 10) / 10 : 0, count: g?._count._all ?? 0 },
          mine: r ? mineView(r) : null,
        };
      }),
  };
}

// ───────────────────────── A17: staff → Reviews (all of them, old and new) ─────────────────────────

/**
 * GET staff/reviews?course=&rating=&status=&q=&page= — every review of the courses I teach (admins: all),
 * including the ones from the old site that were never approved ("previous" reviews), newest first.
 * Also an overview (average, 5…1 bars, pending) and one line per course (average, count, newest review).
 */
export async function staffReviews(
  user: AuthUser,
  opts: { course?: string | null; rating?: string | null; status?: string | null; q?: string | null; page?: number }
) {
  if (user.role !== "admin" && user.role !== "instructor") throw Err.forbidden();
  const admin = user.role === "admin";
  const courseScope = { deletedAt: null, ...(admin ? {} : { instructorId: user.user_id }) };
  const courseId = opts.course && /^[0-9a-f-]{36}$/i.test(opts.course) ? opts.course : null;
  const rating = Number(opts.rating);
  const status = opts.status === "approved" || opts.status === "hidden" ? opts.status : "all";
  const q = (opts.q ?? "").trim().slice(0, 100);
  const size = 10;
  const page = Math.max(1, Math.min(500, Math.floor(Number(opts.page)) || 1));
  const base = { deletedAt: null, course: courseScope, ...(courseId ? { courseId } : {}) };
  const where = {
    ...base,
    ...(Number.isInteger(rating) && rating >= 1 && rating <= 5 ? { rating: BigInt(rating) } : {}),
    ...(status === "approved" ? { isApproved: true } : status === "hidden" ? { isApproved: false } : {}),
    ...(q
      ? {
          OR: [
            { comment: { contains: q, mode: "insensitive" as const } },
            { user: { name: { contains: q, mode: "insensitive" as const } } },
          ],
        }
      : {}),
  };
  const [total, rows, groups, byCourse, courses] = await Promise.all([
    prisma.courseReview.count({ where }),
    prisma.courseReview.findMany({
      where,
      include: {
        user: { select: { id: true, name: true, email: true, avatarUrl: true } },
        course: { select: { id: true, title: true, slug: true } },
      },
      orderBy: [{ createdAt: "desc" }, { id: "asc" }],
      skip: (page - 1) * size,
      take: size,
    }),
    prisma.courseReview.groupBy({ by: ["rating", "isApproved"], where: base, _count: { _all: true } }),
    prisma.courseReview.groupBy({
      by: ["courseId"],
      where: { deletedAt: null, course: courseScope },
      _count: { _all: true },
      _avg: { rating: true },
      _max: { createdAt: true },
    }),
    prisma.course.findMany({
      where: courseScope,
      select: { id: true, title: true, slug: true, status: true, coverUrl: true, legacyThumbnailId: true },
      orderBy: { title: "asc" },
      take: 500,
    }),
  ]);
  const approved = groups.filter((g) => g.isApproved);
  const count = approved.reduce((n, g) => n + g._count._all, 0);
  const sum = approved.reduce((n, g) => n + Number(g.rating) * g._count._all, 0);
  const hidden = groups.filter((g) => !g.isApproved).reduce((n, g) => n + g._count._all, 0);
  // approved-only averages per course (what the public sees)
  const approvedByCourse = await prisma.courseReview.groupBy({
    by: ["courseId"],
    where: { deletedAt: null, isApproved: true, course: courseScope },
    _count: { _all: true },
    _avg: { rating: true },
  });
  const pub = new Map(approvedByCourse.map((g) => [g.courseId, g]));
  const all = new Map(byCourse.map((g) => [g.courseId, g]));
  const courseRows = courses
    .map((c) => {
      const a = all.get(c.id);
      const p = pub.get(c.id);
      return {
        id: c.id,
        title: decodeHtmlEntities(c.title),
        slug: c.slug,
        status: c.status,
        cover_image_url: courseCoverUrl(c),
        average: p?._avg.rating ? Math.round(Number(p._avg.rating) * 10) / 10 : 0,
        count: p?._count._all ?? 0,
        all_count: a?._count._all ?? 0,
        hidden: (a?._count._all ?? 0) - (p?._count._all ?? 0),
        last_review_at: a?._max.createdAt?.toISOString() ?? null,
      };
    })
    .sort((x, y) => y.all_count - x.all_count || x.title.localeCompare(y.title));
  return {
    overview: {
      average: count ? Math.round((sum / count) * 10) / 10 : 0,
      count,
      hidden,
      distribution: [5, 4, 3, 2, 1].map((stars) => ({
        stars,
        count: approved.filter((g) => Number(g.rating) === stars).reduce((n, g) => n + g._count._all, 0),
      })),
    },
    courses: courseRows,
    can_moderate: admin,
    page,
    page_size: size,
    total,
    data: rows.map((r) => ({
      id: r.id,
      rating: Number(r.rating),
      comment: plain(r.comment) || null,
      approved: r.isApproved,
      from_old_site: r.legacyCommentId != null,
      created_at: r.createdAt?.toISOString() ?? null,
      updated_at: r.updatedAt?.toISOString() ?? null,
      user: { id: r.user.id, name: r.user.name, email: admin ? r.user.email : null, avatar_url: userPhotoUrl(r.user.id, r.user.avatarUrl) },
      course: { id: r.course.id, title: decodeHtmlEntities(r.course.title), slug: r.course.slug },
    })),
  };
}

/** PATCH staff/reviews/:id {approved} — admins show / hide a review on the course page. */
export async function setApproved(user: AuthUser, id: string, approved: boolean) {
  if (user.role !== "admin") throw Err.forbidden();
  assertUuid(id, "review not found");
  const r = await prisma.courseReview.findFirst({ where: { id, deletedAt: null }, select: { id: true } });
  if (!r) throw Err.notFound("review not found");
  await prisma.courseReview.update({ where: { id }, data: { isApproved: !!approved, updatedAt: now() } });
  return { id, approved: !!approved };
}

// ── Older course-review reads (moved from misc.ts) ──
export async function listReviews(courseId: string) {
  // only approved reviews are public (as on WordPress; 18 migrated reviews are unapproved)
  const rows = await prisma.courseReview.findMany({
    where: { courseId, deletedAt: null, isApproved: true },
    include: { user: { select: { id: true, name: true, avatarUrl: true } } },
    orderBy: { createdAt: "desc" },
  });
  return ser(
    rows.map((r) => ({
      id: r.id,
      user_id: r.userId,
      course_id: r.courseId,
      rating: Number(r.rating),
      comment: r.comment,
      user: {
        id: r.user.id,
        name: r.user.name,
        avatar_url: r.user.avatarUrl,
      },
      created_at: r.createdAt?.toISOString(),
    }))
  );
}

export async function reviewStats(courseId: string) {
  const rows = await prisma.courseReview.findMany({
    where: { courseId, deletedAt: null, isApproved: true },
    select: { rating: true },
  });
  const count = rows.length;
  const avg = count
    ? rows.reduce((s, r) => s + Number(r.rating), 0) / count
    : 0;
  return { average: avg, count };
}

export async function deleteReview(user: AuthUser, id: string) {
  const r = await prisma.courseReview.findFirst({ where: { id, deletedAt: null } });
  if (!r) throw Err.notFound("review not found");
  if (r.userId !== user.user_id && user.role !== "admin") throw Err.forbidden();
  await prisma.courseReview.update({
    where: { id },
    data: { deletedAt: now(), updatedAt: now() },
  });
}
