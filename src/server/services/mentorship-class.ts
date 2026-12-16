/**
 * A83 — Mentorship Class Management (concept note v1.0).
 *
 * A class (mentorship_programs) keeps its own hidden course for live sessions, attendance, announcements and the
 * class discussion (so they stay separate for every class), and runs a learning path of EXISTING courses
 * (mentorship_program_courses), each opening in a week of the program (classes set up earlier: a month):
 *  - completed / in progress / available: the learner has the course (bought before or now, included, unlocked);
 *  - upcoming: its date has not come yet;
 *  - waiting: its date came, but the course before it is not finished yet (a path is taken in order);
 *  - payment required: the date came, the course is paid and the learner does not have it yet (one purchase
 *    counts for every class that uses the course, so nobody pays twice);
 *  - locked: the registration is not accepted, or the class ended for the learner.
 * Included / free courses open by themselves on their date; staff can open a course early ("unlock"), extend one
 * learner's time, record a payment made outside the site (admins), and add a learner directly.
 * A pending learner who buys the first paid course after registering is accepted at once (seats permitting).
 */
import { prisma, newId, now } from "@/lib/db";
import { ApiError, Err } from "@/lib/api/errors";
import { can, type AuthUser } from "@/lib/auth/request";
import { isUuid } from "@/lib/uuid";
import { decodeHtmlEntities } from "@/lib/html-entities";
import { hasCourseAccess, findBestEnrollment } from "@/server/enrollment-status";
import { withLegacyPrice } from "@/server/legacy-prices";
import { fromMinor, toMinor } from "@/server/money";
import { userPhotoUrl } from "@/server/legacy-uploads";
import { courseCoverUrl } from "@/server/services/courses";
import { notifyNow } from "@/server/notify";
import * as manualEnroll from "@/server/services/manual-enroll";
import { canManageClasses, canManageLearners, enroll, managedProgram } from "@/server/services/mentorship";

// ───────────────────────── dates ─────────────────────────

const DAY = 86_400_000;
const iso = (d: Date | null | undefined) => (d ? d.toISOString().slice(0, 10) : null);
function today() {
  const d = new Date();
  return new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate()));
}
function addMonths(d: Date, n: number) {
  const out = new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth() + n, 1));
  const last = new Date(Date.UTC(out.getUTCFullYear(), out.getUTCMonth() + 1, 0)).getUTCDate();
  out.setUTCDate(Math.min(d.getUTCDate(), last));
  return out;
}
function monthsBetween(a: Date, b: Date) {
  let m = (b.getUTCFullYear() - a.getUTCFullYear()) * 12 + (b.getUTCMonth() - a.getUTCMonth());
  if (b.getUTCDate() < a.getUTCDate()) m--;
  return m;
}

const addDays = (d: Date, n: number) => new Date(d.getTime() + n * DAY);

/** weeks (the default) or months (classes set up before weeks existed, until the team enters weeks) */
type ProgramDates = { startsOn: Date | null; months: number | null; weeks: number | null; endsOn: Date | null };
type PathTiming = { month: number | null; week: number | null };

/** a class counts in weeks unless it was set up in months only */
function usesWeeks(p: ProgramDates, path: PathTiming[] = []) {
  if (p.weeks || path.some((c) => c.week)) return true;
  return !(p.months || path.some((c) => c.month));
}

/** the class end: its end date, else start + length (the last day of the last week); null = open-ended */
export function programEnd(p: ProgramDates): Date | null {
  if (p.endsOn) return p.endsOn;
  if (p.startsOn && p.weeks) return addDays(p.startsOn, p.weeks * 7 - 1);
  if (p.startsOn && p.months) return addMonths(p.startsOn, p.months);
  return null;
}
/** the length for the "3 of 12 weeks" bar */
function programLength(p: ProgramDates, path: PathTiming[], weekly: boolean): number | null {
  if (weekly) {
    if (p.weeks) return p.weeks;
    if (p.startsOn && p.endsOn) return Math.max(1, Math.ceil((Math.round((p.endsOn.getTime() - p.startsOn.getTime()) / DAY) + 1) / 7));
    return Math.max(0, ...path.map((c) => c.week ?? 0)) || null;
  }
  if (p.months) return p.months;
  if (p.startsOn && p.endsOn) return Math.max(1, monthsBetween(p.startsOn, p.endsOn) + (p.endsOn.getUTCDate() >= p.startsOn.getUTCDate() ? 0 : 1));
  return Math.max(0, ...path.map((c) => c.month ?? 0)) || null;
}
/** the date a course of the path opens (null = as soon as the learner is accepted) */
function unlockDate(p: ProgramDates, c: PathTiming & { unlockOn: Date | null }): Date | null {
  if (c.unlockOn) return c.unlockOn;
  if (p.startsOn && c.week && c.week > 1) return addDays(p.startsOn, (c.week - 1) * 7);
  if (p.startsOn && !c.week && c.month && c.month > 1) return addMonths(p.startsOn, c.month - 1);
  if (p.startsOn) return p.startsOn;
  return null;
}
/** "Week 3", or "Month 2" for a class still set up in months, else "Step 4" */
export function stageLabel(s: { week: number | null; month: number | null; position: number }) {
  return s.week ? `Week ${s.week}` : s.month ? `Month ${s.month}` : `Step ${s.position}`;
}
/** the last day a learner can use the class (their extension wins over the class end) */
function learnerEnd(p: ProgramDates, accessUntil: Date | null): Date | null {
  const end = programEnd(p);
  if (!end) return null;
  return accessUntil && accessUntil > end ? accessUntil : end;
}
const ended = (end: Date | null) => !!end && today().getTime() > end.getTime();
/** midnight (UTC ms) of the calendar day in Mogadishu (UTC+3, no daylight saving) */
const mogadishuDay = (d: Date) => {
  const m = new Date(d.getTime() + 3 * 3_600_000);
  return Date.UTC(m.getUTCFullYear(), m.getUTCMonth(), m.getUTCDate());
};

// ───────────────────────── the path ─────────────────────────

type PathCourse = {
  courseId: string;
  position: number;
  month: number | null;
  week: number | null;
  unlockOn: Date | null;
  included: boolean;
  slug: string;
  title: string;
  cover: string | null;
  deleted: boolean;
  /** cents; 0 = free */
  priceMinor: number;
  listMinor: number;
};

