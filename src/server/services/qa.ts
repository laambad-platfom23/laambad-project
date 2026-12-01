/**
 * A25 — Q&A management: an instructor sees the lesson questions of all their courses on one page
 * (admins: every course), answers them there, and is told (in-app, e-mail, WhatsApp) when a student asks.
 * The student is told when the answer is written.
 */
import { Prisma } from "@prisma/client";
import { prisma } from "@/lib/db";
import { Err } from "@/lib/api/errors";
import type { AuthUser } from "@/lib/auth/request";
import { plain } from "@/lib/plain-text";
import { decodeHtmlEntities } from "@/lib/html-entities";
import { notify } from "@/server/notify";

const UUID = /^[0-9a-f-]{36}$/i;

export async function staffQuestions(user: AuthUser, opts: { status?: string | null; course?: string | null; q?: string | null; page: number }) {
  if (user.role !== "admin" && user.role !== "instructor") throw Err.forbidden();
  const size = 15;
  const page = Math.max(1, opts.page || 1);
  const parts: Prisma.Sql[] = [Prisma.sql`q.deleted_at IS NULL`, Prisma.sql`c.deleted_at IS NULL`];
  if (user.role !== "admin") parts.push(Prisma.sql`c.instructor_id = ${user.user_id}::uuid`);
  if (opts.course && UUID.test(opts.course)) parts.push(Prisma.sql`c.id = ${opts.course}::uuid`);
  const status = opts.status === "answered" || opts.status === "all" ? opts.status : "open";
  const text = String(opts.q ?? "").trim().slice(0, 100);
  if (text) {
    const like = `%${text.replace(/[\\%_]/g, (m) => `\\${m}`)}%`;
    parts.push(Prisma.sql`(q.body ILIKE ${like} OR u.name ILIKE ${like} OR c.title ILIKE ${like})`);
  }
  const base = Prisma.sql`
    FROM lesson_questions q
    JOIN courses c ON c.id = q.course_id
    JOIN users u ON u.id = q.author_id
    LEFT JOIN lessons l ON l.id = q.lesson_id
    WHERE ${Prisma.join(parts, " AND ")}`;
  const statusSql =
    status === "open" ? Prisma.sql`AND q.answered_at IS NULL` : status === "answered" ? Prisma.sql`AND q.answered_at IS NOT NULL` : Prisma.empty;
  const [rows, counts, courses] = await Promise.all([
    prisma.$queryRaw<
      {
        id: string;
        body: string;
        answer_body: string | null;
        answered_at: Date | null;
        created_at: Date | null;
        author_name: string;
        course_id: string;
        course_title: string;
        course_slug: string;
        lesson_id: string | null;
        lesson_title: string | null;
      }[]
    >`SELECT q.id, q.body, q.answer_body, q.answered_at, q.created_at, u.name AS author_name, c.id AS course_id, c.title AS course_title,
             c.slug AS course_slug, l.id AS lesson_id, l.title AS lesson_title
      ${base} ${statusSql}
      ORDER BY (q.answered_at IS NULL) DESC, q.created_at DESC NULLS LAST
      LIMIT ${size} OFFSET ${(page - 1) * size}`,
    prisma.$queryRaw<{ open: number; answered: number }[]>`
      SELECT count(*) FILTER (WHERE q.answered_at IS NULL)::int AS open, count(*) FILTER (WHERE q.answered_at IS NOT NULL)::int AS answered ${base}`,
    prisma.course.findMany({
      where: { deletedAt: null, ...(user.role === "admin" ? {} : { instructorId: user.user_id }), questions: { some: { deletedAt: null } } },
      select: { id: true, title: true },
      orderBy: { title: "asc" },
      take: 300,
    }),
  ]);
  const c = counts[0] ?? { open: 0, answered: 0 };
  return {
    data: rows.map((r) => ({
      id: r.id,
      body: plain(r.body),
      answer: r.answer_body ? plain(r.answer_body) : null,
      answered_at: r.answered_at?.toISOString() ?? null,
      created_at: r.created_at?.toISOString() ?? null,
      author_name: r.author_name,
      course: { id: r.course_id, title: decodeHtmlEntities(r.course_title), slug: r.course_slug },
      lesson: r.lesson_id ? { id: r.lesson_id, title: decodeHtmlEntities(r.lesson_title ?? "") } : null,
      link: `/learn/${encodeURIComponent(r.course_slug)}${r.lesson_id ? `?lesson=${r.lesson_id}&tab=qa` : ""}`,
    })),
    counts: { open: c.open, answered: c.answered, all: c.open + c.answered },
    total: status === "open" ? c.open : status === "answered" ? c.answered : c.open + c.answered,
    page,
    page_size: size,
    courses: courses.map((x) => ({ id: x.id, title: decodeHtmlEntities(x.title) })),
  };
}

/** sidebar badge: open questions of my courses */
export async function openCount(user: AuthUser) {
  if (user.role !== "admin" && user.role !== "instructor") return { count: 0 };
  const count = await prisma.lessonQuestion.count({
    where: { deletedAt: null, answeredAt: null, course: { deletedAt: null, ...(user.role === "admin" ? {} : { instructorId: user.user_id }) } },
  });
  return { count };
}

/** after a student asks: tell the course's instructor */
export async function questionAsked(questionId: string) {
  const q = await prisma.lessonQuestion.findFirst({
    where: { id: questionId },
    select: {
      id: true,
      body: true,
      authorId: true,
      lessonId: true,
      author: { select: { name: true } },
      lesson: { select: { title: true } },
      course: { select: { slug: true, title: true, instructorId: true } },
    },
  });
  if (!q?.course || q.course.instructorId === q.authorId) return;
  const text = plain(q.body);
  notify({
    userId: q.course.instructorId,
    kind: "qa_question",
    ref: q.id,
    title: `New question in ${decodeHtmlEntities(q.course.title)}`,
    body: `${q.author.name}${q.lesson ? ` (${decodeHtmlEntities(q.lesson.title)})` : ""}: ${text.length > 220 ? `${text.slice(0, 217)}…` : text}`,
    link: "/dashboard/questions",
    email: {
      subject: `New question from ${q.author.name}`,
      lines: [`${q.author.name} asked a question in "${decodeHtmlEntities(q.course.title)}":`, text.slice(0, 1000), "Answer it from your Q&A page."],
      cta: "Answer the question",
    },
  });
}

/** after the instructor answers: tell the student */
export async function questionAnswered(questionId: string) {
  const q = await prisma.lessonQuestion.findFirst({
    where: { id: questionId },
    select: { id: true, authorId: true, answererId: true, answerBody: true, lessonId: true, lesson: { select: { title: true } }, course: { select: { slug: true, title: true } } },
  });
  if (!q?.course || !q.answerBody || q.answererId === q.authorId) return;
  const answer = plain(q.answerBody);
  const link = `/learn/${encodeURIComponent(q.course.slug)}${q.lessonId ? `?lesson=${q.lessonId}&tab=qa` : ""}`;
  notify({
    userId: q.authorId,
    kind: "qa_answered",
    ref: `${q.id}:${answer.length}`,
    title: `Your question was answered — ${decodeHtmlEntities(q.course.title)}`,
    body: answer.length > 220 ? `${answer.slice(0, 217)}…` : answer,
    link,
    email: {
      subject: "Your question was answered",
      lines: [`The instructor answered your question${q.lesson ? ` on "${decodeHtmlEntities(q.lesson.title)}"` : ""}:`, answer.slice(0, 1500)],
      cta: "See the answer",
    },
  });
}
