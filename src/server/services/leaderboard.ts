/**
 * A17 — Leaderboard and streak report.
 *
 * Leaderboard points (students only; one period: this week, this month or all time; optionally one course):
 *   lessons completed × 10 + minutes watched × 1 + courses completed × 50
 *   + active days (learning sessions) × 5 + current streak days × 5
 * "Minutes watched" = for each lesson: its video length × the share the learner watched (saved progress).
 *
 * Streak report: the learner's own history (calendar, best runs, weekdays, plan) and, for staff, the
 * streaks of the students of their courses (admins: everyone).
 */
import { Prisma } from "@prisma/client";
import { prisma, now } from "@/lib/db";
import { Err } from "@/lib/api/errors";
import type { AuthUser } from "@/lib/auth/request";
import { isUuid } from "@/lib/uuid";
import { userPhotoUrl } from "@/server/legacy-uploads";
import { decodeHtmlEntities } from "@/lib/html-entities";
import { findBestEnrollment, hasCourseAccess, isCancelledStatus } from "@/server/enrollment-status";
import { addDays, dayStart, learningDayKey, streak } from "./learning";
import { myPlans } from "./study-plan";
import { topBadges } from "./badges";

// A46: book pages read and exam-prep practices count too
export const POINTS = { lesson: 10, minute: 1, course: 50, active_day: 5, streak_day: 5, book_page: 2, exam_practice: 15, exam_passed: 10 } as const;
export type Period = "week" | "month" | "all";

const isStaff = (u: AuthUser) => u.role === "admin" || u.role === "instructor";
const ACCESS_SQL = Prisma.sql`lower(e.status) IN ('active','completed') AND lower(e.payment_status) IN ('paid','not_required','free')`;

/** "Amina Hassan Ali" → "Amina H." (students see classmates by first name + initial) */
export function shortName(name: string | null | undefined) {
  const parts = String(name ?? "").trim().split(/\s+/).filter(Boolean);
  if (!parts.length) return "Learner";
  return parts.length > 1 ? `${parts[0]} ${parts[parts.length - 1][0].toUpperCase()}.` : parts[0];
}

function periodStart(period: Period, today: string) {
  if (period === "week") return addDays(today, -6);
  if (period === "month") return addDays(today, -29);
  return "2000-01-01";
}

/** the courses a person may pick in the course filter */
async function courseOptions(user: AuthUser) {
  if (isStaff(user)) {
    const rows = await prisma.course.findMany({
      where: { deletedAt: null, ...(user.role === "admin" ? {} : { instructorId: user.user_id }) },
      select: { id: true, title: true },
      orderBy: { title: "asc" },
      take: 500,
    });
    return rows.map((c) => ({ id: c.id, title: decodeHtmlEntities(c.title) }));
  }
  const rows = await prisma.enrollment.findMany({
    where: { userId: user.user_id, deletedAt: null, course: { deletedAt: null } },
    select: { courseId: true, status: true, paymentStatus: true, completedAt: true, course: { select: { title: true } } },
  });
  const seen = new Map<string, string>();
  for (const e of rows) if (!isCancelledStatus(e.status) && hasCourseAccess(e)) seen.set(e.courseId, decodeHtmlEntities(e.course.title));
  return [...seen].map(([id, title]) => ({ id, title })).sort((a, b) => a.title.localeCompare(b.title));
}

async function assertCourseAllowed(user: AuthUser, courseId: string) {
  const c = await prisma.course.findFirst({ where: { id: courseId, deletedAt: null }, select: { instructorId: true } });
  if (!c) throw Err.notFound("course not found");
  if (user.role === "admin" || c.instructorId === user.user_id) return;
  const e = await findBestEnrollment(user.user_id, courseId);
  if (!e || !hasCourseAccess(e)) throw Err.forbidden();
}

type BoardRow = {
  id: string;
  name: string | null;
  avatar_url: string | null;
  lessons: number;
  minutes: number;
  courses: number;
  active_days: number;
  streak: number;
  pages: number;
  exams: number;
  points: number;
  rank: number;
  total: number;
};

const cache = new Map<string, { at: number; value: unknown }>();
async function cached<T>(key: string, ttlMs: number, fn: () => Promise<T>): Promise<T> {
  const hit = cache.get(key);
  if (hit && Date.now() - hit.at < ttlMs) return hit.value as T;
  const value = await fn();
  cache.set(key, { at: Date.now(), value });
  if (cache.size > 300) for (const [k, v] of cache) if (Date.now() - v.at > ttlMs) cache.delete(k);
  return value;
}