async function loadPath(programId: string): Promise<PathCourse[]> {
  const rows = await prisma.mentorshipProgramCourse.findMany({
    where: { programId },
    orderBy: [{ position: "asc" }],
    include: { course: { select: { id: true, slug: true, title: true, coverUrl: true, legacyThumbnailId: true, deletedAt: true } } },
  });
  const ids = rows.map((r) => r.courseId);
  const pricing = ids.length
    ? await prisma.coursePricing.findMany({ where: { courseId: { in: ids }, isActive: true, deletedAt: null }, orderBy: { updatedAt: "desc" } })
    : [];
  const price = new Map<string, { now: number; list: number }>();
  for (const raw of pricing) {
    if (price.has(raw.courseId)) continue;
    const p = withLegacyPrice(raw);
    if (!p || p.isFree) {
      price.set(raw.courseId, { now: 0, list: 0 });
      continue;
    }
    const list = toMinor(p.price);
    const sale = p.discountPrice != null ? toMinor(p.discountPrice) : list;
    price.set(raw.courseId, { now: Math.min(list, sale), list });
  }
  return rows.map((r) => ({
    courseId: r.courseId,
    position: r.position,
    month: r.month,
    week: r.week,
    unlockOn: r.unlockOn,
    included: r.included,
    slug: r.course.slug,
    title: decodeHtmlEntities(r.course.title),
    cover: courseCoverUrl(r.course),
    deleted: !!r.course.deletedAt,
    priceMinor: price.get(r.courseId)?.now ?? 0,
    listMinor: price.get(r.courseId)?.list ?? 0,
  }));
}

type CourseProgress = { done: number; total: number; access: boolean; finished: boolean; enrolledAt: Date | null; paid: boolean };

/** lessons done / total and access, for several learners and courses at once */
async function progressMap(userIds: string[], courseIds: string[]) {
  const out = new Map<string, CourseProgress>(); // `${userId}:${courseId}`
  if (!userIds.length || !courseIds.length) return out;
  const [lessons, done, enrollments] = await Promise.all([
    prisma.lesson.findMany({
      where: { deletedAt: null, section: { courseId: { in: courseIds }, deletedAt: null } },
      select: { id: true, section: { select: { courseId: true } } },
    }),
    prisma.lessonProgress.findMany({
      where: { userId: { in: userIds }, completed: true, deletedAt: null, lesson: { deletedAt: null, section: { courseId: { in: courseIds }, deletedAt: null } } },
      select: { userId: true, lesson: { select: { section: { select: { courseId: true } } } } },
    }),
    prisma.enrollment.findMany({
      where: { userId: { in: userIds }, courseId: { in: courseIds }, deletedAt: null },
      select: { userId: true, courseId: true, status: true, paymentStatus: true, completedAt: true, enrolledAt: true, sourceStatus: true },
    }),
  ]);
  const totals = new Map<string, number>();
  for (const l of lessons) totals.set(l.section.courseId, (totals.get(l.section.courseId) ?? 0) + 1);
  const get = (u: string, c: string) => {
    const k = `${u}:${c}`;
    let v = out.get(k);
    if (!v) out.set(k, (v = { done: 0, total: totals.get(c) ?? 0, access: false, finished: false, enrolledAt: null, paid: false }));
    return v;
  };
  for (const d of done) get(d.userId, d.lesson.section.courseId).done++;
  for (const e of enrollments) {
    if (!hasCourseAccess(e)) continue;
    const v = get(e.userId, e.courseId);
    v.access = true;
    if (e.completedAt) v.finished = true;
    if (!v.enrolledAt || e.enrolledAt < v.enrolledAt) v.enrolledAt = e.enrolledAt;
    if (e.paymentStatus.toLowerCase() === "paid" && e.sourceStatus !== "mentorship") v.paid = true;
  }
  for (const u of userIds) for (const c of courseIds) {
    const v = get(u, c);
    if (v.total > 0 && v.done >= v.total) v.finished = true;
  }
  return out;
}

/**
 * waiting: the course's date came, but the learner has not finished the course before it yet — a path is
 * taken in order (staff can still open a course early with "unlock"; a course the learner owns stays open).
 */
export type StageStatus = "completed" | "in_progress" | "available" | "payment_required" | "waiting" | "upcoming" | "locked";

type Reg = { id: string; userId: string; status: string; accessUntil: Date | null; createdAt: Date | null };

/** where today falls in a course's scheduled time (opens → the day before the next course opens) */
function period(opens: Date | null, closes: Date | null, t: number) {
  if (!opens) return { period: null, days_left: null, period_percent: 0 };
  if (t < opens.getTime()) return { period: "future" as const, days_left: null, period_percent: 0 };
  if (closes && t > closes.getTime()) return { period: "past" as const, days_left: 0, period_percent: 100 };
  if (!closes) return { period: "current" as const, days_left: null, period_percent: 0 };
  const total = Math.round((closes.getTime() - opens.getTime()) / DAY) + 1;
  const gone = Math.round((t - opens.getTime()) / DAY) + 1;
  return { period: "current" as const, days_left: Math.max(0, total - gone), period_percent: Math.round((gone / total) * 100) };
}

function stagesFor(
  p: ProgramDates,
  path: PathCourse[],
  reg: Reg | null,
  prog: Map<string, CourseProgress>,
  unlocked: Set<string>,
  opts: { prices: boolean }
) {
  const end = learnerEnd(p, reg?.accessUntil ?? null);
  const over = ended(end);
  const t = today().getTime();
  const live = path.filter((c) => !c.deleted);
  const dates = live.map((c) => unlockDate(p, c));
  const classEnd = programEnd(p);
  // the previous course of the path is finished (a course without lessons cannot be finished: having it counts)
  let previousDone = true;
  return live.map((c, i) => {
      const pr = reg ? prog.get(`${reg.userId}:${c.courseId}`) : undefined;
      const date = dates[i];
      const due = !date || date.getTime() <= t;
      const free = c.included || c.priceMinor === 0;
      let status: StageStatus;
      if (pr?.access) status = pr.finished ? "completed" : pr.done > 0 ? "in_progress" : "available";
      else if (!reg || reg.status !== "accepted" || over) status = "locked";
      else if (unlocked.has(c.courseId)) status = "available";
      else if (!due) status = "upcoming";
      else if (!previousDone) status = "waiting";
      else status = free ? "available" : "payment_required";
      previousDone = status === "completed" || (!!pr?.access && pr.total === 0);
      const percent = pr?.access ? (pr.finished ? 100 : pr.total ? Math.round((pr.done / pr.total) * 100) : 0) : 0;
      // the course's time: until the day before a later course opens, the last one until the class ends
      const next = dates.slice(i + 1).find((d) => d && date && d.getTime() > date.getTime());
      const closes = next ? addDays(next, -1) : classEnd && date && classEnd.getTime() >= date.getTime() ? classEnd : null;
      return {
        course_id: c.courseId,
        slug: c.slug,
        title: c.title,
        cover_url: c.cover,
        position: i + 1,
        month: c.month,
        week: c.week,
        unlock_on: iso(date),
        closes_on: iso(closes),
        ...period(date, closes, t),
        included: c.included,
        is_paid: !c.included && c.priceMinor > 0,
        ...(opts.prices ? { price: c.included ? 0 : Number(fromMinor(c.priceMinor)), list_price: Number(fromMinor(c.listMinor)) } : {}),
        status,
        percent,
        done_lessons: pr?.access ? pr.done : 0,
        total_lessons: pr?.total ?? 0,
        unlocked: unlocked.has(c.courseId),
        paid: !!pr?.paid,
      };
    });
}
export type Stage = ReturnType<typeof stagesFor>[number];

