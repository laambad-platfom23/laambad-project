/**
 * A17 — Course contents schedule ("study plan"), linked to the daily streak.
 *
 *  - Every topic (section) gets a number of days: the instructor sets it in the Course Builder
 *    (sections.schedule_days) or it is automatic (about 2 lessons a day, 1 day for an exam-only topic).
 *  - A learner's plan starts on the enrolment day (or the last retake). "Restart my plan" moves the start
 *    so that the topics already finished stay in the past and the rest starts today (table study_plans).
 *  - Each day the plan says how many lessons keep the learner on track ("today's goal"); doing them is
 *    also what keeps the streak alive (any saved lesson progress counts as a learning day).
 * Days are Mogadishu calendar days (same as the streak).
 */
import { prisma, now } from "@/lib/db";
import { Err } from "@/lib/api/errors";
import type { AuthUser } from "@/lib/auth/request";
import { hasCourseAccess, isCancelledStatus, findBestEnrollment } from "@/server/enrollment-status";
import { decodeHtmlEntities } from "@/lib/html-entities";
import { courseContext } from "./curriculum";
import { addDays, dayKeyToDate, daysBetween, learningDayKey } from "./learning";

/** automatic pace: lessons per day */
const LESSONS_PER_DAY = 2;
export const MAX_SCHEDULE_DAYS = 365;

export function autoDays(lessons: number, quizzes: number) {
  if (lessons > 0) return Math.max(1, Math.ceil(lessons / LESSONS_PER_DAY));
  return quizzes > 0 ? 1 : 0;
}

type SectionInput = {
  id: string;
  title: string;
  scheduleDays: number | null;
  lessonIds: string[];
  quizIds: string[];
};

export type PlanSection = {
  id: string;
  title: string;
  lessons: number;
  lessons_done: number;
  quizzes: number;
  quizzes_passed: number;
  days: number;
  /** true when the instructor did not set the days (automatic pace) */
  auto: boolean;
  starts_on: string;
  due_on: string;
  status: "done" | "late" | "current" | "upcoming";
};

export type Plan = {
  started_on: string;
  ends_on: string;
  today: string;
  /** 1 = the first day of the plan; can be past total_days when the plan ended */
  day_number: number;
  total_days: number;
  status: "finished" | "on_track" | "ahead" | "behind" | "ended";
  lessons_total: number;
  lessons_done: number;
  /** lessons that should be done by the end of today */
  expected_done: number;
  behind: number;
  /** lessons to do today to be on track (0 = today's goal is reached) */
  today_goal: number;
  next_section: { id: string; title: string; due_on: string } | null;
  sections: PlanSection[];
};

/** The plan itself — a pure function of the outline, the learner's progress and the start day. */
export function computePlan(sections: SectionInput[], doneLessons: Set<string>, passedQuizzes: Set<string>, startedOn: string, today: string): Plan {
  let offset = 0;
  const t = daysBetween(startedOn, today);
  let expected = 0;
  let total = 0;
  let done = 0;
  const rows: PlanSection[] = [];
  for (const s of sections) {
    const days = s.scheduleDays && s.scheduleDays > 0 ? Math.min(MAX_SCHEDULE_DAYS, s.scheduleDays) : autoDays(s.lessonIds.length, s.quizIds.length);
    if (days === 0) continue;
    const startIdx = offset;
    const endIdx = offset + days - 1;
    offset += days;
    const n = s.lessonIds.length;
    const lessonsDone = s.lessonIds.filter((id) => doneLessons.has(id)).length;
    const quizzesPassed = s.quizIds.filter((id) => passedQuizzes.has(id)).length;
    total += n;
    done += lessonsDone;
    if (t > endIdx) expected += n;
    else if (t >= startIdx) expected += Math.ceil((n * (t - startIdx + 1)) / days);
    const finished = lessonsDone >= n && quizzesPassed >= s.quizIds.length;
    rows.push({
      id: s.id,
      title: s.title,
      lessons: n,
      lessons_done: lessonsDone,
      quizzes: s.quizIds.length,
      quizzes_passed: quizzesPassed,
      days,
      auto: !(s.scheduleDays && s.scheduleDays > 0),
      starts_on: addDays(startedOn, startIdx),
      due_on: addDays(startedOn, endIdx),
      status: finished ? "done" : t > endIdx ? "late" : t >= startIdx ? "current" : "upcoming",
    });
  }
  const totalDays = Math.max(1, offset);
  const allDone = rows.every((r) => r.status === "done");
  const behind = Math.max(0, expected - done);
  const status: Plan["status"] = allDone
    ? "finished"
    : t >= totalDays
      ? "ended"
      : behind > 0
        ? "behind"
        : done > expected
          ? "ahead"
          : "on_track";
  const next = rows.find((r) => r.status !== "done") ?? null;
  return {
    started_on: startedOn,
    ends_on: addDays(startedOn, totalDays - 1),
    today,
    day_number: t + 1,
    total_days: totalDays,
    status,
    lessons_total: total,
    lessons_done: done,
    expected_done: Math.min(expected, total),
    behind,
    today_goal: allDone ? 0 : behind,
    next_section: next ? { id: next.id, title: next.title, due_on: next.due_on } : null,
    sections: rows,
  };
}