/** ranked students for a period / course: the top `limit` plus the caller's own row */
async function rankRows(period: Period, courseId: string | null, meId: string, limit: number) {
  const today = learningDayKey(now());
  const since = periodStart(period, today);
  const sinceAt = dayStart(since);
  const courseStudents = courseId
    ? Prisma.sql`AND EXISTS (SELECT 1 FROM enrollments e WHERE e.user_id = u.id AND e.course_id = ${courseId}::uuid AND e.deleted_at IS NULL AND ${ACCESS_SQL})`
    : Prisma.empty;
  const courseLessons = courseId
    ? Prisma.sql`JOIN sections s ON s.id = l.section_id AND s.course_id = ${courseId}::uuid`
    : Prisma.empty;
  const courseDone = courseId ? Prisma.sql`AND e.course_id = ${courseId}::uuid` : Prisma.empty;
  return prisma.$queryRaw<BoardRow[]>`
    WITH students AS (
      SELECT u.id, u.name, u.avatar_url
      FROM users u JOIN roles r ON r.id = u.role_id
      WHERE u.deleted_at IS NULL AND u.is_active AND r.slug = 'user' ${courseStudents}
    ),
    lp AS (
      SELECT p.user_id,
        count(*) FILTER (WHERE p.completed AND p.completed_at >= ${sinceAt}) AS lessons,
        sum(COALESCE(l.duration_seconds, 0) * LEAST(GREATEST(p.completed_percent, 0), 100) / 100.0)
          FILTER (WHERE COALESCE(p.updated_at, p.completed_at, p.created_at) >= ${sinceAt}) AS seconds
      FROM lesson_progresses p
      JOIN lessons l ON l.id = p.lesson_id AND l.deleted_at IS NULL
      ${courseLessons}
      JOIN students st ON st.id = p.user_id
      WHERE p.deleted_at IS NULL
      GROUP BY p.user_id
    ),
    cc AS (
      SELECT e.user_id, count(DISTINCT e.course_id) AS courses
      FROM enrollments e JOIN students st ON st.id = e.user_id
      WHERE e.deleted_at IS NULL AND e.completed_at >= ${sinceAt} AND lower(e.status) NOT IN ('cancelled','canceled') ${courseDone}
      GROUP BY e.user_id
    ),
    ad AS (
      SELECT ld.user_id, count(*) AS days
      FROM learning_days ld JOIN students st ON st.id = ld.user_id
      WHERE ld.day >= ${since}::date
      GROUP BY ld.user_id
    ),
    sd AS (
      SELECT ld.user_id, ld.day, ld.day - (row_number() OVER (PARTITION BY ld.user_id ORDER BY ld.day))::int AS grp
      FROM learning_days ld JOIN students st ON st.id = ld.user_id
      WHERE ld.day >= ${today}::date - 400
    ),
    sk AS (
      SELECT user_id, max(len) AS len FROM (
        SELECT user_id, count(*) AS len FROM sd GROUP BY user_id, grp HAVING max(day) >= ${today}::date - 1
      ) runs GROUP BY user_id
    ),
    bk AS (
      SELECT br.user_id, sum(br.pages)::int AS pages
      FROM book_reading_log br JOIN students st ON st.id = br.user_id
      WHERE br.day >= ${since}::date ${courseId ? Prisma.sql`AND false` : Prisma.empty}
      GROUP BY br.user_id
    ),
    ex AS (
      SELECT a.user_id, count(*)::int AS exams, count(*) FILTER (WHERE a.passed)::int AS passed
      FROM exam_prep_attempts a JOIN students st ON st.id = a.user_id
      WHERE a.submitted_at >= ${sinceAt} ${courseId ? Prisma.sql`AND false` : Prisma.empty}
      GROUP BY a.user_id
    ),
    scored AS (
      SELECT s.id, s.name, s.avatar_url,
        COALESCE(lp.lessons, 0)::int AS lessons,
        floor(COALESCE(lp.seconds, 0) / 60)::int AS minutes,
        COALESCE(cc.courses, 0)::int AS courses,
        COALESCE(ad.days, 0)::int AS active_days,
        COALESCE(sk.len, 0)::int AS streak,
        COALESCE(bk.pages, 0)::int AS pages,
        COALESCE(ex.exams, 0)::int AS exams,
        COALESCE(ex.passed, 0)::int AS exams_passed
      FROM students s
      LEFT JOIN lp ON lp.user_id = s.id
      LEFT JOIN cc ON cc.user_id = s.id
      LEFT JOIN ad ON ad.user_id = s.id
      LEFT JOIN sk ON sk.user_id = s.id
      LEFT JOIN bk ON bk.user_id = s.id
      LEFT JOIN ex ON ex.user_id = s.id
    ),
    pts AS (
      SELECT *, (lessons * ${POINTS.lesson} + minutes * ${POINTS.minute} + courses * ${POINTS.course}
                 + active_days * ${POINTS.active_day} + streak * ${POINTS.streak_day}
                 + pages * ${POINTS.book_page} + exams * ${POINTS.exam_practice} + exams_passed * ${POINTS.exam_passed})::int AS points
      FROM scored
    ),
    ranked AS (
      SELECT *, (rank() OVER (ORDER BY points DESC))::int AS rank, (count(*) OVER ())::int AS total
      FROM pts WHERE points > 0
    )
    SELECT * FROM ranked
    WHERE rank <= ${limit} OR id = ${meId}::uuid
    ORDER BY rank, lessons DESC, name
  `;
}

