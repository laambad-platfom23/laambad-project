/**
 * A25 — Instructor public profile: cover, photo, headline, biography, qualifications, published courses,
 * ratings (approved reviews of those courses) and students. The instructor edits it in Settings.
 */
import { prisma, now } from "@/lib/db";
import { Err } from "@/lib/api/errors";
import type { AuthUser } from "@/lib/auth/request";
import { assertUuid } from "@/lib/uuid";
import { decodeHtmlEntities } from "@/lib/html-entities";
import { userPhotoUrl } from "@/server/legacy-uploads";
import { mapCourseList } from "./courses";

const lines = (s: string | null) =>
  String(s ?? "")
    .split(/\r?\n/)
    .map((x) => x.replace(/^[-•*]\s*/, "").trim())
    .filter(Boolean)
    .slice(0, 20);

export async function publicInstructor(id: string) {
  assertUuid(id, "instructor not found");
  const u = await prisma.user.findFirst({
    where: { id, deletedAt: null, isActive: true, coursesInstructed: { some: { status: "published", deletedAt: null } } },
    select: { id: true, name: true, avatarUrl: true, headline: true, bio: true, qualifications: true, coverUrl: true },
  });
  if (!u) throw Err.notFound("instructor not found");
  const rows = await prisma.course.findMany({
    where: { instructorId: id, deletedAt: null, status: "published" },
    include: { instructor: { select: { id: true, name: true, email: true, avatarUrl: true } }, category: true },
    orderBy: { createdAt: "desc" },
    take: 100,
  });
  const [mapped, rating, students] = await Promise.all([
    mapCourseList(rows),
    prisma.courseReview.aggregate({
      where: { deletedAt: null, isApproved: true, course: { instructorId: id, deletedAt: null, status: "published" } },
      _avg: { rating: true },
      _count: { _all: true },
    }),
    prisma.$queryRaw<{ n: number }[]>`
      SELECT count(DISTINCT e.user_id)::int AS n FROM enrollments e
      JOIN courses c ON c.id = e.course_id JOIN users su ON su.id = e.user_id JOIN roles r ON r.id = su.role_id
      WHERE c.instructor_id = ${id}::uuid AND c.status = 'published' AND c.deleted_at IS NULL AND e.deleted_at IS NULL
        AND lower(e.status) IN ('active', 'completed') AND lower(e.payment_status) IN ('paid', 'not_required', 'free')
        AND r.slug = 'user' AND e.user_id <> c.instructor_id`,
  ]);
  const courses = mapped.map((c) => {
    const { instructor, ...rest } = c as { instructor?: Record<string, unknown> };
    const { email: _e, ...pub } = instructor ?? {};
    void _e;
    return { ...rest, instructor: instructor ? pub : undefined };
  });
  return {
    id: u.id,
    name: decodeHtmlEntities(u.name),
    avatar_url: userPhotoUrl(u.id, u.avatarUrl),
    cover_url: u.coverUrl,
    headline: u.headline,
    bio: u.bio,
    qualifications: lines(u.qualifications),
    rating: { average: Math.round(Number(rating._avg.rating ?? 0) * 10) / 10, count: rating._count._all },
    student_count: Number(students[0]?.n ?? 0),
    course_count: courses.length,
    courses,
  };
}

export async function myProfile(user: AuthUser) {
  const u = await prisma.user.findFirst({
    where: { id: user.user_id, deletedAt: null },
    select: { headline: true, bio: true, qualifications: true, coverUrl: true },
  });
  if (!u) throw Err.notFound("user not found");
  return { headline: u.headline ?? "", bio: u.bio ?? "", qualifications: u.qualifications ?? "", cover_url: u.coverUrl ?? "" };
}

export async function saveMyProfile(user: AuthUser, input: { headline?: unknown; bio?: unknown; qualifications?: unknown; cover_url?: unknown }) {
  if (user.role !== "instructor" && user.role !== "admin") throw Err.forbidden();
  const text = (v: unknown, max: number, label: string) => {
    if (v === undefined) return undefined;
    const s = String(v ?? "").trim();
    if (s.length > max) throw Err.invalidInput(`${label} is too long (${max} characters at most)`);
    return s || null;
  };
  let cover: string | null | undefined;
  if (input.cover_url !== undefined) {
    cover = String(input.cover_url ?? "").trim() || null;
    if (cover && (!/^(https:\/\/|\/)\S+$/i.test(cover) || cover.length > 1000)) throw Err.invalidInput("the cover must be an uploaded image");
  }
  await prisma.user.update({
    where: { id: user.user_id },
    data: {
      headline: text(input.headline, 160, "The headline"),
      bio: text(input.bio, 5000, "The biography"),
      qualifications: text(input.qualifications, 3000, "The qualifications"),
      coverUrl: cover,
      updatedAt: now(),
    },
  });
  return myProfile(user);
}
