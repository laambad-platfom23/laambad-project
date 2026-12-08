/**
 * Phase 2 (batch 6): what an instructor sees — only the students and the quiz attempts of THEIR courses.
 * Admins get the same pages for every course.
 */
import type { Prisma } from "@prisma/client";
import { prisma } from "@/lib/db";
import { Err } from "@/lib/api/errors";
import type { AuthUser } from "@/lib/auth/request";
import { userPhotoUrl } from "@/server/legacy-uploads";
import { decodeHtmlEntities } from "@/lib/html-entities";
import { isUuid } from "@/lib/uuid";
import { enrollmentCount, enrollmentsByMonth, learnerCount } from "@/server/audience";
import { DONE, syncEarnings } from "@/server/services/earnings";
import { apiEnrollmentStatus, apiPaymentStatus } from "@/server/enrollment-status";

function requireStaff(user: AuthUser) {
  if (user.role !== "admin" && user.role !== "instructor") throw Err.forbidden();
}
/** the courses this person teaches (admins: every course) */
const myCourses = (user: AuthUser): Prisma.CourseWhereInput => ({
  deletedAt: null,
  ...(user.role === "admin" ? {} : { instructorId: user.user_id }),
});
const paging = (page: number, pageSize: number) => {
  const p = Math.max(1, Math.floor(page) || 1);
  const size = Math.min(50, Math.max(1, Math.floor(pageSize) || 12));
  return { page: p, size, skip: (p - 1) * size };
};
const userSearch = (q: string): Prisma.UserWhereInput => ({
  OR: [{ name: { contains: q, mode: "insensitive" } }, { email: { contains: q, mode: "insensitive" } }],
});

async function courseOptions(user: AuthUser) {
  const rows = await prisma.course.findMany({ where: myCourses(user), select: { id: true, title: true }, orderBy: { title: "asc" }, take: 500 });
  return rows.map((c) => ({ id: c.id, title: decodeHtmlEntities(c.title) }));
}

// ───────────────────────── My students ─────────────────────────