/** topics + their lessons and visible quizzes, for many courses in 2 queries */
async function loadSections(courseIds: string[]): Promise<Map<string, SectionInput[]>> {
  const map = new Map<string, SectionInput[]>();
  if (!courseIds.length) return map;
  const [sections, quizzes] = await Promise.all([
    prisma.section.findMany({
      where: { courseId: { in: courseIds }, deletedAt: null },
      orderBy: { sortOrder: "asc" },
      select: {
        id: true,
        courseId: true,
        title: true,
        scheduleDays: true,
        lessons: { where: { deletedAt: null }, orderBy: { sortOrder: "asc" }, select: { id: true } },
      },
    }),
    prisma.quiz.findMany({
      where: { courseId: { in: courseIds }, deletedAt: null, published: true, sectionId: { not: null } },
      select: { id: true, sectionId: true, _count: { select: { questions: { where: { deletedAt: null } } } } },
    }),
  ]);
  const quizBySection = new Map<string, string[]>();
  for (const q of quizzes) {
    if (!q.sectionId || q._count.questions === 0) continue;
    quizBySection.set(q.sectionId, [...(quizBySection.get(q.sectionId) ?? []), q.id]);
  }
  for (const s of sections) {
    const list = map.get(s.courseId) ?? [];
    list.push({
      id: s.id,
      title: decodeHtmlEntities(s.title),
      scheduleDays: s.scheduleDays,
      lessonIds: s.lessons.map((l) => l.id),
      quizIds: quizBySection.get(s.id) ?? [],
    });
    map.set(s.courseId, list);
  }
  return map;
}

async function loadProgress(userId: string, lessonIds: string[], quizIds: string[]) {
  const [lp, qa] = await Promise.all([
    lessonIds.length
      ? prisma.lessonProgress.findMany({ where: { userId, lessonId: { in: lessonIds }, completed: true, deletedAt: null }, select: { lessonId: true } })
      : Promise.resolve([]),
    quizIds.length
      ? prisma.quizAttempt.findMany({ where: { userId, quizId: { in: quizIds }, passed: true, deletedAt: null }, select: { quizId: true } })
      : Promise.resolve([]),
  ]);
  return { done: new Set(lp.map((r) => r.lessonId)), passed: new Set(qa.map((r) => r.quizId)) };
}

const dateKey = (d: Date) => d.toISOString().slice(0, 10);

/** the day the plan starts: a restart row, else the enrolment (or retake) day */
function startOf(e: { enrolledAt: Date; lastRetakeAt: Date | null } | null, restart: Date | null, today: string) {
  if (restart) return dateKey(restart);
  if (!e) return today;
  return learningDayKey(e.lastRetakeAt ?? e.enrolledAt);
}