/** A44: every ranked student of a period (for the weekly / monthly progress messages) */
export async function rankAll(period: Period) {
  const rows = await rankRows(period, null, "00000000-0000-0000-0000-000000000000", 1_000_000);
  return new Map(rows.map((r) => [r.id, r]));
}

/** GET leaderboard?period=week|month|all&course=<id> */
export async function leaderboard(user: AuthUser, opts: { period?: string | null; course?: string | null }) {
  const period: Period = opts.period === "week" || opts.period === "all" ? opts.period : "month";
  const courseId = opts.course && isUuid(opts.course) ? opts.course : null;
  if (courseId) await assertCourseAllowed(user, courseId);
  const staff = isStaff(user);
  const [rows, courses] = await Promise.all([
    cached(`lb:${period}:${courseId ?? "all"}:${user.user_id}`, 60_000, () => rankRows(period, courseId, user.user_id, 50)),
    cached(`lbc:${user.user_id}`, 300_000, () => courseOptions(user)),
  ]);
  // A38: each learner's best streak badge
  const badges = await topBadges(rows.map((r) => r.id)).catch(() => new Map<string, { title: string; icon: string; days: number }>());
  const view = (r: BoardRow) => ({
    badge: badges.get(r.id) ?? null,
    rank: r.rank,
    me: r.id === user.user_id,
    name: staff || r.id === user.user_id ? r.name || "Learner" : shortName(r.name),
    avatar_url: userPhotoUrl(r.id, r.avatar_url),
    points: r.points,
    lessons: r.lessons,
    minutes: r.minutes,
    courses: r.courses,
    active_days: r.active_days,
    streak: r.streak,
    pages: r.pages,
    exams: r.exams,
  });
  const top = rows.filter((r) => r.rank <= 50).map(view);
  const mine = rows.find((r) => r.id === user.user_id);
  return {
    period,
    course_id: courseId,
    points: POINTS,
    ranked: rows[0]?.total ?? 0,
    top,
    me: mine ? view(mine) : null,
    courses,
  };
}

// ───────────────────────── Streak report (learner) ─────────────────────────

