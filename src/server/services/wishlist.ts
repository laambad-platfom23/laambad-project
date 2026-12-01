/**
 * A25 — Wishlist: a student saves courses for later (one row per user + course).
 */
import { prisma } from "@/lib/db";
import { Err } from "@/lib/api/errors";
import type { AuthUser } from "@/lib/auth/request";
import { assertUuid } from "@/lib/uuid";
import { mapCourseList } from "./courses";

/** the saved course ids (for the heart buttons) */
export async function ids(user: AuthUser) {
  const rows = await prisma.wishlist.findMany({ where: { userId: user.user_id }, select: { courseId: true } });
  return { data: rows.map((r) => r.courseId) };
}

/** the saved courses, newest first, as catalog cards */
export async function list(user: AuthUser) {
  const saved = await prisma.wishlist.findMany({ where: { userId: user.user_id }, orderBy: { createdAt: "desc" }, take: 200 });
  if (!saved.length) return { data: [] };
  const rows = await prisma.course.findMany({
    where: { id: { in: saved.map((s) => s.courseId) }, deletedAt: null, status: "published" },
    include: { instructor: { select: { id: true, name: true, email: true, avatarUrl: true } }, category: true },
  });
  const mapped = await mapCourseList(rows);
  const byId = new Map(mapped.map((c) => [String((c as { id: string }).id), c]));
  const enrolled = new Set(
    (
      await prisma.enrollment.findMany({
        where: { userId: user.user_id, courseId: { in: rows.map((r) => r.id) }, deletedAt: null, status: { in: ["active", "completed"] } },
        select: { courseId: true },
      })
    ).map((e) => e.courseId)
  );
  return {
    data: saved
      .filter((s) => byId.has(s.courseId))
      .map((s) => {
        const c = byId.get(s.courseId) as Record<string, unknown>;
        const { instructor, ...rest } = c as { instructor?: Record<string, unknown> };
        const { email: _email, ...publicInstructor } = instructor ?? {};
        void _email;
        return { ...rest, instructor: instructor ? publicInstructor : undefined, saved_at: s.createdAt.toISOString(), is_enrolled: enrolled.has(s.courseId) };
      }),
  };
}

export async function add(user: AuthUser, courseId: unknown) {
  const id = String(courseId ?? "");
  assertUuid(id, "course not found");
  const course = await prisma.course.findFirst({ where: { id, deletedAt: null, status: "published" }, select: { id: true } });
  if (!course) throw Err.notFound("course not found");
  const count = await prisma.wishlist.count({ where: { userId: user.user_id } });
  if (count >= 200) throw Err.invalidInput("your wishlist is full (200 courses)");
  await prisma.wishlist.upsert({
    where: { userId_courseId: { userId: user.user_id, courseId: id } },
    create: { userId: user.user_id, courseId: id },
    update: {},
  });
  return { ok: true, saved: true };
}

export async function remove(user: AuthUser, courseId: string) {
  assertUuid(courseId, "course not found");
  await prisma.wishlist.deleteMany({ where: { userId: user.user_id, courseId } });
  return { ok: true, saved: false };
}