/** GET courses/:id/study-plan — the full schedule of one course (staff see a preview starting today). */
export async function coursePlan(user: AuthUser, courseId: string) {
  const ctx = await courseContext(user, courseId, "member");
  const today = learningDayKey(now());
  const [sections, enrollment, restart] = await Promise.all([
    loadSections([ctx.id]),
    ctx.staff ? Promise.resolve(null) : findBestEnrollment(user.user_id, ctx.id),
    prisma.studyPlan.findUnique({ where: { userId_courseId: { userId: user.user_id, courseId: ctx.id } } }),
  ]);
  const list = sections.get(ctx.id) ?? [];
  const { done, passed } = await loadProgress(
    user.user_id,
    list.flatMap((s) => s.lessonIds),
    list.flatMap((s) => s.quizIds)
  );
  const startedOn = ctx.staff && !restart ? today : startOf(enrollment, restart?.startedOn ?? null, today);
  return {
    course: { id: ctx.id, slug: ctx.slug, title: decodeHtmlEntities(ctx.title) },
    preview: ctx.staff,
    restarted: !!restart,
    ...computePlan(list, done, passed, startedOn, today),
  };
}

/**
 * POST courses/:id/study-plan/restart — finished topics (in order from the first) stay in the past,
 * the rest of the plan starts today.
 */
export async function restartPlan(user: AuthUser, courseId: string) {
  const ctx = await courseContext(user, courseId, "member");
  const today = learningDayKey(now());
  const list = (await loadSections([ctx.id])).get(ctx.id) ?? [];
  const { done, passed } = await loadProgress(
    user.user_id,
    list.flatMap((s) => s.lessonIds),
    list.flatMap((s) => s.quizIds)
  );
  // days of the leading topics that are already finished
  const probe = computePlan(list, done, passed, today, today);
  let pastDays = 0;
  for (const s of probe.sections) {
    if (s.status !== "done") break;
    pastDays += s.days;
  }
  const startedOn = addDays(today, -pastDays);
  await prisma.studyPlan.upsert({
    where: { userId_courseId: { userId: user.user_id, courseId: ctx.id } },
    create: { userId: user.user_id, courseId: ctx.id, startedOn: dayKeyToDate(startedOn), updatedAt: now() },
    update: { startedOn: dayKeyToDate(startedOn), updatedAt: now() },
  });
  return coursePlan(user, ctx.id);
}

/**
 * GET me/study-plan — today's plan over the learner's unfinished courses (most recent first), used by the
 * streak card: "today's goal" across all courses.
 */
export async function myPlans(user: AuthUser) {
  const today = learningDayKey(now());
  const enrollments = await prisma.enrollment.findMany({
    where: { userId: user.user_id, deletedAt: null, completedAt: null, course: { deletedAt: null } },
    select: { courseId: true, status: true, paymentStatus: true, completedAt: true, enrolledAt: true, lastRetakeAt: true, updatedAt: true },
    orderBy: { enrolledAt: "desc" },
  });
  const best = new Map<string, (typeof enrollments)[number]>();
  for (const e of enrollments) {
    if (isCancelledStatus(e.status) || !hasCourseAccess(e)) continue;
    if (!best.has(e.courseId)) best.set(e.courseId, e);
  }
  const ids = [...best.keys()].slice(0, 40);
  if (!ids.length) return { today, today_goal: 0, courses: [] };
  const [sections, courses, restarts] = await Promise.all([
    loadSections(ids),
    prisma.course.findMany({ where: { id: { in: ids } }, select: { id: true, slug: true, title: true } }),
    prisma.studyPlan.findMany({ where: { userId: user.user_id, courseId: { in: ids } } }),
  ]);
  const all = ids.flatMap((id) => sections.get(id) ?? []);
  const { done, passed } = await loadProgress(
    user.user_id,
    all.flatMap((s) => s.lessonIds),
    all.flatMap((s) => s.quizIds)
  );
  const restartBy = new Map(restarts.map((r) => [r.courseId, r.startedOn]));
  const out = courses
    .map((c) => {
      const plan = computePlan(sections.get(c.id) ?? [], done, passed, startOf(best.get(c.id) ?? null, restartBy.get(c.id) ?? null, today), today);
      return {
        course: { id: c.id, slug: c.slug, title: decodeHtmlEntities(c.title) },
        status: plan.status,
        today_goal: plan.today_goal,
        behind: plan.behind,
        lessons_done: plan.lessons_done,
        lessons_total: plan.lessons_total,
        day_number: plan.day_number,
        total_days: plan.total_days,
        ends_on: plan.ends_on,
        next_section: plan.next_section,
        started: plan.lessons_done > 0,
      };
    })
    .filter((p) => p.status !== "finished" && p.lessons_total > 0)
    // courses in progress first, then the ones not started yet; inside: the ones that need work today
    .sort((a, b) => Number(b.started) - Number(a.started) || b.today_goal - a.today_goal);
  // the goal counts only active plans (an ended plan asks for a restart instead)
  const goal = out.filter((p) => p.status === "behind" && p.started).reduce((n, p) => n + p.today_goal, 0);
  return { today, today_goal: goal, courses: out };
}