function dualProgress(p: ProgramDates, stages: Stage[], path: PathCourse[]) {
  const completion = stages.length ? Math.round(stages.reduce((n, s) => n + s.percent, 0) / stages.length) : 0;
  const weekly = usesWeeks(p, path);
  const total = programLength(p, path, weekly);
  let elapsed = 0;
  if (p.startsOn && total) {
    const t = today();
    const passed = weekly ? Math.floor(Math.round((t.getTime() - p.startsOn.getTime()) / DAY) / 7) : monthsBetween(p.startsOn, t);
    elapsed = t < p.startsOn ? 0 : Math.min(total, passed + 1);
  }
  return {
    completion_percent: completion,
    completed_courses: stages.filter((s) => s.status === "completed").length,
    total_courses: stages.length,
    duration_unit: weekly ? ("weeks" as const) : ("months" as const),
    duration_elapsed: elapsed,
    duration_total: total,
    duration_percent: total ? Math.round((elapsed / total) * 100) : 0,
  };
}

// ───────────────────────── keeping access in step (lazy, on every view + nightly) ─────────────────────────

type ProgramForSync = ProgramDates & { id: string; courseId: string; seats: number | null; isOpen: boolean; deletedAt: Date | null };

/**
 * Applies the class rules for one learner: a pending learner who bought the first paid course after registering
 * is accepted; included / free / unlocked courses whose date came are opened; the class room (hidden course)
 * closes after the learner's end date and opens again when staff extend it. Never throws.
 */
export async function syncLearner(p: ProgramForSync, reg: Reg, path?: PathCourse[]) {
  try {
    path ??= await loadPath(p.id);
    const live = path.filter((c) => !c.deleted);
    let status = reg.status;
    // 1. paid → in
    if (status === "pending" && reg.createdAt) {
      const firstPaid = live.find((c) => !c.included && c.priceMinor > 0);
      if (firstPaid) {
        const e = await findBestEnrollment(reg.userId, firstPaid.courseId);
        if (e && hasCourseAccess(e) && e.paymentStatus.toLowerCase() === "paid" && e.enrolledAt >= reg.createdAt) {
          const taken = p.seats != null ? await prisma.mentorshipRegistration.count({ where: { programId: p.id, status: "accepted" } }) : 0;
          if (p.seats == null || taken < p.seats) {
            await prisma.mentorshipRegistration.update({ where: { id: reg.id }, data: { status: "accepted", reviewedAt: now(), updatedAt: now() } });
            await enroll(reg.userId, p.courseId);
            status = "accepted";
          }
        }
      }
    }
    if (status !== "accepted") return status;
    const end = learnerEnd(p, reg.accessUntil);
    const t = now();
    // 2. the class room follows the class dates
    if (ended(end)) {
      await prisma.enrollment.updateMany({
        where: { userId: reg.userId, courseId: p.courseId, sourceStatus: "mentorship", status: "active", deletedAt: null },
        data: { status: "expired", updatedAt: t },
      });
      return status;
    }
    await prisma.enrollment.updateMany({
      where: { userId: reg.userId, courseId: p.courseId, sourceStatus: "mentorship", status: "expired", deletedAt: null },
      data: { status: "active", updatedAt: t },
    });
    // 3. courses that open by themselves now: opened by staff, or included / free whose date came and whose
    //    previous course is finished (stagesFor marks exactly those "available" without access)
    const unlocked = new Set((await prisma.mentorshipUnlock.findMany({ where: { registrationId: reg.id }, select: { courseId: true } })).map((u) => u.courseId));
    const prog = await progressMap([reg.userId], live.map((c) => c.courseId));
    for (const s of stagesFor(p, live, { ...reg, status }, prog, unlocked, { prices: false })) {
      if (s.status === "available" && !prog.get(`${reg.userId}:${s.course_id}`)?.access) await enroll(reg.userId, s.course_id);
    }
    return status;
  } catch (e) {
    console.error("[mentorship sync]", (e as Error)?.message);
    return reg.status;
  }
}

async function programRow(where: { id: string } | { slug: string }) {
  return prisma.mentorshipProgram.findFirst({
    where: { ...where, deletedAt: null },
    include: { course: { select: { id: true, slug: true, title: true, instructorId: true, instructor: { select: { id: true, name: true, avatarUrl: true } } } } },
  });
}

// ───────────────────────── student workspace: My Learning → Mentorship ─────────────────────────

/** GET me/mentorship — every class the learner registered for, with both progress bars */
export async function myClasses(user: AuthUser) {
  const regs = await prisma.mentorshipRegistration.findMany({
    where: { userId: user.user_id, program: { deletedAt: null } },
    orderBy: { createdAt: "desc" },
    include: { program: { include: { course: { select: { slug: true, instructor: { select: { name: true } } } } } } },
  });
  const out = [];
  for (const r of regs) {
    const path = await loadPath(r.programId);
    const status = await syncLearner(r.program, r, path);
    const prog = await progressMap([user.user_id], path.map((c) => c.courseId));
    const unlocked = new Set((await prisma.mentorshipUnlock.findMany({ where: { registrationId: r.id }, select: { courseId: true } })).map((u) => u.courseId));
    const stages = stagesFor(r.program, path, { ...r, status }, prog, unlocked, { prices: false });
    const end = learnerEnd(r.program, r.accessUntil);
    out.push({
      slug: r.program.slug,
      title: r.program.title,
      cover_url: r.program.coverUrl,
      mentor_name: decodeHtmlEntities(r.program.course.instructor.name),
      status,
      ended: status === "accepted" && ended(end),
      ends_on: iso(end),
      progress: dualProgress(r.program, stages, path),
      current: stages.find((s) => s.status === "in_progress" || s.status === "available" || s.status === "payment_required")?.title ?? null,
    });
  }
  return { data: out };
}