/** One row per enrollment in my courses: the student, the course, progress and last activity. Newest first. */
export async function staffStudents(user: AuthUser, opts: { course?: string | null; q?: string | null; page: number; pageSize: number }) {
  requireStaff(user);
  const { page, size, skip } = paging(opts.page, opts.pageSize);
  const courseId = opts.course && isUuid(opts.course) ? opts.course : null;
  const q = (opts.q ?? "").trim().slice(0, 100);
  const where: Prisma.EnrollmentWhereInput = {
    deletedAt: null,
    course: myCourses(user),
    ...(courseId ? { courseId } : {}),
    ...(q ? { user: userSearch(q) } : {}),
  };
  // A45: "students" = the same rule as everywhere (open enrollment, student account) — server/audience.ts
  const distinctSql = (user.role === "admin" ? learnerCount() : learnerCount({ instructorId: user.user_id })).then((n) => [{ n }]);
  const [total, rows, distinct, courses] = await Promise.all([
    prisma.enrollment.count({ where }),
    prisma.enrollment.findMany({
      where,
      orderBy: { enrolledAt: "desc" },
      skip,
      take: size,
      select: {
        id: true,
        userId: true,
        courseId: true,
        status: true,
        paymentStatus: true,
        enrolledAt: true,
        completedAt: true,
        user: { select: { id: true, name: true, email: true, avatarUrl: true } },
        course: { select: { id: true, title: true, slug: true } },
      },
    }),
    distinctSql,
    courseOptions(user),
  ]);

  // progress of this page: completed lessons / lessons of the course, and the last lesson finished
  const courseIds = [...new Set(rows.map((r) => r.courseId))];
  const userIds = [...new Set(rows.map((r) => r.userId))];
  const lessons = courseIds.length
    ? await prisma.lesson.findMany({
        where: { deletedAt: null, section: { deletedAt: null, courseId: { in: courseIds } } },
        select: { id: true, section: { select: { courseId: true } } },
      })
    : [];
  const courseOf = new Map(lessons.map((l) => [l.id, l.section.courseId]));
  const totalBy = new Map<string, number>();
  for (const l of lessons) totalBy.set(l.section.courseId, (totalBy.get(l.section.courseId) ?? 0) + 1);
  const done = userIds.length && lessons.length
    ? await prisma.lessonProgress.findMany({
        where: { userId: { in: userIds }, completed: true, deletedAt: null, lessonId: { in: lessons.map((l) => l.id) } },
        select: { userId: true, lessonId: true, completedAt: true, updatedAt: true },
      })
    : [];
  const doneBy = new Map<string, { n: number; last: Date | null }>();
  for (const d of done) {
    const key = `${d.userId}|${courseOf.get(d.lessonId)}`;
    const cur = doneBy.get(key) ?? { n: 0, last: null };
    cur.n += 1;
    const t = d.completedAt ?? d.updatedAt;
    if (t && (!cur.last || t > cur.last)) cur.last = t;
    doneBy.set(key, cur);
  }

  return {
    data: rows.map((r) => {
      const total = totalBy.get(r.courseId) ?? 0;
      const d = doneBy.get(`${r.userId}|${r.courseId}`);
      const completed = Math.min(total, d?.n ?? 0);
      return {
        enrollment_id: r.id,
        student: { id: r.user.id, name: r.user.name, email: r.user.email, avatar_url: userPhotoUrl(r.user.id, r.user.avatarUrl) },
        course: { id: r.course.id, title: decodeHtmlEntities(r.course.title), slug: r.course.slug },
        status: apiEnrollmentStatus(r),
        payment_status: apiPaymentStatus(r),
        enrolled_at: r.enrolledAt.toISOString(),
        completed_at: r.completedAt?.toISOString() ?? null,
        total_lessons: total,
        completed_lessons: completed,
        percent: total ? Math.round((completed / total) * 100) : 0,
        last_activity_at: d?.last?.toISOString() ?? null,
      };
    }),
    total,
    page,
    page_size: size,
    students: Number(distinct[0]?.n ?? 0),
    courses,
  };
}

// ───────────────────────── Quiz attempts ─────────────────────────

/** Every finished attempt on the quizzes of my courses, newest first, with filters and a small summary. */
export async function staffQuizAttempts(
  user: AuthUser,
  opts: { course?: string | null; quiz?: string | null; result?: string | null; q?: string | null; page: number; pageSize: number }
) {
  requireStaff(user);
  const { page, size, skip } = paging(opts.page, opts.pageSize);
  const courseId = opts.course && isUuid(opts.course) ? opts.course : null;
  const quizId = opts.quiz && isUuid(opts.quiz) ? opts.quiz : null;
  const q = (opts.q ?? "").trim().slice(0, 100);
  const where: Prisma.QuizAttemptWhereInput = {
    deletedAt: null,
    finishedAt: { not: null },
    quiz: { deletedAt: null, course: myCourses(user), ...(courseId ? { courseId } : {}), ...(quizId ? { id: quizId } : {}) },
    ...(opts.result === "passed" ? { passed: true } : opts.result === "failed" ? { passed: false } : {}),
    ...(q ? { user: userSearch(q) } : {}),
  };
  const [total, rows, passed, avg, quizzes, courses] = await Promise.all([
    prisma.quizAttempt.count({ where }),
    prisma.quizAttempt.findMany({
      where,
      orderBy: { finishedAt: "desc" },
      skip,
      take: size,
      select: {
        id: true,
        attemptNum: true,
        score: true,
        maxScore: true,
        percent: true,
        passed: true,
        finishedAt: true,
        totalQuestions: true,
        totalAnswered: true,
        legacyAttemptId: true,
        user: { select: { id: true, name: true, email: true, avatarUrl: true } },
        quiz: { select: { id: true, title: true, passPercent: true, course: { select: { id: true, title: true, slug: true } } } },
      },
    }),
    prisma.quizAttempt.count({ where: { ...where, passed: true } }),
    prisma.quizAttempt.aggregate({ where, _avg: { percent: true } }),
    prisma.quiz.findMany({
      where: { deletedAt: null, course: myCourses(user), ...(courseId ? { courseId } : {}) },
      select: { id: true, title: true },
      orderBy: { title: "asc" },
      take: 300,
    }),
    courseOptions(user),
  ]);
  return {
    data: rows.map((a) => ({
      id: a.id,
      student: { id: a.user.id, name: a.user.name, email: a.user.email, avatar_url: userPhotoUrl(a.user.id, a.user.avatarUrl) },
      quiz: { id: a.quiz.id, title: decodeHtmlEntities(a.quiz.title), pass_percent: Number(a.quiz.passPercent) },
      course: { id: a.quiz.course.id, title: decodeHtmlEntities(a.quiz.course.title), slug: a.quiz.course.slug },
      attempt: Number(a.attemptNum),
      score: Number(a.score),
      max_score: Number(a.maxScore),
      percent: Math.round(Number(a.percent) * 10) / 10,
      passed: a.passed,
      answered: a.totalAnswered,
      questions: a.totalQuestions,
      finished_at: a.finishedAt!.toISOString(),
      /** attempts from the old site only have the score (no answers) */
      migrated: a.legacyAttemptId != null,
    })),
    total,
    page,
    page_size: size,
    summary: {
      passed,
      failed: total - passed,
      average_percent: avg._avg.percent == null ? null : Math.round(Number(avg._avg.percent) * 10) / 10,
    },
    courses,
    quizzes: quizzes.map((x) => ({ id: x.id, title: decodeHtmlEntities(x.title) })),
  };
}

