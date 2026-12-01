/**
 * A25 — Lesson comments: the students of a course discuss one lesson (separate from Q&A, which goes to the
 * instructor). Replies are one level deep. The author, the course's instructor and admins can remove a
 * comment; the author of a comment is told when someone replies.
 */
import { prisma, newId, now } from "@/lib/db";
import { ApiError, Err } from "@/lib/api/errors";
import type { AuthUser } from "@/lib/auth/request";
import { assertUuid } from "@/lib/uuid";
import { findBestEnrollment, hasCourseAccess } from "@/server/enrollment-status";
import { userPhotoUrl } from "@/server/legacy-uploads";
import { notify } from "@/server/notify";
import { decodeHtmlEntities } from "@/lib/html-entities";

async function lessonCtx(user: AuthUser, lessonId: string) {
  assertUuid(lessonId, "lesson not found");
  const lesson = await prisma.lesson.findFirst({
    where: { id: lessonId, deletedAt: null },
    select: { id: true, title: true, section: { select: { course: { select: { id: true, slug: true, title: true, instructorId: true } } } } },
  });
  if (!lesson) throw Err.notFound("lesson not found");
  const course = lesson.section.course;
  const staff = user.role === "admin" || course.instructorId === user.user_id;
  if (!staff) {
    const e = await findBestEnrollment(user.user_id, course.id);
    if (!e || !hasCourseAccess(e)) throw new ApiError(403, "forbidden", "Enroll in the course to join the discussion.");
  }
  return { lesson, course, staff };
}

export async function list(user: AuthUser, lessonId: string) {
  const { course, staff } = await lessonCtx(user, lessonId);
  const rows = await prisma.lessonComment.findMany({
    where: { lessonId, deletedAt: null },
    orderBy: { createdAt: "asc" },
    take: 500,
  });
  const people = await prisma.user.findMany({
    where: { id: { in: [...new Set(rows.map((r) => r.userId))] } },
    select: { id: true, name: true, avatarUrl: true },
  });
  const who = new Map(people.map((p) => [p.id, p]));
  const view = (r: (typeof rows)[number]) => {
    const p = who.get(r.userId);
    return {
      id: r.id,
      parent_id: r.parentId,
      body: r.body,
      author_id: r.userId,
      author_name: p?.name ?? "Student",
      author_avatar_url: p ? userPhotoUrl(p.id, p.avatarUrl) : null,
      is_instructor: r.userId === course.instructorId,
      mine: r.userId === user.user_id,
      can_delete: staff || r.userId === user.user_id,
      created_at: r.createdAt.toISOString(),
    };
  };
  const top = rows.filter((r) => !r.parentId).reverse(); // newest thread first
  return {
    data: top.map((r) => ({ ...view(r), replies: rows.filter((x) => x.parentId === r.id).map(view) })),
    total: rows.length,
  };
}

export async function create(user: AuthUser, lessonId: string, input: { body?: unknown; parent_id?: unknown }) {
  const { lesson, course } = await lessonCtx(user, lessonId);
  const body = String(input.body ?? "").trim();
  if (!body) throw Err.invalidInput("write a comment");
  if (body.length > 3000) throw Err.invalidInput("the comment is too long (3000 characters at most)");
  let parent: { id: string; userId: string } | null = null;
  if (input.parent_id) {
    const pid = String(input.parent_id);
    assertUuid(pid, "comment not found");
    const p = await prisma.lessonComment.findFirst({ where: { id: pid, lessonId, deletedAt: null }, select: { id: true, userId: true, parentId: true } });
    if (!p) throw Err.notFound("comment not found");
    // replies stay one level deep: a reply to a reply joins the same thread
    parent = p.parentId ? await prisma.lessonComment.findFirst({ where: { id: p.parentId }, select: { id: true, userId: true } }) : p;
    if (!parent) throw Err.notFound("comment not found");
  }
  // a little flood guard: 10 comments a minute
  const recent = await prisma.lessonComment.count({ where: { userId: user.user_id, createdAt: { gte: new Date(Date.now() - 60_000) } } });
  if (recent >= 10) throw Err.invalidInput("slow down a little — try again in a minute");
  const t = now();
  const id = newId();
  await prisma.lessonComment.create({
    data: { id, lessonId, courseId: course.id, userId: user.user_id, parentId: parent?.id ?? null, body, createdAt: t, updatedAt: t },
  });
  if (parent && parent.userId !== user.user_id) {
    notify({
      userId: parent.userId,
      kind: "lesson_comment_reply",
      ref: id,
      title: `New reply on "${decodeHtmlEntities(lesson.title)}"`,
      body: body.length > 200 ? `${body.slice(0, 197)}…` : body,
      link: `/learn/${encodeURIComponent(course.slug)}?lesson=${lesson.id}&tab=comments`,
    });
  }
  return { ok: true, id };
}

export async function remove(user: AuthUser, id: string) {
  assertUuid(id, "comment not found");
  const c = await prisma.lessonComment.findFirst({ where: { id, deletedAt: null }, select: { id: true, userId: true, courseId: true } });
  if (!c) throw Err.notFound("comment not found");
  if (c.userId !== user.user_id && user.role !== "admin") {
    const course = await prisma.course.findFirst({ where: { id: c.courseId }, select: { instructorId: true } });
    if (course?.instructorId !== user.user_id) throw Err.forbidden();
  }
  const t = now();
  await prisma.lessonComment.updateMany({ where: { OR: [{ id }, { parentId: id }], deletedAt: null }, data: { deletedAt: t, updatedAt: t } });
  return { ok: true };
}