/** GET me/mentorship/:slug — Overview | Learning path | Live sessions | Attendance | Discussion | Announcements | Payments */
export async function myClass(user: AuthUser, slug: string) {
  const p = await programRow({ slug: decodeURIComponent(slug).slice(0, 220) });
  if (!p) throw Err.notFound("program not found");
  const reg = await prisma.mentorshipRegistration.findUnique({ where: { programId_userId: { programId: p.id, userId: user.user_id } } });
  if (!reg) throw Err.notFound("you are not registered for this program");
  const path = await loadPath(p.id);
  const status = await syncLearner(p, reg, path);
  const [prog, unlockRows, sessions] = await Promise.all([
    progressMap([user.user_id], path.map((c) => c.courseId)),
    prisma.mentorshipUnlock.findMany({ where: { registrationId: reg.id }, select: { courseId: true } }),
    prisma.liveSession.findMany({
      where: { courseId: p.courseId, status: { not: "cancelled" } },
      orderBy: { startsAt: "asc" },
      select: { id: true, title: true, startsAt: true, durationMin: true, endedAt: true },
    }),
  ]);
  const stages = stagesFor(p, path, { ...reg, status }, prog, new Set(unlockRows.map((u) => u.courseId)), { prices: true });
  const end = learnerEnd(p, reg.accessUntil);
  // attendance: past sessions since the learner joined
  const nowMs = Date.now();
  const past = sessions.filter((s) => s.endedAt || s.startsAt.getTime() + s.durationMin * 60_000 < nowMs);
  const mine = past.length
    ? await prisma.liveSessionAttendance.findMany({ where: { userId: user.user_id, sessionId: { in: past.map((s) => s.id) } }, select: { sessionId: true, firstJoinedAt: true } })
    : [];
  const attended = new Map(mine.map((a) => [a.sessionId, a.firstJoinedAt]));
  const since = reg.reviewedAt ?? reg.createdAt ?? new Date(0);
  const counted = past.filter((s) => s.startsAt >= new Date(since.getTime() - DAY));
  const next = sessions.find((s) => !s.endedAt && s.startsAt.getTime() + s.durationMin * 60_000 >= nowMs) ?? null;
  return {
    data: {
      slug: p.slug,
      title: p.title,
      tagline: p.tagline,
      cover_url: p.coverUrl,
      mentor: { name: decodeHtmlEntities(p.course.instructor.name), avatar_url: userPhotoUrl(p.course.instructor.id, p.course.instructor.avatarUrl) },
      status,
      starts_on: iso(p.startsOn),
      ends_on: iso(end),
      ended: status === "accepted" && ended(end),
      schedule: p.schedule,
      duration: p.duration,
      // the class room: live sessions, announcements and the discussion of this class only
      class_course: status === "accepted" && !ended(end) ? { id: p.courseId, slug: p.course.slug } : null,
      progress: dualProgress(p, stages, path),
      stages,
      next_live: next ? { id: next.id, title: next.title, starts_at: next.startsAt.toISOString() } : null,
      attendance: {
        sessions: counted.length,
        attended: counted.filter((s) => attended.has(s.id)).length,
        percent: counted.length ? Math.round((counted.filter((s) => attended.has(s.id)).length / counted.length) * 100) : 0,
        history: counted
          .slice()
          .reverse()
          .map((s) => ({ id: s.id, title: s.title, starts_at: s.startsAt.toISOString(), attended: attended.has(s.id), joined_at: attended.get(s.id)?.toISOString() ?? null })),
      },
    },
  };
}

// ───────────────────────── team workspace: Mentorship Management → class ─────────────────────────

/** GET admin/mentorship/:id — Overview + the learning path (prices for admins only: the team sees no money) */
export async function getClass(user: AuthUser, id: string) {
  const p = await managedProgram(user, id, "view");
  const path = await loadPath(p.id);
  const regs = await prisma.mentorshipRegistration.findMany({ where: { programId: p.id } });
  const accepted = regs.filter((r) => r.status === "accepted");
  const prog = await progressMap(accepted.map((r) => r.userId), path.map((c) => c.courseId));
  const unlocks = await unlockSets(accepted.map((r) => r.id));
  const avg = (xs: number[]) => (xs.length ? Math.round(xs.reduce((a, b) => a + b, 0) / xs.length) : 0);
  const perLearner = accepted.map((r) => dualProgress(p, stagesFor(p, path, r, prog, unlocks.get(r.id) ?? new Set(), { prices: false }), path).completion_percent);
  // the next session that has not finished yet (a live one counts)
  const next =
    (
      await prisma.liveSession.findMany({
        where: { courseId: p.courseId, status: "scheduled", endedAt: null, startsAt: { gte: new Date(Date.now() - 8 * 3_600_000) } },
        orderBy: { startsAt: "asc" },
        take: 20,
        select: { id: true, title: true, startsAt: true, durationMin: true },
      })
    ).find((s) => s.startsAt.getTime() + s.durationMin * 60_000 > Date.now()) ?? null;
  const end = programEnd(p);
  return {
    data: {
      id: p.id,
      slug: p.slug,
      title: p.title,
      starts_on: iso(p.startsOn),
      ends_on: iso(end),
      months: p.months,
      weeks: p.weeks,
      class_course: { id: p.courseId, slug: p.course.slug },
      mentor: { id: p.course.instructor.id, name: decodeHtmlEntities(p.course.instructor.name) },
      is_open: p.isOpen,
      approval: p.approval,
      seats: p.seats,
      reminders: reminderSettings(p.reminders),
      registrations: {
        pending: regs.filter((r) => r.status === "pending").length,
        accepted: accepted.length,
        declined: regs.filter((r) => r.status === "declined").length,
      },
      average_completion: avg(perLearner),
      progress: dualProgress(p, stagesFor(p, path, null, new Map(), new Set(), { prices: false }), path),
      next_live: next ? { id: next.id, title: next.title, starts_at: next.startsAt.toISOString() } : null,
      can_see_money: user.role === "admin",
      /** only the admin changes a class; an assigned instructor sees it read-only */
      can_manage: canManageClasses(user),
      /** admin and staff: accept learners, add them, activate courses paid by hand */
      can_manage_learners: canManageLearners(user),
      path: stagesFor(p, path, null, new Map(), new Set(), { prices: user.role === "admin" }).map((s) => ({
        course_id: s.course_id,
        slug: s.slug,
        title: s.title,
        cover_url: s.cover_url,
        month: s.month,
        week: s.week,
        unlock_on: s.unlock_on,
        closes_on: s.closes_on,
        included: s.included,
        is_paid: s.is_paid,
        ...(user.role === "admin" ? { price: s.price } : {}),
        // the explicit date (when set), for the editor
        fixed_date: iso(path.find((c) => c.courseId === s.course_id)?.unlockOn ?? null),
      })),
    },
  };
}

function wholeNumber(v: unknown, max: number, message: string): number | null {
  if (v === null || v === undefined || String(v).trim() === "") return null;
  const n = Math.floor(Number(v));
  if (!Number.isFinite(n) || n < 1 || n > max) throw Err.invalidInput(message);
  return n;
}

async function unlockSets(regIds: string[]) {
  const rows = regIds.length ? await prisma.mentorshipUnlock.findMany({ where: { registrationId: { in: regIds } }, select: { registrationId: true, courseId: true } }) : [];
  const m = new Map<string, Set<string>>();
  for (const r of rows) {
    if (!m.has(r.registrationId)) m.set(r.registrationId, new Set());
    m.get(r.registrationId)!.add(r.courseId);
  }
  return m;
}