/** GET me/streak-report — the learner's own streak history and today's plan. */
export async function myStreakReport(user: AuthUser) {
  const today = learningDayKey(now());
  const from = addDays(today, -370);
  const fromAt = dayStart(from);
  const [base, days, lessons, plans, rank] = await Promise.all([
    streak(user.user_id),
    prisma.learningDay.findMany({
      where: { userId: user.user_id, day: { gte: new Date(`${from}T00:00:00.000Z`) } },
      select: { day: true, activityCount: true },
    }),
    prisma.lessonProgress.findMany({
      where: { userId: user.user_id, completed: true, deletedAt: null, completedAt: { gte: fromAt } },
      select: { completedAt: true },
    }),
    myPlans(user),
    user.role === "user"
      ? cached(`lb:month:all:${user.user_id}`, 60_000, () => rankRows("month", null, user.user_id, 50))
      : Promise.resolve([] as BoardRow[]),
  ]);
  const activity = new Map(days.map((d) => [d.day.toISOString().slice(0, 10), d.activityCount]));
  const done = new Map<string, number>();
  for (const l of lessons) if (l.completedAt) done.set(learningDayKey(l.completedAt), (done.get(learningDayKey(l.completedAt)) ?? 0) + 1);

  // 53 weeks, Saturday first (the Somali week), ending with the current week
  const todayDow = new Date(`${today}T00:00:00Z`).getUTCDay(); // 0 = Sunday
  const daysSinceSat = (todayDow + 1) % 7;
  const gridStart = addDays(today, -daysSinceSat - 52 * 7);
  const calendar: { day: string; activity: number; lessons: number; future: boolean }[] = [];
  for (let i = 0; i < 53 * 7; i++) {
    const day = addDays(gridStart, i);
    calendar.push({ day, activity: activity.get(day) ?? 0, lessons: done.get(day) ?? 0, future: day > today });
  }

  // the best runs (all history we hold: up to 400 days)
  const sorted = [...activity.keys()].sort();
  const runs: { start: string; end: string; days: number }[] = [];
  for (const d of sorted) {
    const last = runs[runs.length - 1];
    if (last && addDays(last.end, 1) === d) {
      last.end = d;
      last.days++;
    } else runs.push({ start: d, end: d, days: 1 });
  }
  const best = [...runs].sort((a, b) => b.days - a.days || b.end.localeCompare(a.end)).slice(0, 5);

  const weekdays = [0, 0, 0, 0, 0, 0, 0]; // Sunday … Saturday
  for (const d of activity.keys()) weekdays[new Date(`${d}T00:00:00Z`).getUTCDay()]++;

  const sum = (fromKey: string, m: Map<string, number>, countDays = false) =>
    [...m].filter(([k]) => k >= fromKey && k <= today).reduce((n, [, v]) => n + (countDays ? 1 : v), 0);
  const weekFrom = addDays(today, -daysSinceSat);
  const monthFrom = `${today.slice(0, 7)}-01`;
  const mine = rank.find((r) => r.id === user.user_id);

  return {
    ...base,
    this_week: { active_days: sum(weekFrom, activity, true), lessons: sum(weekFrom, done) },
    this_month: { active_days: sum(monthFrom, activity, true), lessons: sum(monthFrom, done) },
    last_30_days: { active_days: sum(addDays(today, -29), activity, true), lessons: sum(addDays(today, -29), done) },
    calendar,
    best_runs: best,
    weekdays,
    plan: plans,
    month_rank: mine ? { rank: mine.rank, of: mine.total, points: mine.points } : null,
  };
}

// ───────────────────────── Streak report (staff) ─────────────────────────

type StaffRow = {
  id: string;
  name: string | null;
  email: string | null;
  avatar_url: string | null;
  current_streak: number;
  longest_streak: number;
  active_7: number;
  active_30: number;
  last_active: Date | null;
  active_today: boolean;
  lessons_30: number;
  total: number;
};
type StaffSummary = { students: number; active_today: number; active_7: number; at_risk: number; avg_streak: number; on_streak: number };

const SORTS: Record<string, Prisma.Sql> = {
  streak: Prisma.sql`current_streak DESC, longest_streak DESC, name`,
  longest: Prisma.sql`longest_streak DESC, current_streak DESC, name`,
  active: Prisma.sql`last_active DESC NULLS LAST, name`,
  inactive: Prisma.sql`last_active ASC NULLS FIRST, name`,
  name: Prisma.sql`name`,
};