/** staff: validate the days typed in the Course Builder */
export function cleanScheduleDays(v: unknown): number | null | undefined {
  if (v === undefined) return undefined;
  if (v === null || v === "") return null;
  const n = Number(v);
  if (!Number.isInteger(n) || n < 1 || n > MAX_SCHEDULE_DAYS) throw Err.invalidInput(`days must be a whole number from 1 to ${MAX_SCHEDULE_DAYS}`);
  return n;
}

/** for the course payload / builder */
export function scheduleView(s: { scheduleDays: number | null; lessons?: unknown[] }) {
  return { schedule_days: s.scheduleDays ?? null, schedule_auto_days: autoDays(s.lessons?.length ?? 0, 0) };
}


// ───────────────────────── A44: my schedule (all courses, lesson by lesson) ─────────────────────────

export type ScheduleItem = {
  date: string;
  course: { id: string; slug: string; title: string };
  section: string;
  lesson: { id: string; title: string; minutes: number | null };
  done: boolean;
};

const DAY_RE = /^\d{4}-\d{2}-\d{2}$/;

/**
 * GET me/schedule?from=&to=&course=&status=all|todo|done|overdue&q= — which lessons the study plans put on
 * which day, over every course the learner is taking. A topic of D days and N lessons spreads its lessons
 * evenly over its days (the same pace as "today's goal"). "overdue" = planned before today and not done.
 */