/** PUT admin/mentorship/:id/courses {courses:[{course_id, week, month, unlock_on, included}]} — the learning path, in order */
export async function setCourses(user: AuthUser, id: string, input: { courses?: unknown }) {
  const p = await managedProgram(user, id);
  const list = Array.isArray(input.courses) ? input.courses : null;
  if (!list) throw Err.invalidInput("send the list of courses");
  if (list.length > 60) throw Err.invalidInput("at most 60 courses in a class");
  const seen = new Set<string>();
  const rows = list.map((raw, i) => {
    const r = (raw ?? {}) as { course_id?: unknown; week?: unknown; month?: unknown; unlock_on?: unknown; included?: unknown };
    const courseId = String(r.course_id ?? "");
    if (!isUuid(courseId)) throw Err.invalidInput("choose the courses from the list");
    if (courseId === p.courseId) throw Err.invalidInput("the class room cannot be a course of its own path");
    if (seen.has(courseId)) throw Err.invalidInput("a course is in the list twice");
    seen.add(courseId);
    const week = wholeNumber(r.week, 260, "the week must be 1–260");
    // a month is kept only for a course without a week (classes set up before weeks existed)
    const month = week ? null : wholeNumber(r.month, 60, "the month must be 1–60");
    let unlockOn: Date | null = null;
    const u = String(r.unlock_on ?? "").trim();
    if (u) {
      if (!/^\d{4}-\d{2}-\d{2}$/.test(u) || Number.isNaN(new Date(`${u}T00:00:00Z`).getTime())) throw Err.invalidInput("an opening date is not valid");
      unlockOn = new Date(`${u}T00:00:00Z`);
    }
    return { programId: p.id, courseId, position: i, month, week, unlockOn, included: r.included === true };
  });
  if (rows.length) {
    const found = await prisma.course.count({ where: { id: { in: rows.map((r) => r.courseId) }, deletedAt: null } });
    if (found !== rows.length) throw Err.invalidInput("a course of the list was not found");
    const hidden = await prisma.mentorshipProgram.count({ where: { courseId: { in: rows.map((r) => r.courseId) } } });
    if (hidden) throw Err.invalidInput("the room of another class cannot be used as a course");
  }
  await prisma.$transaction([
    prisma.mentorshipProgramCourse.deleteMany({ where: { programId: p.id } }),
    ...(rows.length ? [prisma.mentorshipProgramCourse.createMany({ data: rows })] : []),
    prisma.mentorshipProgram.update({ where: { id: p.id }, data: { updatedAt: now() } }),
  ]);
  return getClass(user, id);
}

/** GET admin/mentorship/course-options?q= — existing courses to reuse in a path (never the class rooms) */
export async function courseOptions(user: AuthUser, q: string) {
  if (!canManageClasses(user)) throw Err.forbidden();
  const term = q.trim().slice(0, 100);
  const rows = await prisma.course.findMany({
    where: {
      deletedAt: null,
      status: { in: ["published", "private"] },
      mentorship: { is: null },
      ...(term ? { title: { contains: term, mode: "insensitive" as const } } : {}),
    },
    orderBy: [{ title: "asc" }],
    take: 30,
    select: { id: true, slug: true, title: true, status: true, coverUrl: true, legacyThumbnailId: true, instructor: { select: { name: true } } },
  });
  return { data: rows.map((c) => ({ id: c.id, slug: c.slug, title: decodeHtmlEntities(c.title), status: c.status, cover_url: courseCoverUrl(c), instructor_name: c.instructor?.name ?? null })) };
}

/** GET admin/mentorship/:id/students — every accepted learner: progress, attendance, path, time left */
export async function students(user: AuthUser, id: string) {
  const p = await managedProgram(user, id, "view");
  const path = await loadPath(p.id);
  const regs = await prisma.mentorshipRegistration.findMany({
    where: { programId: p.id },
    orderBy: { createdAt: "desc" },
    include: { user: { select: { id: true, name: true, email: true, phone: true, avatarUrl: true } } },
  });
  for (const r of regs) if (r.status !== "declined") r.status = await syncLearner(p, r, path);
  const ids = regs.map((r) => r.userId);
  const [prog, unlocks, att] = await Promise.all([progressMap(ids, path.map((c) => c.courseId)), unlockSets(regs.map((r) => r.id)), attendanceRows(p.courseId)]);
  return {
    data: regs.map((r) => {
      const stages = stagesFor(p, path, r, prog, unlocks.get(r.id) ?? new Set(), { prices: false });
      const a = att.forUser(r.userId, r.reviewedAt ?? r.createdAt);
      const end = learnerEnd(p, r.accessUntil);
      return {
        id: r.id,
        status: r.status,
        source: r.source ?? "page",
        phone: r.phone || r.user.phone || null,
        phone_verified: r.phoneVerified,
        motivation: r.motivation,
        created_at: r.createdAt,
        reviewed_at: r.reviewedAt,
        access_until: iso(r.accessUntil),
        ends_on: iso(end),
        ended: r.status === "accepted" && ended(end),
        user: { id: r.user.id, name: decodeHtmlEntities(r.user.name), email: r.user.email, avatar_url: userPhotoUrl(r.user.id, r.user.avatarUrl) },
        progress: dualProgress(p, stages, path),
        attendance: a,
        stages: stages.map((s) => ({ course_id: s.course_id, title: s.title, status: s.status, percent: s.percent, unlocked: s.unlocked, paid: s.paid })),
      };
    }),
  };
}

/** GET admin/mentorship/people?q= — find an account to add (the team: name / e-mail / phone; instructors: exact e-mail or phone) */
export async function findPeople(user: AuthUser, q: string) {
  if (!canManageLearners(user)) throw Err.forbidden();
  const term = q.trim().slice(0, 120);
  if (term.length < 3) return { data: [] };
  const digits = term.replace(/\D/g, "");
  const exact = !can(user, "catalog");
  const phoneTail = digits.length >= 7 ? digits.slice(-9) : null;
  const rows = await prisma.user.findMany({
    where: {
      deletedAt: null,
      isActive: true,
      OR: exact
        ? [{ email: { equals: term, mode: "insensitive" } }, ...(phoneTail ? [{ phone: { endsWith: phoneTail } }, { whatsappPhone: { endsWith: phoneTail } }] : [])]
        : [
            { name: { contains: term, mode: "insensitive" } },
            { email: { contains: term, mode: "insensitive" } },
            ...(phoneTail ? [{ phone: { contains: phoneTail } }, { whatsappPhone: { contains: phoneTail } }] : []),
          ],
    },
    take: 10,
    select: { id: true, name: true, email: true, phone: true, avatarUrl: true },
  });
  return { data: rows.map((u) => ({ id: u.id, name: decodeHtmlEntities(u.name), email: u.email, phone: u.phone, avatar_url: userPhotoUrl(u.id, u.avatarUrl) })) };
}

