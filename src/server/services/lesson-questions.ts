/** Lesson Q&A: students ask under a lesson, staff answer. (moved from misc.ts) */
import * as qaNotify from "./qa";
import { plain } from "@/lib/plain-text";
import { prisma, newId, now } from "@/lib/db";
import { Err } from "@/lib/api/errors";
import { findBestEnrollment, hasCourseAccess } from "@/server/enrollment-status";
import { ser } from "@/server/serialize";
import type { AuthUser } from "@/lib/auth/request";

export async function listLessonQuestions(lessonId: string) {
  // G9: migrated Tutor Q&A threads are course-level (lesson_id null, course_id set), so a lesson page
  // shows its own questions plus the course-level ones of the same course.
  const lesson = await prisma.lesson.findFirst({
    where: { id: lessonId },
    select: { section: { select: { courseId: true } } },
  });
  const courseId = lesson?.section.courseId;
  const rows = await prisma.lessonQuestion.findMany({
    where: {
      deletedAt: null,
      OR: [{ lessonId }, ...(courseId ? [{ lessonId: null, courseId }] : [])],
    },
    include: {
      author: { select: { id: true, name: true } },
      answerer: { select: { id: true, name: true } },
    },
    orderBy: { createdAt: "desc" },
  });
  return ser(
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
}

export async function createLessonQuestion(
  user: AuthUser,
  lessonId: string,
  body: string
) {
  const t = now();
  const lesson = await prisma.lesson.findFirst({
    where: { id: lessonId, deletedAt: null },
    select: { section: { select: { courseId: true } } },
  });
  if (!lesson) throw Err.notFound("lesson not found");
  const text = (body ?? "").trim();
  if (!text) throw Err.invalidInput("question required");
  // students must have access to the course; staff may always post
  if (user.role !== "admin" && user.role !== "instructor") {
    const e = await findBestEnrollment(user.user_id, lesson.section.courseId);
    if (!e || !hasCourseAccess(e)) throw Err.forbidden();
  }
  const row = await prisma.lessonQuestion.create({
    data: {
      id: newId(),
      lessonId,
      courseId: lesson.section.courseId,
      authorId: user.user_id,
      body: text,
      createdAt: t,
      updatedAt: t,
    },
  });
  // A25: tell the instructor (in-app, e-mail, WhatsApp)
  if (user.role !== "admin" && user.role !== "instructor") await qaNotify.questionAsked(row.id).catch(() => undefined);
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