// ───────────────────────── the instructor's dashboard home ─────────────────────────

/** The KPI cards and charts of /dashboard, for the instructor's own courses only. */
export async function instructorStats(user: AuthUser) {
  const mine = { deletedAt: null, instructorId: user.user_id };
  const [learners, published, totalCourses, attempts, toGrade] = await Promise.all([
    // A21: learners = students with an open course of this instructor (server/audience.ts)
    // A47: the dashboard card "Enrollments" = every enrollment in my courses
    enrollmentCount({ instructorId: user.user_id }).then((n) => [{ n }]),
    prisma.course.count({ where: { ...mine, status: "published" } }),
    prisma.course.count({ where: mine }),
    prisma.quizAttempt.count({ where: { deletedAt: null, finishedAt: { not: null }, quiz: { deletedAt: null, course: mine } } }),
    prisma.submission.count({ where: { deletedAt: null, gradedAt: null, assignment: { deletedAt: null, course: mine } } }),
  ]);

  const now = new Date();
  // A45: open enrollments of students in my courses (same rule as the student counts)
  const months = await enrollmentsByMonth(7, user.user_id);
  const dayNames = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
  const weekly: { day: string; submissions: number; quiz_attempts: number }[] = [];
  for (let i = 6; i >= 0; i--) {
    const day = new Date(now);
    day.setHours(0, 0, 0, 0);
    day.setDate(day.getDate() - i);
    const next = new Date(day);
    next.setDate(next.getDate() + 1);
    const [submissions, quizAttempts] = await Promise.all([
      prisma.submission.count({ where: { deletedAt: null, submittedAt: { gte: day, lt: next }, assignment: { course: mine } } }),
      prisma.quizAttempt.count({ where: { deletedAt: null, finishedAt: { gte: day, lt: next }, quiz: { course: mine } } }),
    ]);
    weekly.push({ day: dayNames[day.getDay()], submissions, quiz_attempts: quizAttempts });
  }
  const a = months[months.length - 2]?.count ?? 0;
  const b = months[months.length - 1]?.count ?? 0;

  // A25: revenue (from the earnings ledger) and performance (rating, completion, quiz scores, open questions)
  await syncEarnings().catch(() => undefined);
  const monthStart = new Date(now.getFullYear(), now.getMonth(), 1);
  const [money, rating, completion, quiz, openQuestions, top] = await Promise.all([
    prisma.$queryRaw<{ sales: number; earned: number; month_sales: number; month_earned: number }[]>`
      SELECT coalesce(sum(grand_total), 0)::float AS sales, coalesce(sum(instructor_amount), 0)::float AS earned,
        coalesce(sum(grand_total) FILTER (WHERE created_at >= ${monthStart}), 0)::float AS month_sales,
        coalesce(sum(instructor_amount) FILTER (WHERE created_at >= ${monthStart}), 0)::float AS month_earned
      FROM instructor_earnings WHERE user_id = ${user.user_id}::uuid AND order_status = ANY(${DONE})`,
    prisma.courseReview.aggregate({ where: { deletedAt: null, isApproved: true, course: mine }, _avg: { rating: true }, _count: { _all: true } }),
    prisma.$queryRaw<{ total: number; done: number }[]>`
      SELECT count(*)::int AS total, count(*) FILTER (WHERE e.completed_at IS NOT NULL OR lower(e.status) = 'completed')::int AS done
      FROM enrollments e JOIN courses c ON c.id = e.course_id
      WHERE c.instructor_id = ${user.user_id}::uuid AND c.deleted_at IS NULL AND e.deleted_at IS NULL AND e.user_id <> c.instructor_id
        AND lower(e.status) IN ('active', 'completed') AND lower(e.payment_status) IN ('paid', 'not_required', 'free')`,
    prisma.quizAttempt.aggregate({ where: { deletedAt: null, finishedAt: { not: null }, quiz: { deletedAt: null, course: mine } }, _avg: { percent: true } }),
    prisma.lessonQuestion.count({ where: { deletedAt: null, answeredAt: null, course: mine } }),
    prisma.$queryRaw<{ id: string; title: string; slug: string; learners: number; sales: number }[]>`
      SELECT c.id, c.title, c.slug,
        -- A47: Enrollments of the course (every enrollment by a student account)
        (SELECT count(*)::int FROM enrollments e JOIN users u ON u.id = e.user_id
          WHERE e.course_id = c.id AND e.deleted_at IS NULL AND u.deleted_at IS NULL AND u.role_id IN (SELECT id FROM roles WHERE slug = 'user')) AS learners,
        (SELECT coalesce(sum(ie.grand_total), 0)::float FROM instructor_earnings ie WHERE ie.course_id = c.id AND ie.order_status = ANY(${DONE})) AS sales
      FROM courses c WHERE c.instructor_id = ${user.user_id}::uuid AND c.deleted_at IS NULL AND c.status = 'published'
      ORDER BY sales DESC, learners DESC LIMIT 5`,
  ]);
  const m = money[0] ?? { sales: 0, earned: 0, month_sales: 0, month_earned: 0 };
  const cmp = completion[0] ?? { total: 0, done: 0 };
  const r2 = (x: number) => Math.round(x * 100) / 100;
  return {
    scope: "instructor" as const,
    revenue: { sales: r2(m.sales), earned: r2(m.earned), month_sales: r2(m.month_sales), month_earned: r2(m.month_earned), currency: "USD" },
    performance: {
      rating: Math.round(Number(rating._avg.rating ?? 0) * 10) / 10,
      reviews: rating._count._all,
      completion_rate: cmp.total ? Math.round((1000 * cmp.done) / cmp.total) / 10 : 0,
      completed: cmp.done,
      enrollments: cmp.total,
      avg_quiz_score: Math.round(Number(quiz._avg.percent ?? 0) * 10) / 10,
      open_questions: openQuestions,
    },
    top_courses: top.map((t) => ({ id: t.id, title: decodeHtmlEntities(t.title), slug: t.slug, learners: t.learners, sales: r2(t.sales) })),
    counts: {
      learners: Number(learners[0]?.n ?? 0),
      programmes: published,
      courses_total: totalCourses,
      quiz_attempts: attempts,
      to_grade: toGrade,
    },
    enrollment_trend: months,
    weekly_activity: weekly,
    learners_mom_pct: a === 0 ? (b > 0 ? 100 : 0) : ((b - a) / a) * 100,
  };
}