/** POST admin/mentorship/:id/students {user_id} — private enrollment: the team adds a learner (accepted at once) */
export async function addStudent(user: AuthUser, id: string, input: { user_id?: unknown }) {
  const p = await managedProgram(user, id, "learners");
  const userId = String(input.user_id ?? "");
  if (!isUuid(userId)) throw Err.invalidInput("choose the learner");
  const person = await prisma.user.findFirst({ where: { id: userId, deletedAt: null }, select: { id: true, phone: true } });
  if (!person) throw Err.notFound("learner not found");
  const existing = await prisma.mentorshipRegistration.findUnique({ where: { programId_userId: { programId: p.id, userId } } });
  if (existing?.status !== "accepted" && p.seats != null) {
    const taken = await prisma.mentorshipRegistration.count({ where: { programId: p.id, status: "accepted" } });
    if (taken >= p.seats) throw new ApiError(409, "program_full", "All seats are taken — add seats to the program first");
  }
  const t = now();
  if (existing) {
    await prisma.mentorshipRegistration.update({ where: { id: existing.id }, data: { status: "accepted", reviewedBy: user.user_id, reviewedAt: t, updatedAt: t } });
  } else {
    await prisma.mentorshipRegistration.create({
      data: { id: newId(), programId: p.id, userId, phone: person.phone, status: "accepted", source: "staff", reviewedBy: user.user_id, reviewedAt: t, createdAt: t, updatedAt: t },
    });
  }
  await enroll(userId, p.courseId);
  const reg = (await prisma.mentorshipRegistration.findUnique({ where: { programId_userId: { programId: p.id, userId } } }))!;
  await syncLearner(p, reg);
  return { ok: true };
}

async function managedRegistration(user: AuthUser, registrationId: string) {
  if (!isUuid(registrationId)) throw Err.notFound("registration not found");
  const r = await prisma.mentorshipRegistration.findUnique({
    where: { id: registrationId },
    include: { program: { include: { course: { select: { instructorId: true } } } } },
  });
  if (!r || r.program.deletedAt) throw Err.notFound("registration not found");
  if (!canManageLearners(user)) throw Err.forbidden();
  return r;
}

/** PATCH admin/mentorship/registrations/:id {access_until} — more time for one learner (empty = the class dates) */
export async function extend(user: AuthUser, registrationId: string, input: { access_until?: unknown }) {
  const r = await managedRegistration(user, registrationId);
  const s = String(input.access_until ?? "").trim();
  let until: Date | null = null;
  if (s) {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(s) || Number.isNaN(new Date(`${s}T00:00:00Z`).getTime())) throw Err.invalidInput("the date is not valid");
    until = new Date(`${s}T00:00:00Z`);
  }
  const updated = await prisma.mentorshipRegistration.update({ where: { id: r.id }, data: { accessUntil: until, updatedAt: now() } });
  await syncLearner(r.program, updated);
  return { ok: true, access_until: iso(until) };
}

/**
 * POST admin/mentorship/registrations/:id/unlock {course_id} — activate a course of the path for this learner now
 * (early, or paid by hand: staff use it without an amount; the admin can record the amount with recordPayment)
 */
export async function unlock(user: AuthUser, registrationId: string, input: { course_id?: unknown }) {
  const r = await managedRegistration(user, registrationId);
  if (r.status !== "accepted") throw Err.invalidInput("accept the learner first");
  const courseId = String(input.course_id ?? "");
  const inPath = isUuid(courseId) && (await prisma.mentorshipProgramCourse.findUnique({ where: { programId_courseId: { programId: r.programId, courseId } } }));
  if (!inPath) throw Err.invalidInput("the course is not in this class");
  await prisma.mentorshipUnlock.upsert({
    where: { registrationId_courseId: { registrationId: r.id, courseId } },
    create: { registrationId: r.id, courseId, unlockedBy: user.user_id, createdAt: now() },
    update: {},
  });
  await enroll(r.userId, courseId);
  return { ok: true };
}

/** POST admin/mentorship/registrations/:id/payment {course_id, amount, note} — admins: a payment made outside the site */
export async function recordPayment(user: AuthUser, registrationId: string, input: { course_id?: unknown; amount?: unknown; note?: unknown }, meta: { ip: string; userAgent: string }) {
  if (user.role !== "admin") throw Err.forbidden();
  const r = await managedRegistration(user, registrationId);
  const courseId = String(input.course_id ?? "");
  const inPath = isUuid(courseId) && (await prisma.mentorshipProgramCourse.findUnique({ where: { programId_courseId: { programId: r.programId, courseId } } }));
  if (!inPath) throw Err.invalidInput("the course is not in this class");
  const note = `Mentorship: ${r.program.title}${input.note ? ` — ${String(input.note).slice(0, 300)}` : ""}`;
  await manualEnroll.adminEnroll(user, { user_id: r.userId, course_id: courseId, amount: input.amount, note }, meta);
  await syncLearner(r.program, r);
  return { ok: true };
}

// ───────────────────────── attendance ─────────────────────────

async function attendanceRows(classCourseId: string) {
  const nowMs = Date.now();
  const sessions = (
    await prisma.liveSession.findMany({
      where: { courseId: classCourseId, status: { not: "cancelled" }, startsAt: { lte: new Date() } },
      orderBy: { startsAt: "asc" },
      select: { id: true, title: true, startsAt: true, durationMin: true, endedAt: true },
    })
  ).filter((s) => s.endedAt || s.startsAt.getTime() + s.durationMin * 60_000 < nowMs || s.startsAt.getTime() <= nowMs);
  const rows = sessions.length
    ? await prisma.liveSessionAttendance.findMany({ where: { sessionId: { in: sessions.map((s) => s.id) } }, select: { sessionId: true, userId: true, firstJoinedAt: true } })
    : [];
  const by = new Map<string, Map<string, Date>>();
  for (const r of rows) {
    if (!by.has(r.userId)) by.set(r.userId, new Map());
    by.get(r.userId)!.set(r.sessionId, r.firstJoinedAt);
  }
  return {
    sessions,
    joined: by,
    forUser(userId: string, since: Date | null) {
      const from = since ? since.getTime() - DAY : 0;
      const mine = sessions.filter((s) => s.startsAt.getTime() >= from);
      const got = mine.filter((s) => by.get(userId)?.has(s.id)).length;
      return { sessions: mine.length, attended: got, percent: mine.length ? Math.round((got / mine.length) * 100) : 0 };
    },
  };
}

/** GET admin/mentorship/:id/attendance — every past session × every learner, with the percentage */
export async function attendance(user: AuthUser, id: string) {
  const p = await managedProgram(user, id, "view");
  const regs = await prisma.mentorshipRegistration.findMany({
    where: { programId: p.id, status: "accepted" },
    include: { user: { select: { id: true, name: true, avatarUrl: true } } },
    orderBy: { createdAt: "asc" },
  });
  const a = await attendanceRows(p.courseId);
  const sessions = a.sessions.slice(-40);
  return {
    sessions: sessions.map((s) => ({
      id: s.id,
      title: s.title,
      starts_at: s.startsAt.toISOString(),
      attended: regs.filter((r) => a.joined.get(r.userId)?.has(s.id)).length,
      class_size: regs.length,
    })),
    learners: regs.map((r) => ({
      registration_id: r.id,
      name: decodeHtmlEntities(r.user.name),
      avatar_url: userPhotoUrl(r.user.id, r.user.avatarUrl),
      ...a.forUser(r.userId, r.reviewedAt ?? r.createdAt),
      marks: sessions.map((s) => {
        const at = a.joined.get(r.userId)?.get(s.id);
        const joinedClass = (r.reviewedAt ?? r.createdAt ?? new Date(0)).getTime() - DAY;
        return at ? "present" : s.startsAt.getTime() < joinedClass ? "before" : "absent";
      }),
    })),
    average: regs.length ? Math.round(regs.reduce((n, r) => n + a.forUser(r.userId, r.reviewedAt ?? r.createdAt).percent, 0) / regs.length) : 0,
  };
}

