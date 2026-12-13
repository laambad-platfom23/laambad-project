/** Lesson Q&A: students ask under a lesson, staff answer. (moved from misc.ts) */
import * as qaNotify from "./qa";
import { plain } from "@/lib/plain-text";
import { prisma, newId, now } from "@/lib/db";
import { ApiError, Err } from "@/lib/api/errors";
import { findBestEnrollment, hasCourseAccess } from "@/server/enrollment-status";
import { ser } from "@/server/serialize";
import { isContentAdmin, type AuthUser } from "@/lib/auth/request";
import { assertUuid } from "@/lib/uuid";

/**
 * D1: lesson Q&A is for the members of the course: an enrolled student with access, the course's
 * instructor, or a content admin (admin, editor). Returns the course id and whether the user is staff.
 */
async function requireLessonMember(user: AuthUser, lessonId: string) {
  assertUuid(lessonId, "lesson not found");
  const lesson = await prisma.lesson.findFirst({
    where: { id: lessonId, deletedAt: null },
    select: { section: { select: { course: { select: { id: true, instructorId: true } } } } },
  });
  if (!lesson) throw Err.notFound("lesson not found");
  const course = lesson.section.course;
  const staff = isContentAdmin(user) || course.instructorId === user.user_id;
  if (!staff) {
    const e = await findBestEnrollment(user.user_id, course.id);
    if (!e || !hasCourseAccess(e)) throw new ApiError(403, "forbidden", "Enroll in the course to see and ask questions.");
  }
  return { courseId: course.id, staff };
}

export const QA_PAGE_SIZE = 20;
export const QA_MAX_PAGE_SIZE = 50;

/** One page of a lesson's questions, newest first, with the total. */
export async function listLessonQuestions(user: AuthUser, lessonId: string, opts: { page?: number; pageSize?: number } = {}) {
  const { courseId } = await requireLessonMember(user, lessonId);
  const page = Math.max(1, Math.floor(Number(opts.page) || 1));
  const pageSize = Math.min(QA_MAX_PAGE_SIZE, Math.max(1, Math.floor(Number(opts.pageSize) || QA_PAGE_SIZE)));
  // G9: migrated Tutor Q&A threads are course-level (lesson_id null, course_id set), so a lesson page
  // shows its own questions plus the course-level ones of the same course, in the same pages.
  const where = { deletedAt: null, OR: [{ lessonId }, { lessonId: null, courseId }] };
  const [total, rows] = await Promise.all([
    prisma.lessonQuestion.count({ where }),
    prisma.lessonQuestion.findMany({
      where,
      include: {
        author: { select: { id: true, name: true } },
        answerer: { select: { id: true, name: true } },
      },
      orderBy: [{ createdAt: "desc" }, { id: "desc" }],
      skip: (page - 1) * pageSize,
      take: pageSize,
    }),
  ]);
  const data = ser(
    rows.map((q) => ({
      id: q.id,
      lesson_id: q.lessonId,
      course_id: q.courseId,
      is_course_level: q.lessonId == null,
      // migrated Tutor Q&A is WordPress HTML: shown as plain text
      body: plain(q.body),
      // field names used by the lesson Q&A panel (LessonQuestion in services/api/lesson-qa.ts)
      author_name: q.author?.name ?? "Student",
      answer: q.answerBody ? plain(q.answerBody) : q.answerBody,
      answerer_name: q.answerer?.name ?? null,
      answered_at: q.answeredAt?.toISOString() ?? null,
      created_at: q.createdAt?.toISOString(),
    }))
  );
  return { data, total, page, page_size: pageSize };
}

export const QA_MAX_BODY = 5000;

export async function createLessonQuestion(
  user: AuthUser,
  lessonId: string,
  body: unknown
) {
  const { courseId, staff } = await requireLessonMember(user, lessonId);
  const text = String(body ?? "").trim();
  if (!text) throw Err.invalidInput("question required");
  if (text.length > QA_MAX_BODY) throw Err.invalidInput(`the question is too long (${QA_MAX_BODY} characters at most)`);
  const t = now();
  const row = await prisma.lessonQuestion.create({
    data: {
      id: newId(),
      lessonId,
      courseId,
      authorId: user.user_id,
      body: text,
      createdAt: t,
      updatedAt: t,
    },
  });
  // A25: tell the instructor (in-app, e-mail, WhatsApp)
  if (!staff) await qaNotify.questionAsked(row.id).catch(() => undefined);
  return ser({ id: row.id, body: row.body, lesson_id: row.lessonId });
}

export async function answerLessonQuestion(
  user: AuthUser,
  questionId: string,
  answerBody: string
) {
  const text = (answerBody ?? "").trim();
  if (!text) throw Err.invalidInput("answer required");
  const q = await prisma.lessonQuestion.findFirst({
    where: { id: questionId, deletedAt: null },
    select: { courseId: true, lesson: { select: { section: { select: { course: { select: { instructorId: true } } } } } } },
  });
  if (!q) throw Err.notFound("question not found");
  // only an admin or the course's instructor may publish an answer
  let instructorId = q.lesson?.section.course.instructorId ?? null;
  if (!instructorId && q.courseId) {
    instructorId = (await prisma.course.findFirst({ where: { id: q.courseId }, select: { instructorId: true } }))?.instructorId ?? null;
  }
  if (user.role !== "admin" && instructorId !== user.user_id) throw Err.forbidden();
  await prisma.lessonQuestion.update({
    where: { id: questionId },
    data: {
      answerBody: text,
      answererId: user.user_id,
      answeredAt: now(),
      updatedAt: now(),
    },
  });
  // A25: tell the student
  await qaNotify.questionAnswered(questionId).catch(() => undefined);
  return { ok: true };
}
