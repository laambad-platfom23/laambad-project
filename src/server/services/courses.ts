import * as prerequisites from "./prerequisites";
import { enrollmentsByCourse } from "@/server/audience";
import { isUuid } from "@/lib/uuid";
import { applyLessonAccess, lessonAccess } from "./sequencing";
import * as review from "./course-review";
import * as coupons from "./coupons";
import { prisma, newId, now } from "@/lib/db";
import type { CoursePricing, Prisma } from "@prisma/client";
import { fromMinor, toMinor, toMinorOrNull } from "@/server/money";
import { Err } from "@/lib/api/errors";
import { ser, toSlug } from "@/server/serialize";
import { can, type AuthUser } from "@/lib/auth/request";
import { decodeHtmlEntities } from "@/lib/html-entities";
import legacyThumbnails from "@/server/data/legacy-course-thumbnails.json";
import { storedPrice, withLegacyPrice } from "@/server/legacy-prices";
import { localLegacyUpload, userPhotoUrl } from "@/server/legacy-uploads";
import { parseVdoCipherEmbed, safeHttpUrl, vdoVideoIdFromEmbed } from "@/lib/vdocipher-embed";
import { vdoCipherVideoInfo } from "@/server/vdocipher";
// re-exported for older imports
export { localLegacyUpload };
import { blocksToText, htmlToBlocks, looksLikeHtml } from "@/lib/wp-content";
import { cleanScheduleDays } from "./study-plan";
import { findBestEnrollment, hasCourseAccess } from "@/server/enrollment-status";

/**
 * Migrated WordPress featured image → local copy under public/legacy-uploads/.
 * The id→path map was extracted from the site's SQL backup (`_wp_attached_file`).
 */
const LEGACY_THUMBS = legacyThumbnails as Record<string, string>;
export function legacyCoverUrl(legacyThumbnailId: bigint | null | undefined): string | null {
  if (legacyThumbnailId == null) return null;
  const path = LEGACY_THUMBS[String(legacyThumbnailId)];
  // Missing from the backup → no cover (the card shows its colour fallback instead of a broken image).
  return path ? localLegacyUpload(path) : null;
}

/** A8: the cover set in this app wins; old-site courses use their WordPress featured image. */
export function courseCoverUrl(c: { coverUrl?: string | null; legacyThumbnailId?: bigint | null }): string | null {
  return c.coverUrl?.trim() || legacyCoverUrl(c.legacyThumbnailId);
}