export async function mySchedule(user: AuthUser, opts: { from?: string | null; to?: string | null; course?: string | null; status?: string | null; q?: string | null }) {
  const today = learningDayKey(now());
  let from = opts.from && DAY_RE.test(opts.from) ? opts.from : today;
  let to = opts.to && DAY_RE.test(opts.to) ? opts.to : addDays(today, 6);
  if (to < from) to = from;
  // at most ~2 years, kept around today (plans start at enrolment and run forward)
  if (from < addDays(today, -400)) from = addDays(today, -400);
  if (to > addDays(today, 800)) to = addDays(today, 800);
  if (to < from) to = from;
  const status = ["todo", "done", "overdue"].includes(String(opts.status)) ? String(opts.status) : "all";
  const q = String(opts.q ?? "").trim().toLowerCase().slice(0, 100);

  const enrollments = await prisma.enrollment.findMany({
    where: { userId: user.user_id, deletedAt: null, course: { deletedAt: null } },
    select: { courseId: true, status: true, paymentStatus: true, completedAt: true, enrolledAt: true, lastRetakeAt: true, updatedAt: true },
    orderBy: { enrolledAt: "desc" },
  });
  const best = new Map<string, (typeof enrollments)[number]>();
  for (const e of enrollments) {
    if (isCancelledStatus(e.status) || !hasCourseAccess(e)) continue;
    if (!best.has(e.courseId)) best.set(e.courseId, e);
  }
  const allIds = [...best.keys()].slice(0, 60);
  const empty = { today, from, to, status, items: [] as ScheduleItem[], truncated: false, counts: { planned: 0, done: 0, todo: 0, overdue: 0 }, courses: [] as { id: string; title: string }[] };
  if (!allIds.length) return empty;
  const [sections, courses, restarts] = await Promise.all([
    loadSections(allIds),
    prisma.course.findMany({ where: { id: { in: allIds } }, select: { id: true, slug: true, title: true } }),
    prisma.studyPlan.findMany({ where: { userId: user.user_id, courseId: { in: allIds } } }),
  ]);
  const courseList = courses.map((c) => ({ id: c.id, slug: c.slug, title: decodeHtmlEntities(c.title) }));
  const ids = opts.course && allIds.includes(opts.course) ? [opts.course] : allIds;
  const all = ids.flatMap((id) => sections.get(id) ?? []);
  const { done, passed } = await loadProgress(
    user.user_id,
    all.flatMap((s) => s.lessonIds),
    all.flatMap((s) => s.quizIds)
  );
  const restartBy = new Map(restarts.map((r) => [r.courseId, r.startedOn]));

  type Raw = { date: string; courseId: string; section: string; lessonId: string; done: boolean };
  const planned: Raw[] = [];
  for (const courseId of ids) {
    const list = sections.get(courseId) ?? [];
    const plan = computePlan(list, done, passed, startOf(best.get(courseId) ?? null, restartBy.get(courseId) ?? null, today), today);
    const byId = new Map(list.map((s) => [s.id, s]));
    for (const ps of plan.sections) {
      const lessonIds = byId.get(ps.id)?.lessonIds ?? [];
      lessonIds.forEach((lessonId, i) => {
        const day = addDays(ps.starts_on, Math.floor((i * ps.days) / Math.max(1, lessonIds.length)));
        planned.push({ date: day, courseId, section: ps.title, lessonId, done: done.has(lessonId) });
      });
    }
  }
  const counts = {
    planned: 0,
    done: 0,
    todo: 0,
    overdue: planned.filter((r) => !r.done && r.date < today).length,
  };
  const inWindow = planned.filter((r) => (status === "overdue" ? !r.done && r.date < today : r.date >= from && r.date <= to));
  for (const r of inWindow) {
    counts.planned++;
    if (r.done) counts.done++;
    else counts.todo++;
  }
  const rows = inWindow.filter((r) => (status === "done" ? r.done : status === "todo" ? !r.done : true));
  rows.sort((a, b) => a.date.localeCompare(b.date));

  const lessonRows = rows.length
    ? await prisma.lesson.findMany({ where: { id: { in: rows.slice(0, 3000).map((r) => r.lessonId) } }, select: { id: true, title: true, durationSeconds: true } })
    : [];
  const lessonBy = new Map(lessonRows.map((l) => [l.id, l]));
  const courseBy = new Map(courseList.map((c) => [c.id, c]));
  let items: ScheduleItem[] = rows.map((r) => {
    const l = lessonBy.get(r.lessonId);
    return {
      date: r.date,
      course: courseBy.get(r.courseId)!,
      section: r.section,
      lesson: { id: r.lessonId, title: decodeHtmlEntities(l?.title ?? "Lesson"), minutes: l?.durationSeconds ? Math.max(1, Math.round(l.durationSeconds / 60)) : null },
      done: r.done,
    };
  });
  if (q) items = items.filter((it) => it.lesson.title.toLowerCase().includes(q) || it.course.title.toLowerCase().includes(q) || it.section.toLowerCase().includes(q));
  const truncated = items.length > 600;
  return { today, from, to, status, items: items.slice(0, 600), truncated, counts, courses: courseList.map(({ id, title }) => ({ id, title })) };
}