/**
 * A68 GET staff/students/:enrollmentId — one student in one of my courses: every lesson (watched % / done),
 * the quizzes (attempts, best score, passed), the assignments (submitted, grade) and how active they are
 * (learning days of the last 30 days). Instructors: only their own courses; admins: any course.
 */
export async function staffStudentDetail(user: AuthUser, enrollmentId: string) {
  requireStaff(user);
  if (!isUuid(enrollmentId)) throw Err.notFound("enrollment not found");
  const e = await prisma.enrollment.findFirst({
    where: { id: enrollmentId, deletedAt: null, course: myCourses(user) },
    select: {
      id: true,
      userId: true,
      courseId: true,
      status: true,
      paymentStatus: true,
      enrolledAt: true,
      completedAt: true,
      user: { select: { id: true, name: true, email: true, avatarUrl: true, phone: true } },
      course: { select: { id: true, title: true, slug: true } },
    },
  });
  if (!e) throw Err.notFound("enrollment not found");

  const since = new Date(Date.now() - 29 * 86_400_000);
  since.setUTCHours(0, 0, 0, 0);
  const [sections, quizzes, assignments, days] = await Promise.all([
    prisma.section.findMany({
      where: { courseId: e.courseId, deletedAt: null },
      orderBy: { sortOrder: "asc" },
      select: {
        id: true,
        title: true,
        lessons: {
          where: { deletedAt: null },
          orderBy: { sortOrder: "asc" },
          select: { id: true, title: true, durationSeconds: true },
        },
      },
    }),
    prisma.quiz.findMany({
      where: { courseId: e.courseId, deletedAt: null, published: true },
      orderBy: [{ sortOrder: "asc" }, { createdAt: "asc" }],
      select: {
        id: true,
        title: true,
        passPercent: true,
        attempts: {
          where: { userId: e.userId, deletedAt: null },
          orderBy: { startedAt: "desc" },
          select: { percent: true, passed: true, finishedAt: true, startedAt: true },
        },
      },
    }),
    prisma.assignment.findMany({
      where: { courseId: e.courseId, deletedAt: null, published: true },
      orderBy: [{ sortOrder: "asc" }, { createdAt: "asc" }],
      select: {
        id: true,
        title: true,
        dueAt: true,
        maxPoints: true,
        passPoints: true,
        submissions: {
          where: { studentId: e.userId, deletedAt: null },
          orderBy: { submittedAt: "desc" },
          take: 1,
          select: { submittedAt: true, grade: true, gradedAt: true },
        },
      },
    }),
    prisma.learningDay.findMany({
      where: { userId: e.userId, day: { gte: since } },
      orderBy: { day: "asc" },
      select: { day: true, activityCount: true },
    }),
  ]);

  const lessonIds = sections.flatMap((s) => s.lessons.map((l) => l.id));
  const progress = lessonIds.length
    ? await prisma.lessonProgress.findMany({
        where: { userId: e.userId, deletedAt: null, lessonId: { in: lessonIds } },
        select: { lessonId: true, completed: true, completedPercent: true, completedAt: true, updatedAt: true },
      })
    : [];
  const pBy = new Map(progress.map((p) => [p.lessonId, p]));
  let doneN = 0;
  let startedN = 0;
  let lastActivity: Date | null = null;
  const sectionsOut = sections.map((s) => ({
    id: s.id,
    title: decodeHtmlEntities(s.title),
    lessons: s.lessons.map((l) => {
      const p = pBy.get(l.id);
      const pct = p ? (p.completed ? 100 : Math.max(0, Math.min(100, Number(p.completedPercent)))) : 0;
      if (p?.completed) doneN += 1;
      else if (pct > 0) startedN += 1;
      const at = p ? p.completedAt ?? p.updatedAt : null;
      if (at && (!lastActivity || at > lastActivity)) lastActivity = at;
      return {
        id: l.id,
        title: decodeHtmlEntities(l.title),
        minutes: l.durationSeconds ? Math.round(l.durationSeconds / 60) : null,
        percent: pct,
        completed: !!p?.completed,
        at: at?.toISOString() ?? null,
      };
    }),
  }));

  const quizzesOut = quizzes.map((q) => {
    const finished = q.attempts.filter((a) => a.finishedAt);
    const best = finished.reduce((m, a) => Math.max(m, Number(a.percent)), 0);
    const last = q.attempts[0];
    const at = last ? last.finishedAt ?? last.startedAt : null;
    if (at && (!lastActivity || at > lastActivity)) lastActivity = at;
    return {
      id: q.id,
      title: decodeHtmlEntities(q.title),
      pass_percent: Number(q.passPercent),
      attempts: q.attempts.length,
      best_percent: finished.length ? Math.round(best) : null,
      passed: q.attempts.some((a) => a.passed),
      last_at: at?.toISOString() ?? null,
    };
  });

  const assignmentsOut = assignments.map((a) => {
    const sub = a.submissions[0];
    if (sub && (!lastActivity || sub.submittedAt > lastActivity)) lastActivity = sub.submittedAt;
    const grade = sub?.grade != null ? Number(sub.grade) : null;
    return {
      id: a.id,
      title: decodeHtmlEntities(a.title),
      due_at: a.dueAt?.toISOString() ?? null,
      max_points: Number(a.maxPoints),
      pass_points: a.passPoints != null ? Number(a.passPoints) : null,
      submitted_at: sub?.submittedAt.toISOString() ?? null,
      grade,
      graded: !!sub?.gradedAt,
      passed: grade != null ? grade >= (a.passPoints != null ? Number(a.passPoints) : Number(a.maxPoints) * 0.5) : null,
    };
  });

  // the last 30 days (UTC dates), oldest first, with how many learning actions each day had
  const byDay = new Map(days.map((d) => [d.day.toISOString().slice(0, 10), d.activityCount]));
  const calendar = Array.from({ length: 30 }, (_, i) => {
    const d = new Date(since.getTime() + i * 86_400_000).toISOString().slice(0, 10);
    return { day: d, count: byDay.get(d) ?? 0 };
  });
  const active30 = calendar.filter((d) => d.count > 0).length;
  const active7 = calendar.slice(-7).filter((d) => d.count > 0).length;
  let streak = 0;
  for (let i = calendar.length - 1; i >= 0; i--) {
    if (calendar[i].count > 0) streak += 1;
    else if (i === calendar.length - 1) continue; // today not yet
    else break;
  }
  const lastDay = [...calendar].reverse().find((d) => d.count > 0)?.day ?? null;
  const total = lessonIds.length;
  const last = lastActivity as Date | null;

  return {
    enrollment: {
      id: e.id,
      status: apiEnrollmentStatus(e),
      payment_status: apiPaymentStatus(e),
      enrolled_at: e.enrolledAt?.toISOString() ?? null,
      completed_at: e.completedAt?.toISOString() ?? null,
    },
    student: {
      id: e.user.id,
      name: decodeHtmlEntities(e.user.name ?? ""),
      email: e.user.email,
      phone: e.user.phone ?? null,
      avatar_url: userPhotoUrl(e.user.id, e.user.avatarUrl),
    },
    course: { id: e.course.id, title: decodeHtmlEntities(e.course.title), slug: e.course.slug },
    summary: {
      lessons_total: total,
      lessons_done: doneN,
      lessons_started: startedN,
      percent: total ? Math.round((100 * doneN) / total) : 0,
      quizzes_total: quizzesOut.length,
      quizzes_passed: quizzesOut.filter((q) => q.passed).length,
      assignments_total: assignmentsOut.length,
      assignments_submitted: assignmentsOut.filter((a) => a.submitted_at).length,
      active_days_7: active7,
      active_days_30: active30,
      streak,
      last_learning_day: lastDay,
      last_activity_at: last ? last.toISOString() : null,
      activeness: active7 >= 3 ? "very_active" : active30 >= 4 ? "active" : active30 > 0 ? "low" : "inactive",
    },
    sections: sectionsOut,
    quizzes: quizzesOut,
    assignments: assignmentsOut,
    calendar,
  };
}