/** A cover address: an uploaded image (https) or a file of this site (/…), nothing else. */
function cleanCoverUrl(v: unknown): string | null {
  const s = String(v ?? "").trim();
  if (!s) return null;
  if (s.length > 1024) throw Err.invalidInput("the cover image address is too long");
  if (/^https:\/\//i.test(s) || (/^\/[^/]/.test(s) && !s.includes(".."))) return s;
  if (/^http:\/\/(localhost|127\.0\.0\.1)(:\d+)?\//i.test(s)) return s; // local development uploads
  throw Err.invalidInput("the cover must be an uploaded image");
}

/**
 * Old-site upload URLs inside descriptions → local copy when we have it. Files that are in neither the
 * site backup nor S3 (deleted on the old site) are dropped instead of linking to laambad.com.
 */
function rewriteLegacyContentSrc(src: string): string | null {
  const m = src.match(/^https?:\/\/(?:www\.)?laambad\.com\/wp-content\/uploads\/([^?#]+)/i);
  if (!m) return src;
  let path: string;
  try {
    path = decodeURIComponent(m[1]);
  } catch {
    return src;
  }
  return localLegacyUpload(path);
}

/** Description as safe blocks + plain-text summary (migrated WordPress HTML only). */
function descriptionFields(description: string | null) {
  if (!looksLikeHtml(description)) return {};
  const blocks = htmlToBlocks(description!, rewriteLegacyContentSrc);
  const text = blocksToText(blocks);
  return { description_blocks: blocks, summary: text.length > 280 ? text.slice(0, 277).trimEnd() + "…" : text };
}

type CategoryLinkOut = { id: string; name: string; slug: string; is_primary: boolean };

/** All categories of each course (WordPress allows several), primary first. */
async function categoryLinksFor(ids: string[]) {
  const map = new Map<string, CategoryLinkOut[]>();
  if (ids.length === 0) return map;
  const links = await prisma.courseCategoryLink.findMany({
    where: { courseId: { in: ids }, category: { deletedAt: null } },
    include: { category: { select: { id: true, name: true, slug: true } } },
  });
  for (const l of links) {
    const list = map.get(l.courseId) ?? [];
    list.push({
      id: l.category.id,
      name: decodeHtmlEntities(l.category.name),
      slug: l.category.slug,
      is_primary: l.isPrimary,
    });
    map.set(l.courseId, list);
  }
  for (const list of map.values()) {
    list.sort((a, b) => Number(b.is_primary) - Number(a.is_primary) || a.name.localeCompare(b.name));
  }
  return map;
}

/** API shape: money in integer minor units (cents); the database holds Decimal dollars (G1). */
function mapPricing(p: CoursePricing | null) {
  if (!p) return null;
  return {
    id: p.id,
    course_id: p.courseId,
    price: toMinor(p.price),
    currency: p.currency,
    is_free: p.isFree,
    discount_price: toMinorOrNull(p.discountPrice),
    // A22: what the student pays now (the course's sale price or a running campaign) — the pages show this.
    // Before, it was missing and every page fell back to the full price, so no discount was visible.
    effective_amount: p.isFree ? 0 : p.discountPrice != null && toMinor(p.discountPrice) < toMinor(p.price) ? toMinor(p.discountPrice) : toMinor(p.price),
    start_date: p.startDate?.toISOString() ?? null,
    end_date: p.endDate?.toISOString() ?? null,
    is_active: p.isActive,
    created_at: p.createdAt?.toISOString(),
    updated_at: p.updatedAt?.toISOString(),
  };
}

function mapLesson(
  l: {
    id: string;
    sectionId: string;
    title: string;
    description: string | null;
    content: string | null;
    videoProvider: string | null;
    videoUrl: string | null;
    attachmentsJson: string | null;
    sortOrder: bigint;
    createdAt: Date | null;
    updatedAt: Date | null;
    vdocipherVideoId?: string | null;
    durationSeconds?: number | null;
    isPreview?: boolean;
    subSection?: string | null;
  },
  redact = false
) {
  const staffFields = redact ? {} : { vdocipher_video_id: l.vdocipherVideoId ?? undefined };
  // G5: migrated lessons play through VdoCipher (OTP fetched per view); the video id itself is not exposed.
  const vdo = !!l.vdocipherVideoId && !l.videoUrl;
  return {
    id: l.id,
    section_id: l.sectionId,
    title: decodeHtmlEntities(l.title),
    description: l.description || undefined,
    content: redact ? undefined : l.content || undefined,
    video_provider: redact ? undefined : vdo ? "vdocipher" : l.videoProvider || undefined,
    video_url: redact ? undefined : l.videoUrl || undefined,
    has_vdocipher: vdo,
    duration_seconds: l.durationSeconds == null ? undefined : Number(l.durationSeconds),
    is_preview: l.isPreview || undefined,
    // A45: optional sub-heading inside the topic
    sub_section: l.subSection || undefined,
    ...staffFields,
    attachments_json: redact ? undefined : l.attachmentsJson || undefined,
    sort_order: Number(l.sortOrder),
    created_at: l.createdAt?.toISOString(),
    updated_at: l.updatedAt?.toISOString(),
  };
}

async function courseStats(courseId: string) {
  const [sections, lessons, enrollments] = await Promise.all([
    prisma.section.count({ where: { courseId, deletedAt: null } }),
    prisma.lesson.count({
      where: { deletedAt: null, section: { courseId, deletedAt: null } },
    }),
    // A45: the same "students" rule as everywhere (server/audience.ts)
    // A47: Enrollments = every enrollment of the course (server/audience.ts)
    enrollmentsByCourse([courseId]).then((m) => m.get(courseId) ?? 0),
  ]);
  return {
    section_count: sections,
    lesson_count: lessons,
    enrollment_count: enrollments,
    attachment_count: 0,
  };
}

async function activePricing(courseId: string) {
  return withLegacyPrice(
    await prisma.coursePricing.findFirst({
      where: { courseId, isActive: true, deletedAt: null },
      orderBy: { updatedAt: "desc" },
    })
  );
}

export async function mapCourse(
  course: {
    id: string;
    title: string;
    slug: string;
    description: string | null;
    instructorId: string;
    categoryId: string | null;
    status: string;
    legacyThumbnailId?: bigint | null;
    coverUrl?: string | null;
    excerpt?: string | null;
    level?: string | null;
    priceType?: string | null;
    benefits?: string | null;
    requirements?: string | null;
    targetAudience?: string | null;
    materials?: string | null;
    isPublic?: boolean | null;
    submittedAt?: Date | null;
    reviewNote?: string | null;
    reviewedAt?: Date | null;
    sequentialLessons?: boolean;
    certificateTemplateId?: string | null;
    /** A25 */
    promoVideoUrl?: string | null;
    seoTitle?: string | null;
    seoDescription?: string | null;
    providerId?: string | null;
    createdAt: Date | null;
    updatedAt: Date | null;
    /** D3: never the e-mail address */
    instructor?: { id: string; name: string; avatarUrl?: string | null } | null;
    category?: { id: string; name: string; slug: string; sortOrder: bigint } | null;
    sections?: {
      id: string;
      courseId: string;
      title: string;
      sortOrder: bigint;
      scheduleDays?: number | null;
      createdAt: Date | null;
      updatedAt: Date | null;
      lessons?: {
        id: string;
        sectionId: string;
        title: string;
        description: string | null;
        content: string | null;
        videoProvider: string | null;
        videoUrl: string | null;
        attachmentsJson: string | null;
        sortOrder: bigint;
        createdAt: Date | null;
        updatedAt: Date | null;
      }[];
    }[];
  },
  opts?: {
    redactLessons?: boolean;
    includeSections?: boolean;
    /** Pre-fetched by mapCourseList so a list does not run 4 queries per course. */
    prefetched?: {
      stats: Awaited<ReturnType<typeof courseStats>>;
      pricing: Awaited<ReturnType<typeof activePricing>>;
      categories: CategoryLinkOut[];
      rating?: { average: number; count: number };
      quiz_count?: number;
      assignment_count?: number;
    };
  }
) {
  const stats = opts?.prefetched?.stats ?? (await courseStats(course.id));
  const pricing = opts?.prefetched ? opts.prefetched.pricing : await activePricing(course.id);
  const categories =
    opts?.prefetched?.categories ?? (await categoryLinksFor([course.id])).get(course.id) ?? [];
  const out: Record<string, unknown> = {
    id: course.id,
    title: decodeHtmlEntities(course.title),
    slug: course.slug,
    description: course.description || undefined,
    ...descriptionFields(course.description),
    cover_image_url: courseCoverUrl(course) ?? undefined,
    // A8: the cover chosen in this app (staff edit it in the Course Builder)
    ...(opts?.redactLessons ? {} : { cover_url: course.coverUrl ?? null }),
    instructor_id: course.instructorId,
    category_id: course.categoryId || undefined,
    categories,
    ...(opts?.prefetched?.rating ? { rating: opts.prefetched.rating } : {}),
    ...(opts?.prefetched?.quiz_count !== undefined
      ? { quiz_count: opts.prefetched.quiz_count, assignment_count: opts.prefetched.assignment_count }
      : {}),
    // Tutor-style course details (Course Builder → Basics / Additional)
    excerpt: course.excerpt ?? undefined,
    level: course.level ?? undefined,
    price_type: course.priceType ?? undefined,
    benefits: course.benefits ?? undefined,
    requirements: course.requirements ?? undefined,
    target_audience: course.targetAudience ?? undefined,
    materials: course.materials ?? undefined,
    is_public: course.isPublic ?? undefined,
    status: course.status,
    is_published: course.status === "published",
    // A5: review + sequencing + certificate design
    sequential_lessons: course.sequentialLessons ?? false,
    certificate_template_id: course.certificateTemplateId ?? null,
    // the reviewer's note is for the instructor: not on public pages
    ...(opts?.redactLessons
      ? {}
      : {
          review_note: course.reviewNote ?? null,
          submitted_at: course.submittedAt?.toISOString() ?? null,
          reviewed_at: course.reviewedAt?.toISOString() ?? null,
        }),
    ...stats,
    active_pricing: mapPricing(pricing),
    // A25: preview video, SEO, training provider
    promo_video_url: course.promoVideoUrl ?? null,
    seo_title: course.seoTitle ?? null,
    seo_description: course.seoDescription ?? null,
    provider_id: course.providerId ?? null,
    created_at: course.createdAt?.toISOString(),
    updated_at: course.updatedAt?.toISOString(),
  };
  // one course page (not a list): the provider's name and logo
  if (!opts?.prefetched && course.providerId) {
    const p = await prisma.trainingProvider.findFirst({
      where: { id: course.providerId, deletedAt: null, isActive: true },
      select: { id: true, name: true, slug: true, logoUrl: true },
    });
    out.provider = p ? { id: p.id, name: p.name, slug: p.slug, logo_url: p.logoUrl } : null;
  }
  if (course.instructor) {
    const photo = userPhotoUrl(course.instructor.id, course.instructor.avatarUrl);
    out.instructor = {
      id: course.instructor.id,
      name: course.instructor.name,
      avatar_url: photo,
    };
    out.instructor_name = course.instructor.name;
    out.instructor_avatar_url = photo ?? undefined;
  }
  if (course.category) {
    out.category = {
      id: course.category.id,
      name: decodeHtmlEntities(course.category.name),
      slug: course.category.slug,
      sort_order: Number(course.category.sortOrder),
    };
  }
  if (opts?.includeSections && course.sections) {
    out.sections = course.sections.map((s) => ({
      id: s.id,
      course_id: s.courseId,
      title: decodeHtmlEntities(s.title),
      sort_order: Number(s.sortOrder),
      // A17: course contents schedule (null = automatic)
      schedule_days: s.scheduleDays ?? null,
      created_at: s.createdAt?.toISOString(),
      updated_at: s.updatedAt?.toISOString(),
      lessons: (s.lessons || []).map((l) => mapLesson(l, !!opts.redactLessons)),
    }));
  }
  return ser(out);
}

/** Map a page of courses with batched stats/pricing queries (constant query count per page). */
export async function mapCourseList(rows: Parameters<typeof mapCourse>[0][]) {
  const ids = rows.map((c) => c.id);
  if (ids.length === 0) return [];
  const [sections, enrollments, pricings, links, ratings, quizzes, assignments] = await Promise.all([
    prisma.section.findMany({
      where: { courseId: { in: ids }, deletedAt: null },
      select: { courseId: true, _count: { select: { lessons: { where: { deletedAt: null } } } } },
    }),
    enrollmentsByCourse(ids),
    prisma.coursePricing.findMany({
      where: { courseId: { in: ids }, isActive: true, deletedAt: null },
      orderBy: { updatedAt: "desc" },
    }),
    categoryLinksFor(ids),
    // real ratings (approved reviews only), one grouped query for the whole page
    prisma.courseReview.groupBy({
      by: ["courseId"],
      where: { courseId: { in: ids }, deletedAt: null, isApproved: true },
      _avg: { rating: true },
      _count: { _all: true },
    }),
    prisma.quiz.groupBy({ by: ["courseId"], where: { courseId: { in: ids }, deletedAt: null }, _count: { _all: true } }),
    prisma.assignment.groupBy({ by: ["courseId"], where: { courseId: { in: ids }, deletedAt: null }, _count: { _all: true } }),
  ]);
  const quizCount = new Map(quizzes.map((r): [string, number] => [r.courseId, r._count._all]));
  const assignmentCount = new Map(assignments.map((r): [string, number] => [r.courseId, r._count._all]));
  const rate = new Map(
    ratings.map((r): [string, { average: number; count: number }] => [
      r.courseId,
      { average: Math.round(Number(r._avg.rating ?? 0) * 10) / 10, count: r._count._all },
    ])
  );
  const sec = new Map<string, { s: number; l: number }>();
  for (const r of sections) {
    const e = sec.get(r.courseId) ?? { s: 0, l: 0 };
    e.s += 1;
    e.l += r._count.lessons;
    sec.set(r.courseId, e);
  }
  // A45: students per course (open enrollments) — server/audience.ts
  const enr = enrollments;
  const price = new Map<string, (typeof pricings)[number]>();
  for (const p of pricings) if (!price.has(p.courseId)) price.set(p.courseId, withLegacyPrice(p)!);
  return Promise.all(
    rows.map((c) =>
      mapCourse(c, {
        prefetched: {
          stats: {
            section_count: sec.get(c.id)?.s ?? 0,
            lesson_count: sec.get(c.id)?.l ?? 0,
            enrollment_count: enr.get(c.id) ?? 0,
            attachment_count: 0,
          },
          pricing: price.get(c.id) ?? null,
          categories: links.get(c.id) ?? [],
          rating: rate.get(c.id) ?? { average: 0, count: 0 },
          quiz_count: quizCount.get(c.id) ?? 0,
          assignment_count: assignmentCount.get(c.id) ?? 0,
        },
      })
    )
  );
}

/** sort "popular" (home page Featured Courses): most enrolled first; default: newest first. */
export async function publicList(page = 1, pageSize = 20, sort?: string | null) {
  const take = Math.min(Math.max(pageSize, 1), 100);
  const skip = (Math.max(page, 1) - 1) * take;
  const where = { status: "published", deletedAt: null };
  const [total, rows] = await Promise.all([
    prisma.course.count({ where }),
    prisma.course.findMany({
      where,
      skip,
      take,
      orderBy:
        sort === "popular"
          ? [{ enrollments: { _count: "desc" as const } }, { createdAt: "desc" as const }]
          : { createdAt: "desc" as const },
      include: {
        instructor: { select: { id: true, name: true, avatarUrl: true } },
        category: true,
      },
    }),
  ]);
  const data = await mapCourseList(rows);
  return { data, total, page: Math.max(page, 1) };
}

/**
 * A44 — the home page "Discounts" row: published courses whose price is lowered right now (a sale price in
 * its dates, or a running campaign), biggest discount first. Cached for a minute.
 */
let onSaleCache: { at: number; value: unknown[] } | null = null;
export async function publicOnSale(limit = 8) {
  if (!onSaleCache || Date.now() - onSaleCache.at > 15_000) {
    const rows = await prisma.course.findMany({
      where: { status: "published", deletedAt: null },
      orderBy: { createdAt: "desc" },
      take: 400,
      include: {
        instructor: { select: { id: true, name: true, avatarUrl: true } },
        category: true,
      },
    });
    const mapped = (await mapCourseList(rows)) as {
      active_pricing?: { is_free?: boolean; price: number; effective_amount?: number | null } | null;
    }[];
    const off = (c: (typeof mapped)[number]) => {
      const p = c.active_pricing;
      if (!p || p.is_free || !(p.price > 0)) return 0;
      const eff = p.effective_amount ?? p.price;
      return eff < p.price ? (p.price - eff) / p.price : 0;
    };
    onSaleCache = { at: Date.now(), value: mapped.filter((c) => off(c) > 0).sort((a, b) => off(b) - off(a)) };
  }
  return { data: onSaleCache.value.slice(0, Math.min(24, Math.max(1, limit))), total: onSaleCache.value.length };
}

export async function publicBySlug(slug: string) {
  const course = await prisma.course.findFirst({
    where: { slug, status: "published", deletedAt: null },
    include: {
      instructor: { select: { id: true, name: true, avatarUrl: true } },
      category: true,
      sections: {
        where: { deletedAt: null },
        orderBy: { sortOrder: "asc" },
        include: {
          lessons: { where: { deletedAt: null }, orderBy: { sortOrder: "asc" } },
        },
      },
    },
  });
  if (!course) throw Err.notFound("course not found");
  const [mapped, rating, items] = await Promise.all([
    mapCourse(course, { includeSections: true, redactLessons: true }),
    courseRating(course.id),
    publicCurriculumItems(course.id, new Set(course.sections.map((s) => s.id))),
  ]);
  // A5: required courses, shown on the course page
  const required = await prerequisites.listFor(course.id);
  return {
    ...mapped,
    rating,
    prerequisites: required.filter((r) => r.status === "published"),
    curriculum_items: items,
  };
}

/**
 * The course page's "Course content" also lists the quizzes and assignments (title and place only — never
 * the questions or answers): published quizzes with questions and published assignments of live topics.
 */
async function publicCurriculumItems(courseId: string, liveSections: Set<string>) {
  const [quizzes, assignments] = await Promise.all([
    prisma.quiz.findMany({
      where: { courseId, deletedAt: null, published: true, sectionId: { not: null } },
      select: {
        id: true,
        title: true,
        sectionId: true,
        lessonId: true,
        sortOrder: true,
        timeLimitSecs: true,
        _count: { select: { questions: { where: { deletedAt: null } } } },
      },
    }),
    prisma.assignment.findMany({
      where: { courseId, deletedAt: null, published: true, sectionId: { not: null } },
      select: { id: true, title: true, sectionId: true, lessonId: true, sortOrder: true },
    }),
  ]);
  return [
    ...quizzes
      .filter((q) => q.sectionId && liveSections.has(q.sectionId) && q._count.questions > 0)
      .map((q) => ({
        id: q.id,
        kind: "quiz" as const,
        title: decodeHtmlEntities(q.title),
        section_id: q.sectionId!,
        lesson_id: q.lessonId,
        sort_order: Number(q.sortOrder ?? 0),
        questions: q._count.questions,
        minutes: q.timeLimitSecs ? Math.round(Number(q.timeLimitSecs) / 60) : null,
      })),
    ...assignments
      .filter((a) => a.sectionId && liveSections.has(a.sectionId))
      .map((a) => ({
        id: a.id,
        kind: "assignment" as const,
        title: decodeHtmlEntities(a.title),
        section_id: a.sectionId!,
        lesson_id: a.lessonId,
        sort_order: Number(a.sortOrder ?? 0),
        questions: null,
        minutes: null,
      })),
  ].sort((a, b) => a.sort_order - b.sort_order);
}

/** Real rating from the migrated reviews (approved only, as WordPress showed them). */
async function courseRating(courseId: string): Promise<{ average: number; count: number }> {
  const agg = await prisma.courseReview.aggregate({
    where: { courseId, deletedAt: null, isApproved: true },
    _avg: { rating: true },
    _count: { _all: true },
  });
  const count = agg._count._all;
  const average = count ? Math.round(Number(agg._avg.rating ?? 0) * 10) / 10 : 0;
  return { average, count };
}

export async function listAuth(
  user: AuthUser,
  page = 1,
  pageSize = 20,
  mine = false,
  publishedOnly = false,
  filters: { q?: string | null; status?: string | null } = {}
) {
  const take = Math.min(Math.max(pageSize, 1), 100);
  const skip = (Math.max(page, 1) - 1) * take;
  const and: Prisma.CourseWhereInput[] = [];
  const where: Prisma.CourseWhereInput = { deletedAt: null, AND: and };
  // D3: a course that is not published is listed only to its owners (see canSeeUnpublished)
  if (!can(user, "courses.all")) and.push({ OR: [{ status: "published" }, { instructorId: user.user_id }] });
  if (publishedOnly) where.status = "published";
  else if (filters.status) {
    where.status = filters.status === "pending" ? { in: ["pending", "pending_review"] } : filters.status;
  }
  if (mine) where.instructorId = user.user_id;
  const q = filters.q?.trim();
  if (q) {
    and.push({
      OR: [
        { title: { contains: q, mode: "insensitive" } },
        { instructor: { name: { contains: q, mode: "insensitive" } } },
      ],
    });
  }
  const [total, rows] = await Promise.all([
    prisma.course.count({ where }),
    prisma.course.findMany({
      where,
      skip,
      take,
      orderBy: { createdAt: "desc" },
      include: {
        instructor: { select: { id: true, name: true, avatarUrl: true } },
        category: true,
      },
    }),
  ]);
  const data = await mapCourseList(rows);
  return { data, total, page: Math.max(page, 1) };
}

export async function getById(courseId: string, redact = false, viewer?: AuthUser) {
  const course = await prisma.course.findFirst({
    where: { id: courseId, deletedAt: null },
    include: {
      instructor: { select: { id: true, name: true, avatarUrl: true } },
      category: true,
      sections: {
        where: { deletedAt: null },
        orderBy: { sortOrder: "asc" },
        include: {
          lessons: { where: { deletedAt: null }, orderBy: { sortOrder: "asc" } },
        },
      },
    },
  });
  if (!course || (viewer && !(await canSeeUnpublished(viewer, course)))) throw Err.notFound("course not found");
  const mapped = await mapCourse(course, { includeSections: true, redactLessons: redact });
  // A5: a viewer only gets the lessons they may open (enrolment + sequential order)
  return viewer ? applyLessonAccess(mapped, await lessonAccess(viewer, course)) : mapped;
}

export async function getBySlugAuth(slug: string, viewer?: AuthUser) {
  const course = await prisma.course.findFirst({
    where: { slug, deletedAt: null },
    include: {
      instructor: { select: { id: true, name: true, avatarUrl: true } },
      category: true,
      sections: {
        where: { deletedAt: null },
        orderBy: { sortOrder: "asc" },
        include: {
          lessons: { where: { deletedAt: null }, orderBy: { sortOrder: "asc" } },
        },
      },
    },
  });
  if (!course || (viewer && !(await canSeeUnpublished(viewer, course)))) throw Err.notFound("course not found");
  const mapped = await mapCourse(course, { includeSections: true, redactLessons: false });
  return viewer ? applyLessonAccess(mapped, await lessonAccess(viewer, course)) : mapped;
}

/**
 * D3: who may read a course that is not published (draft, pending, private, suspended…). Everyone else gets
 * "not found", so its existence is not confirmed. The owners: the course's instructor, admin and the A82
 * `courses.all` roles (editor, staff). A student whose enrollment gives access may also read it: mentorship
 * classes run on "private" courses, and a course can be closed after students enrolled.
 */
async function canSeeUnpublished(viewer: AuthUser, course: { id: string; status: string; instructorId: string }) {
  if (course.status === "published") return true;
  if (can(viewer, "courses.all") || viewer.user_id === course.instructorId) return true;
  const enrollment = await findBestEnrollment(viewer.user_id, course.id);
  return !!enrollment && hasCourseAccess(enrollment);
}

function canManage(user: AuthUser, instructorId: string) {
  // A82: an editor manages every course like an admin
  return user.role === "admin" || can(user, "courses.edit") || user.user_id === instructorId;
}

/** A82: open / close (publish / unpublish) any course — admin, editor, staff */
const canSetStatus = (user: AuthUser, instructorId: string) => canManage(user, instructorId) || can(user, "courses.status");

const COURSE_LEVELS = ["all_levels", "beginner", "intermediate", "expert"];

export async function create(
  user: AuthUser,
  input: {
    title: string;
    slug?: string;
    description?: string;
    category_id?: string;
    excerpt?: string | null;
    level?: string | null;
    cover_url?: string | null;
  }
) {
  if (user.role !== "admin" && user.role !== "instructor" && !can(user, "courses.edit")) throw Err.forbidden();
  const title = String(input.title ?? "").trim();
  if (!title) throw Err.invalidInput("title required");
  if (title.length > 255) throw Err.invalidInput("the title is too long (max 255 characters)");
  // the URL column holds 220 characters; keep room for a "-abc123" suffix
  let slug = toSlug(String(input.slug || title).trim()).slice(0, 200).replace(/-+$/g, "");
  if (!slug) slug = `course-${newId().slice(0, 8)}`;
  // a deleted course still owns its URL (the column is unique): check every course, not only live ones
  const exists = await prisma.course.findFirst({ where: { slug }, select: { id: true } });
  if (exists) slug = `${slug}-${newId().slice(0, 6)}`;
  if (input.category_id && !isUuid(input.category_id)) throw Err.invalidInput("invalid category");
  if (input.level && !COURSE_LEVELS.includes(input.level)) throw Err.invalidInput("invalid level");
  const excerpt = String(input.excerpt ?? "").trim();
  if (excerpt.length > 2000) throw Err.invalidInput("the summary is too long");
  const t = now();
  const id = newId();
  await prisma.course.create({
    data: {
      id,
      title,
      slug,
      description: input.description || null,
      excerpt: excerpt || null,
      level: input.level || null,
      coverUrl: cleanCoverUrl(input.cover_url),
      instructorId: user.user_id,
      categoryId: input.category_id || null,
      status: "draft",
      createdAt: t,
      updatedAt: t,
    },
  });
  if (input.category_id) {
    // the catalog counts courses through the category links: keep the primary link in step
    await prisma.courseCategoryLink.upsert({
      where: { courseId_categoryId: { courseId: id, categoryId: input.category_id } },
      create: { courseId: id, categoryId: input.category_id, isPrimary: true },
      update: { isPrimary: true },
    });
  }
  return getById(id);
}

export async function update(
  user: AuthUser,
  courseId: string,
  input: Partial<{
    title: string;
    slug: string;
    description: string;
    category_id: string | null;
    excerpt: string | null;
    level: string | null;
    benefits: string | null;
    requirements: string | null;
    target_audience: string | null;
    materials: string | null;
    is_public: boolean;
    /** A5 */
    sequential_lessons: boolean;
    certificate_template_id: string | null;
    /** A8 */
    cover_url: string | null;
    /** A25 */
    promo_video_url: string | null;
    seo_title: string | null;
    seo_description: string | null;
    provider_id: string | null;
    /** A44: up to 3 categories, the first is the main one */
    category_ids: string[];
  }>
) {
  const course = await prisma.course.findFirst({ where: { id: courseId, deletedAt: null } });
  if (!course) throw Err.notFound("course not found");
  if (!canManage(user, course.instructorId)) throw Err.forbidden();
  if (input.title !== undefined && String(input.title).trim().length > 255) {
    throw Err.invalidInput("the title is too long (max 255 characters)");
  }
  // an unchanged URL is kept as it is (old-site addresses); a new one is cleaned up and must be free
  let slug = input.slug?.trim();
  if (slug && slug !== course.slug) {
    slug = toSlug(slug);
    const clash = await prisma.course.findFirst({ where: { slug, id: { not: courseId } }, select: { id: true } });
    if (clash) throw Err.conflict("slug_taken", "another course already uses this URL slug");
  }
  if (input.category_id && !isUuid(input.category_id)) throw Err.invalidInput("invalid category");
  // A44: several categories (max 3): the first one is the main category
  let categoryIds: string[] | undefined;
  if (input.category_ids !== undefined) {
    if (!Array.isArray(input.category_ids)) throw Err.invalidInput("invalid categories");
    categoryIds = [...new Set(input.category_ids.map(String).filter(Boolean))];
    if (categoryIds.length > 10) throw Err.invalidInput("choose at most 10 categories");
    if (categoryIds.some((id) => !isUuid(id))) throw Err.invalidInput("invalid category");
    const found = categoryIds.length ? await prisma.courseCategory.count({ where: { id: { in: categoryIds }, deletedAt: null } }) : 0;
    if (found !== categoryIds.length) throw Err.invalidInput("category not found");
    if (categoryIds.length) input.category_id = categoryIds[0];
  }
  const coverUrl = input.cover_url === undefined ? undefined : cleanCoverUrl(input.cover_url);
  const opt = (v: string | null | undefined) => (v === undefined ? undefined : v?.trim() ? v : null);
  const LEVELS = ["all_levels", "beginner", "intermediate", "expert"];
  if (input.certificate_template_id) {
    if (!isUuid(input.certificate_template_id)) throw Err.invalidInput("invalid certificate template");
    const tpl = await prisma.certificateTemplate.findFirst({ where: { id: input.certificate_template_id, deletedAt: null }, select: { id: true } });
    if (!tpl) throw Err.invalidInput("certificate template not found");
  }
  if (input.level && !LEVELS.includes(input.level)) throw Err.invalidInput("invalid level");
  // A25: preview video (https link), SEO texts, training provider
  let promo: string | null | undefined;
  if (input.promo_video_url !== undefined) {
    promo = String(input.promo_video_url ?? "").trim() || null;
    if (promo && (!/^https:\/\/\S+$/i.test(promo) || promo.length > 1024)) throw Err.invalidInput("the preview video must be an https:// link");
  }
  const seo = (v: string | null | undefined, max: number) => (v === undefined ? undefined : String(v ?? "").trim().slice(0, max) || null);
  if (input.provider_id) {
    if (!isUuid(input.provider_id)) throw Err.invalidInput("invalid training provider");
    const p = await prisma.trainingProvider.findFirst({ where: { id: input.provider_id, deletedAt: null }, select: { id: true } });
    if (!p) throw Err.invalidInput("training provider not found");
  }
  await prisma.course.update({
    where: { id: courseId },
    data: {
      title: input.title?.trim() || undefined,
      slug: slug || undefined,
      description: input.description !== undefined ? input.description : undefined,
      categoryId: input.category_id === undefined ? undefined : input.category_id,
      excerpt: opt(input.excerpt),
      level: opt(input.level),
      benefits: opt(input.benefits),
      requirements: opt(input.requirements),
      targetAudience: opt(input.target_audience),
      materials: opt(input.materials),
      isPublic: input.is_public === undefined ? undefined : !!input.is_public,
      sequentialLessons: input.sequential_lessons === undefined ? undefined : !!input.sequential_lessons,
      certificateTemplateId: input.certificate_template_id === undefined ? undefined : input.certificate_template_id || null,
      coverUrl,
      promoVideoUrl: promo,
      seoTitle: seo(input.seo_title, 160),
      seoDescription: seo(input.seo_description, 320),
      providerId: input.provider_id === undefined ? undefined : input.provider_id || null,
      updatedAt: now(),
    },
  });
  // keep the many-to-many category links in step with the primary category
  if (input.category_id) {
    await prisma.courseCategoryLink.upsert({
      where: { courseId_categoryId: { courseId, categoryId: input.category_id } },
      create: { courseId, categoryId: input.category_id, isPrimary: true },
      update: { isPrimary: true },
    });
    await prisma.courseCategoryLink.updateMany({
      where: { courseId, categoryId: { not: input.category_id } },
      data: { isPrimary: false },
    });
  }
  // A44: the course belongs to exactly the chosen categories (the catalog filters by every one of them)
  if (categoryIds?.length) {
    for (const id of categoryIds.slice(1)) {
      await prisma.courseCategoryLink.upsert({
        where: { courseId_categoryId: { courseId, categoryId: id } },
        create: { courseId, categoryId: id, isPrimary: false },
        update: { isPrimary: false },
      });
    }
    await prisma.courseCategoryLink.deleteMany({ where: { courseId, categoryId: { notIn: categoryIds } } });
  }
  return getById(courseId);
}

/**
 * Tutor-style status control. Suspend replaces delete: the course leaves the public catalog and
 * enrolment, nothing is removed, and it can be restored at any time.
 *  - admin: published | draft | pending | private | suspended
 *  - course owner (instructor): draft | pending (submit for review) | suspended
 */
const COURSE_STATUSES = ["published", "draft", "pending", "private", "suspended"] as const;
export async function setStatus(user: AuthUser, courseId: string, status: string) {
  if (!COURSE_STATUSES.includes(status as (typeof COURSE_STATUSES)[number])) throw Err.invalidInput("invalid status");
  const course = await prisma.course.findFirst({ where: { id: courseId, deletedAt: null } });
  if (!course) throw Err.notFound("course not found");
  if (!canSetStatus(user, course.instructorId)) throw Err.forbidden();
  if (!can(user, "courses.status") && !["draft", "pending", "suspended"].includes(status)) throw Err.forbidden();
  if (status === "published" || status === "pending") {
    const lessons = await prisma.lesson.count({ where: { deletedAt: null, section: { courseId, deletedAt: null } } });
    if (lessons < 1) throw Err.invalidInput("add at least one lesson before publishing");
  }
  await prisma.course.update({ where: { id: courseId }, data: { status, updatedAt: now() } });
  // A5: an instructor submitted the course for review → remember when + tell the admins
  if (status === "pending" && !can(user, "courses.status") && course.status !== "pending") await review.onSubmitted(courseId);
  return getById(courseId);
}

export async function publish(user: AuthUser, courseId: string) {
  const course = await prisma.course.findFirst({ where: { id: courseId, deletedAt: null } });
  if (!course) throw Err.notFound("course not found");
  if (!canSetStatus(user, course.instructorId)) throw Err.forbidden();
  if (course.status === "published") return getById(courseId);
  if (course.status === "archived") throw Err.invalidInput("archived course cannot be published");

  const sections = await prisma.section.count({ where: { courseId, deletedAt: null } });
  const lessons = await prisma.lesson.count({
    where: { deletedAt: null, section: { courseId, deletedAt: null } },
  });
  const pricing = await activePricing(courseId);
  if (sections < 1 || lessons < 1 || !pricing) {
    throw Err.invalidInput("course needs sections, lessons, and active pricing");
  }
  const status = can(user, "courses.status") ? "published" : "pending_review";
  await prisma.course.update({
    where: { id: courseId },
    data: { status, updatedAt: now() },
  });
  if (status === "pending_review" && !review.REVIEW_STATUSES.includes(course.status)) await review.onSubmitted(courseId);
  return getById(courseId);
}

export async function unpublish(user: AuthUser, courseId: string) {
  const course = await prisma.course.findFirst({ where: { id: courseId, deletedAt: null } });
  if (!course) throw Err.notFound("course not found");
  if (!canSetStatus(user, course.instructorId)) throw Err.forbidden();
  await prisma.course.update({
    where: { id: courseId },
    data: { status: "draft", updatedAt: now() },
  });
  return getById(courseId);
}

export async function approve(user: AuthUser, courseId: string) {
  if (!can(user, "courses.status")) throw Err.forbidden();
  const course = await prisma.course.findFirst({ where: { id: courseId, deletedAt: null } });
  if (!course) throw Err.notFound("course not found");
  await prisma.course.update({
    where: { id: courseId },
    data: { status: "published", updatedAt: now() },
  });
  return getById(courseId);
}

export async function reject(user: AuthUser, courseId: string) {
  if (!can(user, "courses.status")) throw Err.forbidden();
  const course = await prisma.course.findFirst({ where: { id: courseId, deletedAt: null } });
  if (!course) throw Err.notFound("course not found");
  await prisma.course.update({
    where: { id: courseId },
    data: { status: "draft", updatedAt: now() },
  });
  return getById(courseId);
}

export async function remove(user: AuthUser, courseId: string) {
  const course = await prisma.course.findFirst({ where: { id: courseId, deletedAt: null } });
  if (!course) throw Err.notFound("course not found");
  if (!canManage(user, course.instructorId)) throw Err.forbidden();
  // A44: a course is deleted only after it was suspended (hidden first, then removed for good)
  if (course.status !== "suspended") throw Err.invalidInput("suspend the course first, then delete it");
  // an instructor cannot remove a course that students are enrolled in (the admin / an editor decides those)
  if (user.role !== "admin" && !can(user, "courses.edit")) {
    const learners = await prisma.enrollment.count({ where: { courseId, deletedAt: null } });
    if (learners > 0) throw Err.forbidden();
  }
  await prisma.course.update({
    where: { id: courseId },
    data: { deletedAt: now(), updatedAt: now() },
  });
}

export async function getPricing(courseId: string) {
  // the editor reads what is stored (A20): no campaign price, an ended sale still shows with its dates
  const pricing = storedPrice(
    await prisma.coursePricing.findFirst({ where: { courseId, isActive: true, deletedAt: null }, orderBy: { updatedAt: "desc" } })
  );
  if (!pricing) throw Err.notFound("pricing not found");
  return mapPricing(pricing);
}

export async function updatePricing(
  user: AuthUser,
  courseId: string,
  input: {
    is_free: boolean;
    price: number;
    currency: string;
    discount_price?: number | null;
    start_date?: string | null;
    end_date?: string | null;
  }
) {
  const course = await prisma.course.findFirst({ where: { id: courseId, deletedAt: null } });
  if (!course) throw Err.notFound("course not found");
  if (!canManage(user, course.instructorId)) throw Err.forbidden();
  const t = now();
  // A20: a save that does not send the sale price keeps the current one (before, every save wiped it)
  const current = await prisma.coursePricing.findFirst({
    where: { courseId, deletedAt: null, isActive: true },
    orderBy: { createdAt: "desc" },
    select: { discountPrice: true, startDate: true, endDate: true },
  });
  const price = input.is_free ? 0 : Math.max(0, Math.floor(Number(input.price) || 0));
  let discount: number | null =
    input.discount_price === undefined
      ? current?.discountPrice != null
        ? toMinor(current.discountPrice)
        : null
      : input.discount_price == null || Number(input.discount_price) <= 0
        ? null
        : Math.floor(Number(input.discount_price));
  if (input.is_free) discount = null;
  if (discount != null && (!Number.isFinite(discount) || discount >= price)) {
    throw Err.invalidInput("the sale price must be lower than the price");
  }
  const keepDates = input.discount_price === undefined && input.start_date === undefined && input.end_date === undefined;
  const startDate = keepDates ? (current?.startDate ?? null) : input.start_date ? new Date(input.start_date) : null;
  const endDate = keepDates ? (current?.endDate ?? null) : input.end_date ? new Date(input.end_date) : null;
  if ((startDate && Number.isNaN(startDate.getTime())) || (endDate && Number.isNaN(endDate.getTime()))) {
    throw Err.invalidInput("the sale dates are not valid");
  }
  if (startDate && endDate && endDate <= startDate) throw Err.invalidInput("the sale must end after it starts");
  await prisma.coursePricing.updateMany({
    where: { courseId, deletedAt: null },
    data: { isActive: false, updatedAt: t },
  });
  const id = newId();
  await prisma.coursePricing.create({
    data: {
      id,
      courseId,
      isFree: !!input.is_free,
      // API sends cents; the database stores Decimal dollars (G1)
      price: fromMinor(price),
      currency: input.currency || "USD",
      discountPrice: discount == null ? null : fromMinor(discount),
      startDate: discount == null ? null : startDate,
      endDate: discount == null ? null : endDate,
      isActive: true,
      createdAt: t,
      updatedAt: t,
    },
  });
  return getPricing(courseId);
}

/** Price of a course after a coupon (A11: shared rules with books — scope, expiry, usage limit). */
export async function previewCoupon(courseId: string, code: string, userId: string) {
  const pricing = await activePricing(courseId);
  if (!pricing) throw Err.notFound("pricing not found");
  const original = pricing.isFree ? 0 : toMinor(pricing.discountPrice ?? pricing.price);
  return coupons.previewView(
    await coupons.evaluate(code, "course", original, { courseId, userId, onSale: coupons.courseOnSale(pricing) }),
    pricing.currency
  );
}

export async function addSection(
  user: AuthUser,
  courseId: string,
  input: { title: string; sort_order?: number; schedule_days?: number | null }
) {
  const course = await prisma.course.findFirst({ where: { id: courseId, deletedAt: null } });
  const scheduleDays = cleanScheduleDays(input.schedule_days);
  if (!course) throw Err.notFound("course not found");
  if (!canManage(user, course.instructorId)) throw Err.forbidden();
  const t = now();
  const id = newId();
  const section = await prisma.section.create({
    data: {
      id,
      courseId,
      title: input.title.trim(),
      sortOrder: BigInt(input.sort_order ?? 0),
      scheduleDays: scheduleDays ?? null,
      createdAt: t,
      updatedAt: t,
    },
  });
  return ser({
    id: section.id,
    course_id: section.courseId,
    title: section.title,
    sort_order: Number(section.sortOrder),
    schedule_days: section.scheduleDays ?? null,
    created_at: section.createdAt?.toISOString(),
    updated_at: section.updatedAt?.toISOString(),
  });
}

export async function updateSection(
  user: AuthUser,
  sectionId: string,
  input: { title?: string; sort_order?: number; schedule_days?: number | null }
) {
  const scheduleDays = cleanScheduleDays(input.schedule_days);
  const section = await prisma.section.findFirst({
    where: { id: sectionId, deletedAt: null },
    include: { course: true },
  });
  if (!section) throw Err.notFound("section not found");
  if (!canManage(user, section.course.instructorId)) throw Err.forbidden();
  const updated = await prisma.section.update({
    where: { id: sectionId },
    data: {
      title: input.title?.trim(),
      sortOrder: input.sort_order === undefined ? undefined : BigInt(input.sort_order),
      scheduleDays,
      updatedAt: now(),
    },
  });
  return ser({
    id: updated.id,
    course_id: updated.courseId,
    title: updated.title,
    sort_order: Number(updated.sortOrder),
    schedule_days: updated.scheduleDays ?? null,
    created_at: updated.createdAt?.toISOString(),
    updated_at: updated.updatedAt?.toISOString(),
  });
}

export async function deleteSection(user: AuthUser, sectionId: string) {
  const section = await prisma.section.findFirst({
    where: { id: sectionId, deletedAt: null },
    include: { course: true },
  });
  if (!section) throw Err.notFound("section not found");
  if (!canManage(user, section.course.instructorId)) throw Err.forbidden();
  await prisma.section.update({
    where: { id: sectionId },
    data: { deletedAt: now(), updatedAt: now() },
  });
}

/** A45: the optional sub-section label of a lesson (undefined = unchanged, "" / null = none) */
function cleanSubSection(v: unknown): string | null | undefined {
  if (v === undefined) return undefined;
  const t = String(v ?? "").replace(/\s+/g, " ").trim().slice(0, 160);
  return t || null;
}

/**
 * A52: one section's lessons in their new order, each with its sub-section (null = directly under the section).
 * Used by the Course Builder for "Add lesson to this sub-section", rename / remove a sub-section and "Move to".
 * All lessons of the section must be listed exactly once.
 */
export async function layoutSectionLessons(user: AuthUser, sectionId: string, input: { lessons?: unknown }) {
  const section = await prisma.section.findFirst({ where: { id: sectionId, deletedAt: null }, include: { course: true } });
  if (!section) throw Err.notFound("section not found");
  if (!canManage(user, section.course.instructorId)) throw Err.forbidden();
  const items = Array.isArray(input.lessons) ? (input.lessons as { id?: unknown; sub_section?: unknown }[]) : [];
  const current = await prisma.lesson.findMany({ where: { sectionId, deletedAt: null }, select: { id: true } });
  const ids = items.map((i) => String(i?.id ?? ""));
  const known = new Set(current.map((l) => l.id));
  if (ids.length !== current.length || new Set(ids).size !== ids.length || ids.some((id) => !known.has(id))) {
    throw Err.invalidInput("the list must contain every lesson of this section once (reload the page and try again)");
  }
  const t = now();
  await prisma.$transaction(
    items.map((it, i) =>
      prisma.lesson.update({
        where: { id: String(it.id) },
        data: { sortOrder: BigInt(i), subSection: cleanSubSection(it.sub_section) ?? null, updatedAt: t },
      })
    )
  );
  return { ok: true, lessons: items.length };
}

export async function addLesson(
  user: AuthUser,
  sectionId: string,
  input: {
    title: string;
    description?: string;
    content?: string;
    video_provider?: string;
    video_url?: string;
    attachments?: { name: string; url: string }[];
    sort_order?: number;
    sub_section?: string | null;
  }
) {
  const section = await prisma.section.findFirst({
    where: { id: sectionId, deletedAt: null },
    include: { course: true },
  });
  if (!section) throw Err.notFound("section not found");
  if (!canManage(user, section.course.instructorId)) throw Err.forbidden();
  const t = now();
  const id = newId();
  const lesson = await prisma.lesson.create({
    data: {
      id,
      sectionId,
      title: input.title.trim(),
      description: input.description || null,
      content: input.content || null,
      videoProvider: input.video_provider || null,
      videoUrl: cleanVideoUrl(input.video_provider, input.video_url),
      attachmentsJson: input.attachments ? JSON.stringify(input.attachments) : null,
      sortOrder: BigInt(input.sort_order ?? 0),
      subSection: cleanSubSection(input.sub_section) ?? null,
      createdAt: t,
      updatedAt: t,
    },
  });
  return mapLesson(lesson);
}

/**
 * Phase 2: the video link of a lesson, checked before it is stored. VdoCipher: the embed code (iframe) or the
 * player link, rebuilt as https://player.vdocipher.com/v2/?otp=…&playbackInfo=…; anything else: an http(s) link.
 * (A "javascript:" link would run in the students' browsers when it is put into the player's <iframe>.)
 */
function cleanVideoUrl(provider: string | null | undefined, url: string | null | undefined): string | null {
  const raw = String(url ?? "").trim();
  if (!raw) return null;
  if (String(provider ?? "").toLowerCase() === "vdocipher") {
    const clean = parseVdoCipherEmbed(raw);
    if (!clean) throw Err.invalidInput("paste the VdoCipher embed code (the <iframe> from VdoCipher) or its player link");
    return clean;
  }
  const ok = safeHttpUrl(raw);
  if (!ok) throw Err.invalidInput("the video link must be a web address (https://…)");
  return ok;
}

/** A36: the VdoCipher video of a lesson — its video ID, or the one inside its embed link. */
function lessonVideoId(l: { provider: string | null | undefined; url: string | null | undefined; id: string | null | undefined }) {
  const id = String(l.id ?? "").trim().toLowerCase();
  if (/^[0-9a-f]{32}$/.test(id)) return id;
  return String(l.provider ?? "").toLowerCase() === "vdocipher" ? vdoVideoIdFromEmbed(l.url) : null;
}

/** A36: the lesson editor asks for a video's length as soon as the VdoCipher code is pasted. */
export async function videoLength(user: AuthUser, source: string) {
  if (user.role !== "admin" && user.role !== "instructor" && !can(user, "courses.edit")) throw Err.forbidden();
  const s = String(source ?? "").trim();
  const videoId = /^[0-9a-f]{32}$/i.test(s) ? s.toLowerCase() : vdoVideoIdFromEmbed(s);
  if (!videoId) return { duration_seconds: null, title: null };
  const info = await vdoCipherVideoInfo(videoId);
  return { duration_seconds: info?.seconds ?? null, title: info?.title ?? null };
}

/**
 * A36: fill the missing durations of VdoCipher lessons (admin). Works for up to 20 s per call (5 videos at a
 * time) so the request stays short; press again while "remaining" is above 0. Only empty durations are filled:
 * a duration someone typed is never changed.
 */
export async function fillVideoDurations(user: AuthUser) {
  if (user.role !== "admin") throw Err.forbidden();
  const where = {
    deletedAt: null,
    durationSeconds: null,
    OR: [{ vdocipherVideoId: { not: null } }, { videoProvider: "vdocipher", videoUrl: { not: null } }],
  };
  const rows = await prisma.lesson.findMany({
    where,
    select: { id: true, videoProvider: true, videoUrl: true, vdocipherVideoId: true },
    orderBy: { createdAt: "desc" },
    take: 400,
  });
  const until = Date.now() + 20_000;
  let filled = 0;
  let failed = 0;
  for (let i = 0; i < rows.length && Date.now() < until; i += 5) {
    await Promise.all(
      rows.slice(i, i + 5).map(async (l) => {
        const videoId = lessonVideoId({ provider: l.videoProvider, url: l.videoUrl, id: l.vdocipherVideoId });
        const info = videoId ? await vdoCipherVideoInfo(videoId) : null;
        if (!info) return void failed++;
        await prisma.lesson.updateMany({ where: { id: l.id, durationSeconds: null }, data: { durationSeconds: info.seconds } });
        filled++;
      })
    );
  }
  return { filled, failed, remaining: await prisma.lesson.count({ where }) };
}

/**
 * A45: read the minutes of EVERY VdoCipher lesson again, in all courses (not only the empty ones) — for when
 * videos were replaced or durations were typed wrong. Walks the lessons by id, about 18 s per call; the page
 * calls again with `cursor` until `done`. A duration is changed only when VdoCipher answers.
 */
export async function refreshAllVideoDurations(user: AuthUser, cursor?: string | null, courseId?: string | null) {
  // A52: one course at a time (its instructor may run it too), or every course (admins)
  const oneCourse = courseId && isUuid(courseId) ? courseId : null;
  if (oneCourse) {
    const c = await prisma.course.findFirst({ where: { id: oneCourse, deletedAt: null }, select: { instructorId: true } });
    if (!c) throw Err.notFound("course not found");
    if (!canManage(user, c.instructorId)) throw Err.forbidden();
  } else if (user.role !== "admin" && !can(user, "courses.edit")) throw Err.forbidden();
  const base = {
    deletedAt: null,
    OR: [{ vdocipherVideoId: { not: null } }, { videoProvider: "vdocipher", videoUrl: { not: null } }],
    ...(oneCourse ? { section: { courseId: oneCourse, deletedAt: null } } : {}),
  };
  const after = cursor && isUuid(cursor) ? cursor : null;
  const [total, rows] = await Promise.all([
    prisma.lesson.count({ where: base }),
    prisma.lesson.findMany({
      where: { ...base, ...(after ? { id: { gt: after } } : {}) },
      select: { id: true, videoProvider: true, videoUrl: true, vdocipherVideoId: true, durationSeconds: true },
      orderBy: { id: "asc" },
      take: 120,
    }),
  ]);
  const until = Date.now() + 18_000;
  let checked = 0;
  let updated = 0;
  let failed = 0;
  let last = after;
  for (let i = 0; i < rows.length && Date.now() < until; i += 6) {
    const batch = rows.slice(i, i + 6);
    await Promise.all(
      batch.map(async (l) => {
        const videoId = lessonVideoId({ provider: l.videoProvider, url: l.videoUrl, id: l.vdocipherVideoId });
        const info = videoId ? await vdoCipherVideoInfo(videoId).catch(() => null) : null;
        checked++;
        if (!info || !(info.seconds > 0)) return void failed++;
        if (l.durationSeconds !== info.seconds) {
          await prisma.lesson.update({ where: { id: l.id }, data: { durationSeconds: info.seconds, updatedAt: now() } });
          updated++;
        }
      })
    );
    last = batch[batch.length - 1].id;
  }
  const done = !rows.length || (last === rows[rows.length - 1]?.id && rows.length < 120);
  const left = done ? 0 : await prisma.lesson.count({ where: { ...base, id: { gt: last ?? "" } } });
  return { checked, updated, failed, total, left, cursor: done ? null : last, done };
}

export async function updateLesson(
  user: AuthUser,
  lessonId: string,
  input: {
    title?: string;
    description?: string;
    content?: string;
    video_provider?: string;
    video_url?: string;
    attachments?: { name: string; url: string }[];
    sort_order?: number;
    vdocipher_video_id?: string | null;
    duration_seconds?: number | null;
    is_preview?: boolean;
    sub_section?: string | null;
  }
) {
  if (input.vdocipher_video_id && !/^[0-9a-f]{32}$/i.test(input.vdocipher_video_id.trim())) {
    throw Err.invalidInput("VdoCipher video id must be 32 hex characters");
  }
  const lesson = await prisma.lesson.findFirst({
    where: { id: lessonId, deletedAt: null },
    include: { section: { include: { course: true } } },
  });
  if (!lesson) throw Err.notFound("lesson not found");
  if (!canManage(user, lesson.section.course.instructorId)) throw Err.forbidden();
  const videoUrl =
    input.video_url === undefined ? undefined : cleanVideoUrl(input.video_provider ?? lesson.videoProvider, input.video_url);
  // A36: no duration typed → take the VdoCipher video's own length (empty field = automatic)
  let durationSeconds =
    input.duration_seconds === undefined ? undefined : input.duration_seconds == null ? null : Math.max(0, Math.round(input.duration_seconds));
  if (durationSeconds == null && (durationSeconds === null || lesson.durationSeconds == null)) {
    const videoId = lessonVideoId({
      provider: input.video_provider ?? lesson.videoProvider,
      url: videoUrl === undefined ? lesson.videoUrl : videoUrl,
      id: input.vdocipher_video_id === undefined ? lesson.vdocipherVideoId : input.vdocipher_video_id,
    });
    const info = videoId ? await vdoCipherVideoInfo(videoId) : null;
    if (info) durationSeconds = info.seconds;
  }
  const updated = await prisma.lesson.update({
    where: { id: lessonId },
    data: {
      title: input.title?.trim(),
      description: input.description,
      content: input.content,
      videoProvider: input.video_provider,
      videoUrl,
      attachmentsJson:
        input.attachments === undefined ? undefined : JSON.stringify(input.attachments),
      sortOrder: input.sort_order === undefined ? undefined : BigInt(input.sort_order),
      vdocipherVideoId:
        input.vdocipher_video_id === undefined ? undefined : input.vdocipher_video_id?.trim().toLowerCase() || null,
      durationSeconds,
      isPreview: input.is_preview === undefined ? undefined : !!input.is_preview,
      subSection: cleanSubSection(input.sub_section),
      updatedAt: now(),
    },
  });
  return mapLesson(updated);
}

export async function deleteLesson(user: AuthUser, lessonId: string) {
  const lesson = await prisma.lesson.findFirst({
    where: { id: lessonId, deletedAt: null },
    include: { section: { include: { course: true } } },
  });
  if (!lesson) throw Err.notFound("lesson not found");
  if (!canManage(user, lesson.section.course.instructorId)) throw Err.forbidden();
  const t = now();
  await prisma.$transaction([
    prisma.lesson.update({
      where: { id: lessonId },
      data: { deletedAt: t, updatedAt: t },
    }),
    // A6: the lesson's quizzes and assignments (with their attempts / submissions) stay in the topic;
    // its own files and links go with it
    prisma.quiz.updateMany({ where: { lessonId, deletedAt: null }, data: { lessonId: null, updatedAt: t } }),
    prisma.assignment.updateMany({ where: { lessonId, deletedAt: null }, data: { lessonId: null, updatedAt: t } }),
    prisma.courseResource.updateMany({ where: { lessonId, deletedAt: null }, data: { deletedAt: t, updatedAt: t } }),
  ]);
}

/**
 * Public category list for the marketing pages: real migrated categories that have at least
 * one published course (counted through course_category_links, like WordPress did).
 */
export async function publicCategories() {
  const rows = await prisma.courseCategory.findMany({
    where: { deletedAt: null },
    select: {
      id: true,
      name: true,
      slug: true,
      sortOrder: true,
      _count: {
        select: { links: { where: { course: { status: "published", deletedAt: null } } } },
      },
    },
  });
  return rows
    .map((c) => ({
      id: c.id,
      name: decodeHtmlEntities(c.name),
      slug: c.slug,
      sort_order: Number(c.sortOrder),
      course_count: c._count.links,
    }))
    .filter((c) => c.course_count > 0)
    .sort((a, b) => b.course_count - a.course_count || a.name.localeCompare(b.name));
}