/** GET staff/streaks?course=&q=&sort=&page= — the streaks of the students in my courses (admins: all). */
export async function staffStreaks(user: AuthUser, opts: { course?: string | null; q?: string | null; sort?: string | null; page: number; pageSize: number }) {
  if (!isStaff(user)) throw Err.forbidden();
  const today = learningDayKey(now());
  const size = Math.min(50, Math.max(1, Math.floor(opts.pageSize) || 12));
  const page = Math.max(1, Math.floor(opts.page) || 1);
  const courseId = opts.course && isUuid(opts.course) ? opts.course : null;
  if (courseId) await assertCourseAllowed(user, courseId);
  const q = (opts.q ?? "").trim().slice(0, 100);
  const sortKey = opts.sort && SORTS[opts.sort] ? opts.sort : "streak";
  const scope = Prisma.sql`
    SELECT DISTINCT e.user_id FROM enrollments e
    JOIN courses c ON c.id = e.course_id AND c.deleted_at IS NULL
    JOIN users u ON u.id = e.user_id AND u.deleted_at IS NULL
    JOIN roles r ON r.id = u.role_id AND r.slug = 'user'
    WHERE e.deleted_at IS NULL AND ${ACCESS_SQL}
    ${user.role === "admin" ? Prisma.empty : Prisma.sql`AND c.instructor_id = ${user.user_id}::uuid`}
    ${courseId ? Prisma.sql`AND e.course_id = ${courseId}::uuid` : Prisma.empty}`;
  const base = Prisma.sql`
    WITH scope AS (${scope}),
    sd AS (
      SELECT ld.user_id, ld.day, ld.day - (row_number() OVER (PARTITION BY ld.user_id ORDER BY ld.day))::int AS grp
      FROM learning_days ld JOIN scope s ON s.user_id = ld.user_id
      WHERE ld.day >= ${today}::date - 400
    ),
    runs AS (SELECT user_id, max(day) AS last_day, count(*)::int AS len FROM sd GROUP BY user_id, grp),
    agg AS (
      SELECT user_id, max(len) AS longest, max(last_day) AS last_active,
             max(CASE WHEN last_day >= ${today}::date - 1 THEN len ELSE 0 END) AS current
      FROM runs GROUP BY user_id
    ),
    act AS (
      SELECT ld.user_id,
        count(*) FILTER (WHERE ld.day >= ${today}::date - 6) AS d7,
        count(*) FILTER (WHERE ld.day >= ${today}::date - 29) AS d30,
        bool_or(ld.day = ${today}::date) AS today
      FROM learning_days ld JOIN scope s ON s.user_id = ld.user_id
      WHERE ld.day >= ${today}::date - 29
      GROUP BY ld.user_id
    ),
    srows AS (
      SELECT u.id, u.name, u.email, u.avatar_url,
        COALESCE(agg.current, 0)::int AS current_streak,
        COALESCE(agg.longest, 0)::int AS longest_streak,
        COALESCE(act.d7, 0)::int AS active_7,
        COALESCE(act.d30, 0)::int AS active_30,
        agg.last_active::timestamp AS last_active,
        COALESCE(act.today, false) AS active_today
      FROM scope s JOIN users u ON u.id = s.user_id
      LEFT JOIN agg ON agg.user_id = s.user_id
      LEFT JOIN act ON act.user_id = s.user_id
    )`;
  const search = q ? Prisma.sql`WHERE (name ILIKE ${"%" + q + "%"} OR email ILIKE ${"%" + q + "%"})` : Prisma.empty;
  const [rows, summary, courses] = await Promise.all([
    prisma.$queryRaw<StaffRow[]>`
      ${base}
      SELECT *, (count(*) OVER ())::int AS total, 0 AS lessons_30 FROM srows ${search}
      ORDER BY ${SORTS[sortKey]}
      LIMIT ${size} OFFSET ${(page - 1) * size}`,
    prisma.$queryRaw<StaffSummary[]>`
      ${base}
      SELECT count(*)::int AS students,
        (count(*) FILTER (WHERE active_today))::int AS active_today,
        (count(*) FILTER (WHERE active_7 > 0))::int AS active_7,
        (count(*) FILTER (WHERE current_streak > 0 AND NOT active_today))::int AS at_risk,
        (count(*) FILTER (WHERE current_streak > 0))::int AS on_streak,
        COALESCE(round(avg(current_streak) FILTER (WHERE current_streak > 0), 1), 0)::float AS avg_streak
      FROM srows`,
    cached(`lbc:${user.user_id}`, 300_000, () => courseOptions(user)),
  ]);
  // lessons completed in the last 30 days, for the rows on this page only
  const ids = rows.map((r) => r.id);
  const recent = ids.length
    ? await prisma.lessonProgress.groupBy({
        by: ["userId"],
        where: {
          userId: { in: ids },
          completed: true,
          deletedAt: null,
          completedAt: { gte: dayStart(addDays(today, -29)) },
          ...(courseId ? { lesson: { section: { courseId } } } : {}),
        },
        _count: { _all: true },
      })
    : [];
  const recentBy = new Map(recent.map((r) => [r.userId, r._count._all]));
  return {
    today,
    summary: summary[0] ?? { students: 0, active_today: 0, active_7: 0, at_risk: 0, on_streak: 0, avg_streak: 0 },
    courses,
    sort: sortKey,
    page,
    page_size: size,
    total: rows[0]?.total ?? 0,
    data: rows.map((r) => ({
      student: { id: r.id, name: r.name || "—", email: r.email, avatar_url: userPhotoUrl(r.id, r.avatar_url) },
      current_streak: r.current_streak,
      longest_streak: r.longest_streak,
      active_7: r.active_7,
      active_30: r.active_30,
      active_today: r.active_today,
      last_active: r.last_active ? new Date(r.last_active).toISOString().slice(0, 10) : null,
      lessons_30: recentBy.get(r.id) ?? 0,
      at_risk: r.current_streak > 0 && !r.active_today,
    })),
  };
}