// ───────────────────────── payments ─────────────────────────

/** GET admin/mentorship/:id/payments — per learner, per paid course: paid / opened by staff / due / upcoming */
export async function payments(user: AuthUser, id: string) {
  const p = await managedProgram(user, id, "view");
  const path = (await loadPath(p.id)).filter((c) => !c.deleted && !c.included && c.priceMinor > 0);
  const p = await managedProgram(user, id);
  // the whole path decides each course's state (a paid course waits for the included course before it)
  const full = (await loadPath(p.id)).filter((c) => !c.deleted);
  const path = full.filter((c) => !c.included && c.priceMinor > 0);
  const isPaid = new Set(path.map((c) => c.courseId));
  const regs = await prisma.mentorshipRegistration.findMany({
    where: { programId: p.id, status: "accepted" },
    include: { user: { select: { id: true, name: true, avatarUrl: true } } },
    orderBy: { createdAt: "asc" },
  });
  const [prog, unlocks] = await Promise.all([progressMap(regs.map((r) => r.userId), full.map((c) => c.courseId)), unlockSets(regs.map((r) => r.id))]);
  const money = user.role === "admin";
  const rows = regs.map((r) => {
    const stages = stagesFor(p, full, r, prog, unlocks.get(r.id) ?? new Set(), { prices: money }).filter((s) => isPaid.has(s.course_id));
    const cells = stages.map((s) => ({
      course_id: s.course_id,
      state: s.paid
        ? "paid"
        : s.unlocked
          ? "unlocked"
          : s.status === "payment_required"
            ? "due"
            : s.status === "upcoming" || s.status === "waiting"
              ? s.status
              : s.status === "locked"
                ? "locked"
                : "owned",
      unlock_on: s.unlock_on,
    }));
    return {
      registration_id: r.id,
      name: decodeHtmlEntities(r.user.name),
      avatar_url: userPhotoUrl(r.user.id, r.user.avatarUrl),
      cells,
      paid: cells.filter((c) => c.state === "paid" || c.state === "owned").length,
      due: cells.filter((c) => c.state === "due").length,
      ...(money ? { due_amount: Number(fromMinor(stages.filter((s) => s.status === "payment_required" && !s.unlocked).reduce((n, s) => n + toMinor(s.price ?? 0), 0))) } : {}),
    };
  });
  return {
    can_see_money: money,
    courses: path.map((c) => ({ course_id: c.courseId, title: c.title, month: c.month, week: c.week, unlock_on: iso(unlockDate(p, c)), ...(money ? { price: Number(fromMinor(c.priceMinor)) } : {}) })),
    learners: rows,
    totals: { paid: rows.reduce((n, r) => n + r.paid, 0), due: rows.reduce((n, r) => n + r.due, 0) },
  };
}

// ───────────────────────── reports ─────────────────────────

/** GET admin/mentorship/:id/reports — enrollment, attendance, progress, completion, payments, engagement */
export async function reports(user: AuthUser, id: string) {
  const p = await managedProgram(user, id, "view");
  const path = await loadPath(p.id);
  const live = path.filter((c) => !c.deleted);
  const regs = await prisma.mentorshipRegistration.findMany({ where: { programId: p.id } });
  const accepted = regs.filter((r) => r.status === "accepted");
  const ids = accepted.map((r) => r.userId);
  const since30 = new Date(Date.now() - 30 * DAY);
  const since7 = new Date(Date.now() - 7 * DAY);
  const [prog, unlocks, att, messages, posters, announcements, activeRows] = await Promise.all([
    progressMap(ids, live.map((c) => c.courseId)),
    unlockSets(accepted.map((r) => r.id)),
    attendanceRows(p.courseId),
    prisma.courseDiscussionMessage.count({ where: { courseId: p.courseId, deletedAt: null, createdAt: { gte: since30 } } }),
    prisma.courseDiscussionMessage.groupBy({ by: ["userId"], where: { courseId: p.courseId, deletedAt: null, createdAt: { gte: since30 }, userId: { in: ids.length ? ids : ["00000000-0000-0000-0000-000000000000"] } } }),
    prisma.courseAnnouncement.count({ where: { courseId: p.courseId, deletedAt: null } }),
    ids.length
      ? prisma.lessonProgress.groupBy({ by: ["userId"], where: { userId: { in: ids }, updatedAt: { gte: since7 }, lesson: { section: { courseId: { in: live.map((c) => c.courseId) } } } } })
      : Promise.resolve([] as { userId: string }[]),
  ]);
  const stagesBy = accepted.map((r) => stagesFor(p, live, r, prog, unlocks.get(r.id) ?? new Set(), { prices: false }));
  const avg = (xs: number[]) => (xs.length ? Math.round(xs.reduce((a, b) => a + b, 0) / xs.length) : 0);
  return {
    enrollment: {
      pending: regs.filter((r) => r.status === "pending").length,
      accepted: accepted.length,
      declined: regs.filter((r) => r.status === "declined").length,
      added_by_staff: regs.filter((r) => r.source === "staff").length,
      verified_phones: regs.filter((r) => r.phoneVerified).length,
      seats: p.seats,
    },
    attendance: {
      sessions: att.sessions.length,
      average: avg(accepted.map((r) => att.forUser(r.userId, r.reviewedAt ?? r.createdAt).percent)),
    },
    progress: { average_completion: avg(stagesBy.map((s) => dualProgress(p, s, live).completion_percent)) },
    completion: live.map((c, i) => ({
      course_id: c.courseId,
      title: c.title,
      month: c.month,
      week: c.week,
      completed: stagesBy.filter((s) => s[i]?.status === "completed").length,
      in_progress: stagesBy.filter((s) => s[i]?.status === "in_progress").length,
      not_started: stagesBy.filter((s) => s[i]?.status === "available").length,
      waiting_payment: stagesBy.filter((s) => s[i]?.status === "payment_required").length,
      learners: accepted.length,
    })),
    payments: {
      paid: stagesBy.reduce((n, s) => n + s.filter((x) => x.is_paid && (x.paid || x.status === "completed" || x.status === "in_progress" || x.status === "available") && !x.unlocked).length, 0),
      due: stagesBy.reduce((n, s) => n + s.filter((x) => x.status === "payment_required").length, 0),
      unlocked_by_staff: stagesBy.reduce((n, s) => n + s.filter((x) => x.unlocked).length, 0),
    },
    engagement: {
      messages_30d: messages,
      learners_posting_30d: posters.length,
      announcements,
      active_learners_7d: activeRows.length,
    },
  };
}

// ───────────────────────── automated reminders ─────────────────────────

export type ReminderSettings = { live: boolean; payment: boolean; upcoming: boolean; upcoming_days: number; ending: boolean };
const DEFAULT_REMINDERS: ReminderSettings = { live: true, payment: true, upcoming: true, upcoming_days: 3, ending: true };