// ───────────────────────── Home page: the 5 longest running streaks ─────────────────────────

/**
 * GET public/top-streaks — the students with the longest CURRENT streak (alive today or yesterday), for the
 * home page. Public, so only a first name + initial and the profile photo are shown (no e-mail, no id).
 */
export async function publicTopStreaks(limit = 5) {
  const n = Math.min(10, Math.max(1, Math.floor(limit) || 5));
  return cached(`top-streaks:${n}`, 300_000, async () => {
    const today = learningDayKey(now());
    const rows = await prisma.$queryRaw<{ id: string; name: string | null; avatar_url: string | null; streak: number; longest: number; last_day: Date }[]>`
      WITH students AS (
        SELECT u.id, u.name, u.avatar_url
        FROM users u JOIN roles r ON r.id = u.role_id
        WHERE u.deleted_at IS NULL AND u.is_active AND r.slug = 'user'
      ),
      sd AS (
        SELECT ld.user_id, ld.day, ld.day - (row_number() OVER (PARTITION BY ld.user_id ORDER BY ld.day))::int AS grp
        FROM learning_days ld JOIN students s ON s.id = ld.user_id
        WHERE ld.day >= ${today}::date - 400
      ),
      runs AS (SELECT user_id, count(*)::int AS len, max(day) AS last_day FROM sd GROUP BY user_id, grp),
      agg AS (
        SELECT user_id,
          max(len) FILTER (WHERE last_day >= ${today}::date - 1)::int AS streak,
          max(len)::int AS longest,
          max(last_day) AS last_day
        FROM runs GROUP BY user_id
      )
      SELECT s.id, s.name, s.avatar_url, a.streak, a.longest, a.last_day
      FROM agg a JOIN students s ON s.id = a.user_id
      WHERE a.streak > 0
      ORDER BY a.streak DESC, a.longest DESC, a.last_day DESC, s.name
      LIMIT ${n}`;
    // A45: each learner's best streak badge is public too
    const badges = await topBadges(rows.map((r) => r.id)).catch(() => new Map<string, { title: string; icon: string; days: number }>());
    return {
      data: rows.map((r, i) => ({
        rank: i + 1,
        name: shortName(r.name),
        avatar_url: userPhotoUrl(r.id, r.avatar_url),
        badge: badges.get(r.id) ?? null,
        streak: r.streak,
        best: r.longest,
        active_today: new Date(r.last_day).toISOString().slice(0, 10) === today,
      })),
    };
  });
}

// ───────────────────────── A45: public leaderboard + badge levels ─────────────────────────

/**
 * GET public/leaderboard?period=week|month|all — the top learners for everyone to see: first name + initial,
 * photo, points, streak and best badge (no e-mail, no id). Cached 5 minutes.
 */
export async function publicLeaderboard(periodIn: string | null) {
  const period: Period = periodIn === "week" || periodIn === "all" ? periodIn : "month";
  return cached(`public-lb:${period}`, 300_000, async () => {
    const rows = (await rankRows(period, null, "00000000-0000-0000-0000-000000000000", 20)).filter((r) => r.rank <= 20).slice(0, 20);
    const badges = await topBadges(rows.map((r) => r.id)).catch(() => new Map<string, { title: string; icon: string; days: number }>());
    return {
      period,
      points: POINTS,
      ranked: rows[0]?.total ?? 0,
      top: rows.map((r) => ({
        rank: r.rank,
        name: shortName(r.name),
        avatar_url: userPhotoUrl(r.id, r.avatar_url),
        points: r.points,
        lessons: r.lessons,
        active_days: r.active_days,
        streak: r.streak,
        pages: r.pages,
        exams: r.exams,
        badge: badges.get(r.id) ?? null,
      })),
    };
  });
}