export function reminderSettings(raw: unknown): ReminderSettings {
  const r = (raw && typeof raw === "object" ? raw : {}) as Partial<ReminderSettings>;
  const days = Math.floor(Number(r.upcoming_days ?? DEFAULT_REMINDERS.upcoming_days));
  return {
    live: r.live ?? DEFAULT_REMINDERS.live,
    payment: r.payment ?? DEFAULT_REMINDERS.payment,
    upcoming: r.upcoming ?? DEFAULT_REMINDERS.upcoming,
    upcoming_days: Number.isFinite(days) ? Math.max(1, Math.min(14, days)) : 3,
    ending: r.ending ?? DEFAULT_REMINDERS.ending,
  };
}

/** PUT admin/mentorship/:id/reminders */
export async function saveReminders(user: AuthUser, id: string, input: Partial<ReminderSettings>) {
  const p = await managedProgram(user, id);
  const s = reminderSettings({ ...reminderSettings(p.reminders), ...input });
  await prisma.mentorshipProgram.update({ where: { id: p.id }, data: { reminders: s, updatedAt: now() } });
  return { reminders: s };
}

async function claim(programId: string, userId: string, kind: string, ref: string) {
  try {
    await prisma.mentorshipReminderLog.create({ data: { programId, userId, kind, ref: ref.slice(0, 120) } });
    return true;
  } catch {
    return false; // already sent
  }
}

/**
 * Nightly (cron/reminders): the class rules for every learner, then the reminders each class turned on —
 * live class today, payment due (on the day and then weekly, 3 times at most), a course opening in N days,
 * the class ending in 7 days. One message per learner, kind and event.
 */
export async function runMentorshipReminders(opts: { dryRun?: boolean; deadline?: number } = {}) {
  const programs = await prisma.mentorshipProgram.findMany({ where: { deletedAt: null } });
  let sent = 0;
  let synced = 0;
  const day = today();
  const dayMs = day.getTime();
  for (const p of programs) {
    if (opts.deadline && Date.now() > opts.deadline) break;
    const s = reminderSettings(p.reminders);
    const path = await loadPath(p.id);
    const regs = await prisma.mentorshipRegistration.findMany({ where: { programId: p.id, status: { in: ["accepted", "pending"] } } });
    if (!opts.dryRun) for (const r of regs) if (await syncLearner(p, r, path)) synced++;
    const accepted = await prisma.mentorshipRegistration.findMany({ where: { programId: p.id, status: "accepted" } });
    if (!accepted.length) continue;
    const link = `/dashboard/my-mentorship/${encodeURIComponent(p.slug)}`;
    const send = async (r: { userId: string }, kind: string, ref: string, title: string, body: string) => {
      if (opts.dryRun) return void sent++;
      if (!(await claim(p.id, r.userId, kind, ref))) return;
      await notifyNow({ userId: r.userId, kind: "mentorship", ref: `${p.id}:${kind}:${ref}`, title, body, link, email: { subject: title, lines: [body], cta: "Open my class" } }).catch(() => undefined);
      sent++;
    };
    const live = s.live
      ? await prisma.liveSession.findMany({
          where: { courseId: p.courseId, status: "scheduled", endedAt: null, startsAt: { gte: new Date(), lt: new Date(dayMs + 2 * DAY) } },
          select: { id: true, title: true, startsAt: true },
        })
      : [];
    const prog = await progressMap(accepted.map((r) => r.userId), path.map((c) => c.courseId));
    const unlocks = await unlockSets(accepted.map((r) => r.id));
    for (const r of accepted) {
      const end = learnerEnd(p, r.accessUntil);
      if (ended(end)) continue;
      for (const l of live) {
        // the day before and the day of (Mogadishu dates)
        const ahead = Math.round((mogadishuDay(l.startsAt) - mogadishuDay(new Date())) / DAY);
        if (ahead !== 0 && ahead !== 1) continue;
        const when = l.startsAt.toLocaleString("en-GB", { timeZone: "Africa/Mogadishu", weekday: "long", hour: "2-digit", minute: "2-digit" });
        await send(r, "live", `${l.id}:${ahead}`, `${ahead ? "Tomorrow" : "Today"}: live class ${l.title}`, `${p.title} — ${when} (Mogadishu time). The join button opens 15 minutes before.`);
      }
      const stages = stagesFor(p, path, r, prog, unlocks.get(r.id) ?? new Set(), { prices: false });
      for (const st of stages) {
        const opens = st.unlock_on ? new Date(`${st.unlock_on}T00:00:00Z`).getTime() : null;
        if (s.payment && st.status === "payment_required" && opens != null) {
          const weeks = Math.floor((dayMs - opens) / (7 * DAY));
          if (weeks >= 0 && weeks < 3 && (dayMs - opens) % (7 * DAY) < DAY) {
            await send(r, "payment", `${st.course_id}:${weeks}`, `${stageLabel(st)}: ${st.title} is open`, `Pay for "${st.title}" to continue ${p.title}. If you already have the course, it is counted — you never pay twice.`);
          }
        }
        if (s.upcoming && st.status === "upcoming" && opens != null && Math.round((opens - dayMs) / DAY) === s.upcoming_days) {
          await send(r, "upcoming", st.course_id, `Coming up in ${p.title}`, `"${st.title}" opens in ${s.upcoming_days} day${s.upcoming_days === 1 ? "" : "s"} (${st.unlock_on}).`);
        }
      }
      if (s.ending && end && Math.round((end.getTime() - dayMs) / DAY) === 7) {
        await send(r, "ending", iso(end)!, `${p.title} ends in 7 days`, "Finish your assignments and lessons this week. Ask your mentor if you need more time.");
      }
    }
  }
  return { programs: programs.length, synced, sent };
}

// ───────────────────────── the public program page ─────────────────────────

/** the path shown on the program page (no learner data), and the visitor's registration kept in step */
export async function publicExtras(p: ProgramForSync, viewerId: string | null) {
  const path = await loadPath(p.id);
  if (viewerId) {
    const reg = await prisma.mentorshipRegistration.findUnique({ where: { programId_userId: { programId: p.id, userId: viewerId } } });
    if (reg && reg.status !== "declined") await syncLearner(p, reg, path);
  }
  const live = path.filter((c) => !c.deleted);
  const firstPaid = live.find((c) => !c.included && c.priceMinor > 0);
  return {
    path: live.map((c) => ({
      title: c.title,
      slug: c.slug,
      cover_url: c.cover,
      month: c.month,
      week: c.week,
      unlock_on: iso(unlockDate(p, c)),
      is_paid: !c.included && c.priceMinor > 0,
    })),
    paid_monthly: !!firstPaid,
    first_payment: firstPaid ? { slug: firstPaid.slug, title: firstPaid.title, price: Number(fromMinor(firstPaid.priceMinor)) } : null,
    ends_on: iso(programEnd(p)),
    months: p.months,
    weeks: p.weeks,
  };
}
