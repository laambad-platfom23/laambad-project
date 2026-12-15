/**
 * A44 — run by the daily cron (GET /api/cron/reminders):
 *
 *  1. Instructor 3-month rule. An instructor's account is switched off (is_active = false, the admin can switch
 *     it back on in Dashboard → Users) when, for 3 months:
 *       - they were not active on the platform (no sign-in, no visit), or
 *       - a student's assignment on their courses waited without a grade, or
 *       - a lesson question (Q&A) on their courses waited without an answer.
 *     The 3 months count from the instructor's "activity clock" (the day the rule went live, or the admin's
 *     re-activation), so old WordPress history does not count. 15 days before, the instructor is warned.
 *  2. Instructors, once a week: how many assignments wait for a grade, questions for an answer, and what students
 *     said (new reviews) and did (new enrolments) this week — "log in and check".
 *  3. Students, once a week and once a month: their plan (lessons behind), active days, streak, leaderboard place,
 *     quizzes passed and assignments graded; active learners are congratulated.
 * Every message goes to the bell, browser notifications and WhatsApp (when the person turned those on); e-mails
 * are limited per run (the e-mail quota). Each person gets each weekly / monthly message once (email_log claim).
 */
import { prisma, newId, now } from "@/lib/db";
import { decodeHtmlEntities } from "@/lib/html-entities";
import { notifyNow, type NotifyEvent } from "@/server/notify";
import { waDate } from "@/server/wa-templates";
import { myPlans } from "./study-plan";
import { rankAll } from "./leaderboard";
import { LOCKED_TX, lockUser, signOutEverywhere } from "@/server/sessions";

const DAY = 86_400_000;
const LIMIT_DAYS = 90;
const WARN_DAYS = 75;

export function isoWeek(d: Date) {
  const t = new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate()));
  const day = t.getUTCDay() || 7;
  t.setUTCDate(t.getUTCDate() + 4 - day);
  const y = t.getUTCFullYear();
  const week = Math.ceil(((t.getTime() - Date.UTC(y, 0, 1)) / DAY + 1) / 7);
  return `${y}-W${String(week).padStart(2, "0")}`;
}

/** first claim wins (unique user + kind + ref): false = already done for this period */
async function claim(userId: string, kind: string, ref: string) {
  try {
    await prisma.emailLog.create({ data: { id: newId(), userId, kind, refKey: ref.slice(0, 120), createdAt: now(), ok: true } });
    return true;
  } catch {
    return false;
  }
}

const plural = (n: number, one: string, many = `${one}s`) => `${n} ${n === 1 ? one : many}`;

// ───────────────────────── 1. instructor 3-month rule ─────────────────────────

type InstructorRow = {
  id: string;
  name: string | null;
  clock: Date;
  last_active: Date;
  oldest_ungraded: Date | null;
  ungraded: number;
  oldest_question: Date | null;
  unanswered: number;
};

async function instructorActivity(): Promise<InstructorRow[]> {
  return prisma.$queryRaw<InstructorRow[]>`
    WITH ins AS (
      SELECT u.id, u.name, GREATEST(COALESCE(u.created_at, now()), COALESCE(u.activity_clock_from, u.created_at, now())) AS clock
        FROM users u JOIN roles r ON r.id = u.role_id AND r.slug = 'instructor'
       WHERE u.deleted_at IS NULL AND u.is_active
    ),
    seen AS (
      SELECT i.id,
             GREATEST(i.clock,
               COALESCE((SELECT max(le.created_at) FROM login_events le WHERE le.user_id = i.id AND le.success), i.clock),
               COALESCE((SELECT p.last_seen_at FROM user_presence p WHERE p.user_id = i.id), i.clock)) AS last_active
        FROM ins i
    ),
    sub AS (
      SELECT c.instructor_id AS id, count(*)::int AS n, min(s.submitted_at) AS oldest
        FROM submissions s
        JOIN assignments a ON a.id = s.assignment_id AND a.deleted_at IS NULL
        JOIN courses c ON c.id = a.course_id AND c.deleted_at IS NULL
       WHERE s.deleted_at IS NULL AND s.graded_at IS NULL
       GROUP BY c.instructor_id
    ),
    qa AS (
      SELECT c.instructor_id AS id, count(*)::int AS n, min(q.created_at) AS oldest
        FROM lesson_questions q
        JOIN courses c ON c.id = COALESCE(q.course_id, (SELECT s.course_id FROM lessons l JOIN sections s ON s.id = l.section_id WHERE l.id = q.lesson_id))
             AND c.deleted_at IS NULL
       WHERE q.deleted_at IS NULL AND q.answered_at IS NULL AND q.author_id <> c.instructor_id
       GROUP BY c.instructor_id
    )
    SELECT i.id, i.name, i.clock, seen.last_active,
           CASE WHEN sub.oldest IS NULL THEN NULL ELSE GREATEST(sub.oldest, i.clock) END AS oldest_ungraded,
           COALESCE(sub.n, 0) AS ungraded,
           CASE WHEN qa.oldest IS NULL THEN NULL ELSE GREATEST(qa.oldest, i.clock) END AS oldest_question,
           COALESCE(qa.n, 0) AS unanswered
      FROM ins i
      JOIN seen ON seen.id = i.id
      LEFT JOIN sub ON sub.id = i.id
      LEFT JOIN qa ON qa.id = i.id`;
}

type Breach = { reason: "inactive_3_months" | "ungraded_assignments" | "unanswered_questions"; since: Date; text: string };

/** A49: the reason as the WhatsApp templates say it ("you have not signed in or updated your courses for 75 days") */
function waReason(b: Breach, r: InstructorRow, t: number) {
  const days = Math.max(1, Math.floor((t - b.since.getTime()) / DAY));
  if (b.reason === "inactive_3_months") return `you have not signed in or updated your courses for ${days} days`;
  if (b.reason === "ungraded_assignments") return `${plural(r.ungraded, "student assignment")} have been waiting for a grade for ${days} days`;
  return `${plural(r.unanswered, "student question")} have been waiting for an answer for ${days} days`;
}

/** the rules an instructor breaks (or nearly breaks) after `days` days */
export function breaches(r: InstructorRow, days: number, t = Date.now()): Breach[] {
  const old = (d: Date | null) => !!d && t - d.getTime() >= days * DAY;
  const out: Breach[] = [];
  if (old(r.last_active)) out.push({ reason: "inactive_3_months", since: r.last_active, text: "you have not been active on Laambad" });
  if (r.ungraded && old(r.oldest_ungraded))
    out.push({ reason: "ungraded_assignments", since: r.oldest_ungraded!, text: `${plural(r.ungraded, "student assignment")} ${r.ungraded === 1 ? "is" : "are"} waiting for a grade` });
  if (r.unanswered && old(r.oldest_question))
    out.push({ reason: "unanswered_questions", since: r.oldest_question!, text: `${plural(r.unanswered, "student question")} ${r.unanswered === 1 ? "is" : "are"} waiting for an answer (Q&A)` });
  return out;
}

export async function runInstructorRule(opts: { dryRun?: boolean } = {}) {
  const rows = await instructorActivity();
  const t = Date.now();
  const result = { instructors: rows.length, warned: 0, deactivated: [] as { id: string; reason: string }[] };
  const admins = opts.dryRun
    ? []
    : await prisma.user.findMany({ where: { deletedAt: null, isActive: true, role: { slug: "admin" } }, select: { id: true } });
  for (const r of rows) {
    const off = breaches(r, LIMIT_DAYS, t);
    if (off.length) {
      result.deactivated.push({ id: r.id, reason: off[0].reason });
      if (opts.dryRun) continue;
      const at = now();
      // B1/B3: signed out everywhere, sessions and access tokens (see server/sessions.ts)
      await prisma.$transaction(async (tx) => {
        await lockUser(tx, r.id);
        await tx.user.update({ where: { id: r.id }, data: { isActive: false, deactivatedReason: off[0].reason, deactivatedAt: at, updatedAt: at } });
        await signOutEverywhere(tx, r.id);
      }, LOCKED_TX);
      const why = off.map((b) => b.text).join("; ");
      await notifyNow({
        userId: r.id,
        kind: "instructor_activity",
        ref: `off:${at.toISOString().slice(0, 10)}`,
        wa: { template: "instructor_deactivated", vars: [off.map((b) => waReason(b, r, t)).join("; ")] }, // A49
        title: "Your instructor account was switched off",
        body: `For 3 months ${why}. Contact the Laambad team to switch your account back on.`,
        email: {
          subject: "Your Laambad instructor account was switched off",
          lines: [
            `For 3 months ${why}.`,
            "Under the Laambad instructor rules the account is switched off. Your courses stay available to your students.",
            "Reply to this e-mail or contact the Laambad team to have it switched back on.",
          ],
        },
      });
      for (const a of admins)
        await notifyNow({
          userId: a.id,
          kind: "instructor_deactivated",
          ref: `${r.id}:${at.toISOString().slice(0, 10)}`,
          title: `Instructor switched off: ${r.name ?? "instructor"}`,
          body: `3-month rule — ${why}. Switch the account back on in Users when ready.`,
          link: "/dashboard/users?role=instructor",
          email: { subject: `Laambad: instructor ${r.name ?? ""} was switched off (3-month rule)`, lines: [`${r.name ?? "An instructor"}: ${why}.`, "You can switch the account back on in Dashboard → Users."], cta: "Open users" },
        });
      continue;
    }
    // 15 days before: a warning, once per breach (the same waiting item / the same quiet period)
    for (const b of breaches(r, WARN_DAYS, t)) {
      const daysLeft = Math.max(1, Math.ceil((b.since.getTime() + LIMIT_DAYS * DAY - t) / DAY));
      if (opts.dryRun) {
        result.warned++;
        continue;
      }
      if (!(await claim(r.id, "instructor_warn_claim", `${b.reason}:${b.since.toISOString().slice(0, 10)}`))) continue;
      result.warned++;
      await notifyNow({
        userId: r.id,
        kind: "instructor_activity",
        ref: `warn:${b.reason}:${b.since.toISOString().slice(0, 10)}`,
        // A49: "If this is not resolved by <date>, your account will be deactivated"
        wa: { template: "instructor_account_warning", vars: [waReason(b, r, t), waDate(new Date(b.since.getTime() + LIMIT_DAYS * DAY))] },
        title: `Action needed within ${plural(daysLeft, "day")}`,
        body: `Almost 3 months: ${b.text}. Without action your instructor account is switched off in ${plural(daysLeft, "day")}.`,
        link: b.reason === "ungraded_assignments" ? "/dashboard/assignments" : b.reason === "unanswered_questions" ? "/dashboard/questions" : "/dashboard",
        email: {
          subject: `Laambad: please act within ${plural(daysLeft, "day")}`,
          lines: [
            `For almost 3 months ${b.text}.`,
            `Laambad switches off instructor accounts after 3 months without activity, grading or answers. Please sign in within ${plural(daysLeft, "day")}.`,
          ],
          cta: "Open my dashboard",
        },
      });
    }
  }
  return result;
}

// ───────────────────────── 2. instructors: weekly summary ─────────────────────────

export async function runInstructorWeekly(opts: { dryRun?: boolean } = {}) {
  const week = isoWeek(new Date());
  const since = new Date(Date.now() - 7 * DAY);
  const rows = await prisma.$queryRaw<
    { id: string; name: string | null; ungraded: number; unanswered: number; reviews: number; enrolled: number; ungraded_3d: number; unanswered_3d: number }[]
  >`
    SELECT u.id, u.name,
      -- A49: the WhatsApp summary counts only work waiting more than 3 days
      (SELECT count(*)::int FROM submissions s JOIN assignments a ON a.id = s.assignment_id AND a.deleted_at IS NULL
         JOIN courses c ON c.id = a.course_id AND c.deleted_at IS NULL
        WHERE c.instructor_id = u.id AND s.deleted_at IS NULL AND s.graded_at IS NULL AND s.submitted_at < now() - interval '3 days') AS ungraded_3d,
      (SELECT count(*)::int FROM lesson_questions q JOIN courses c ON c.id = q.course_id AND c.deleted_at IS NULL
        WHERE c.instructor_id = u.id AND q.deleted_at IS NULL AND q.answered_at IS NULL AND q.author_id <> u.id
          AND q.created_at < now() - interval '3 days') AS unanswered_3d,
      (SELECT count(*)::int FROM submissions s JOIN assignments a ON a.id = s.assignment_id AND a.deleted_at IS NULL
         JOIN courses c ON c.id = a.course_id AND c.deleted_at IS NULL
        WHERE c.instructor_id = u.id AND s.deleted_at IS NULL AND s.graded_at IS NULL) AS ungraded,
      (SELECT count(*)::int FROM lesson_questions q JOIN courses c ON c.id = q.course_id AND c.deleted_at IS NULL
        WHERE c.instructor_id = u.id AND q.deleted_at IS NULL AND q.answered_at IS NULL AND q.author_id <> u.id) AS unanswered,
      (SELECT count(*)::int FROM course_reviews rv JOIN courses c ON c.id = rv.course_id AND c.deleted_at IS NULL
        WHERE c.instructor_id = u.id AND rv.deleted_at IS NULL AND rv.created_at >= ${since}) AS reviews,
      (SELECT count(*)::int FROM enrollments e JOIN courses c ON c.id = e.course_id AND c.deleted_at IS NULL
        WHERE c.instructor_id = u.id AND e.deleted_at IS NULL AND e.enrolled_at >= ${since}) AS enrolled
    FROM users u JOIN roles r ON r.id = u.role_id AND r.slug = 'instructor'
    WHERE u.deleted_at IS NULL AND u.is_active`;
  let sent = 0;
  for (const r of rows) {
    if (!r.ungraded && !r.unanswered && !r.reviews && !r.enrolled) continue;
    if (opts.dryRun) {
      sent++;
      continue;
    }
    if (!(await claim(r.id, "instructor_weekly_claim", week))) continue;
    const parts = [
      r.ungraded ? `${plural(r.ungraded, "assignment")} to grade` : "",
      r.unanswered ? `${plural(r.unanswered, "question")} to answer` : "",
      r.reviews ? `${plural(r.reviews, "new review")} from students` : "",
      r.enrolled ? `${plural(r.enrolled, "new student")} this week` : "",
    ].filter(Boolean);
    await notifyNow({
      userId: r.id,
      kind: "instructor_weekly",
      ref: week,
      // A49: "N unanswered questions and M assignments waiting" — not when both are 0
      wa: r.ungraded_3d || r.unanswered_3d ? { template: "instructor_action_required", vars: [String(r.unanswered_3d), String(r.ungraded_3d)] } : false,
      title: "Your week on Laambad",
      body: `${parts.join(" · ")}. Log in and check your students' work and feedback.`,
      link: r.ungraded ? "/dashboard/assignments" : r.unanswered ? "/dashboard/questions" : "/dashboard",
      email: {
        subject: `Laambad this week: ${parts[0]}`,
        lines: [`Here is your week:`, ...parts.map((p) => `• ${p}`), "Students learn faster when they get grades and answers quickly — thank you!"],
        cta: "Open my dashboard",
      },
    });
    sent++;
  }
  return { week, sent };
}

// ───────────────────────── 3. students: weekly / monthly progress ─────────────────────────

type StudentRow = { id: string; name: string | null };

export async function runStudentDigests(opts: { dryRun?: boolean; period?: "week" | "month"; deadline?: number } = {}) {
  const d = new Date();
  const period: "week" | "month" = opts.period ?? (d.getUTCDate() <= 3 ? "month" : "week");
  // the monthly one is about the month that just ended (sent on the 1st–3rd)
  const prev = new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth() - 1, 1));
  const ref = period === "week" ? isoWeek(d) : prev.toISOString().slice(0, 7);
  const days = period === "week" ? 7 : 30;
  const since = new Date(Date.now() - days * DAY);
  const max = Math.max(0, Math.min(2000, Number(process.env.DIGEST_MAX_PER_RUN || 300)));
  const emailMax = Math.max(0, Math.min(500, Number(process.env.DIGEST_EMAIL_MAX || 60)));
  const claimKind = period === "week" ? "weekly_progress_claim" : "monthly_progress_claim";

  // students with an open course who learned in the last 60 days (or just enrolled) and did not get this one yet
  const people = await prisma.$queryRaw<StudentRow[]>`
    SELECT u.id, u.name FROM users u JOIN roles r ON r.id = u.role_id AND r.slug = 'user'
     WHERE u.deleted_at IS NULL AND u.is_active
       AND EXISTS (SELECT 1 FROM enrollments e JOIN courses c ON c.id = e.course_id AND c.deleted_at IS NULL
                    WHERE e.user_id = u.id AND e.deleted_at IS NULL AND e.completed_at IS NULL
                      AND lower(e.status) IN ('active','completed') AND lower(e.payment_status) IN ('paid','not_required','free'))
       AND (EXISTS (SELECT 1 FROM learning_days ld WHERE ld.user_id = u.id AND ld.day >= (now() - interval '60 days')::date)
            OR EXISTS (SELECT 1 FROM enrollments e2 WHERE e2.user_id = u.id AND e2.enrolled_at >= now() - interval '30 days'))
       AND NOT EXISTS (SELECT 1 FROM email_log l WHERE l.user_id = u.id AND l.kind = ${claimKind} AND l.ref_key = ${ref})
       -- no weekly message in the days right after the monthly one (one message is enough)
       AND (${period} = 'month' OR NOT EXISTS (SELECT 1 FROM email_log m WHERE m.user_id = u.id AND m.kind = 'monthly_progress_claim' AND m.created_at > now() - interval '4 days'))
     ORDER BY u.id
     LIMIT ${max}`;
  if (!people.length) return { period, ref, candidates: 0, sent: 0, emails: 0 };
  const ids = people.map((p) => p.id);
  const [ranks, stats] = await Promise.all([
    rankAll(period === "week" ? "week" : "month"),
    prisma.$queryRaw<{ id: string; active_days: number; lessons: number; quizzes: number; graded: number }[]>`
      SELECT u.id,
        (SELECT count(*)::int FROM learning_days ld WHERE ld.user_id = u.id AND ld.day >= ${since}::date) AS active_days,
        (SELECT count(*)::int FROM lesson_progresses p WHERE p.user_id = u.id AND p.deleted_at IS NULL AND p.completed AND p.completed_at >= ${since}) AS lessons,
        (SELECT count(*)::int FROM quiz_attempts qa WHERE qa.user_id = u.id AND qa.deleted_at IS NULL AND qa.passed AND COALESCE(qa.finished_at, qa.created_at) >= ${since}) AS quizzes,
        (SELECT count(*)::int FROM submissions s WHERE s.student_id = u.id AND s.deleted_at IS NULL AND s.graded_at >= ${since}) AS graded
      FROM users u WHERE u.id = ANY(${ids}::uuid[])`,
  ]);
  const statBy = new Map(stats.map((s) => [s.id, s]));
  let sent = 0;
  let emails = 0;
  for (const p of people) {
    if (opts.deadline && Date.now() > opts.deadline) break;
    const s = statBy.get(p.id) ?? { active_days: 0, lessons: 0, quizzes: 0, graded: 0 };
    const rank = ranks.get(p.id);
    const plan = await myPlans({ user_id: p.id, role: "user" } as Parameters<typeof myPlans>[0]).catch(() => null);
    // courses where the plan expects more lessons by today than are done (started or not)
    const behind = (plan?.courses ?? []).filter((c) => c.behind > 0 && c.status !== "ended").sort((a, b) => b.behind - a.behind);
    // a plan whose dates are over with lessons left: the learner restarts it (new dates from today)
    const ended = (plan?.courses ?? []).filter((c) => c.status === "ended");
    const active = s.active_days >= (period === "week" ? 3 : 8);
    const when = period === "week" ? "this week" : "last month";
    const lines = [
      active
        ? `Well done! You studied on ${plural(s.active_days, "day")} ${when} and finished ${plural(s.lessons, "lesson")}. 🎉`
        : s.lessons || s.active_days
          ? `${when[0].toUpperCase()}${when.slice(1)} you finished ${plural(s.lessons, "lesson")} on ${plural(s.active_days, "day")}.`
          : `You did not study ${when}. A few minutes a day keeps you moving.`,
      rank?.streak ? `🔥 Streak: ${plural(rank.streak, "day")} in a row.` : "",
      rank ? `🏆 Leaderboard: #${rank.rank} of ${rank.total} (${rank.points} points).` : "",
      s.quizzes || s.graded ? `✅ ${[s.quizzes ? `${plural(s.quizzes, "quiz", "quizzes")} passed` : "", s.graded ? `${plural(s.graded, "assignment")} graded` : ""].filter(Boolean).join(", ")}.` : "",
      behind.length
        ? `📅 Your plan: ${plural(behind[0].behind, "lesson")} ${behind[0].started ? "to catch up" : "planned so far — start today"} in "${decodeHtmlEntities(behind[0].course.title)}"${behind.length > 1 ? ` (and ${plural(behind.length - 1, "more course")})` : ""}.`
        : ended.length
          ? `📅 Your plan for "${decodeHtmlEntities(ended[0].course.title)}" ended with ${plural(ended[0].lessons_total - ended[0].lessons_done, "lesson")} left — restart it on the course's Schedule tab to get new dates.`
          : plan?.courses.length
            ? "📅 You are on track with your study plan — keep going!"
            : "",
    ].filter(Boolean);
    if (opts.dryRun) {
      sent++;
      continue;
    }
    if (!(await claim(p.id, claimKind, ref))) continue;
    const withEmail = emails < emailMax;
    const ev: NotifyEvent = {
      userId: p.id,
      kind: period === "week" ? "weekly_progress" : "monthly_progress",
      ref,
      title: active ? (period === "week" ? "Great week! Keep your streak going 🔥" : "Great month on Laambad 🎉") : period === "week" ? "Your week on Laambad" : "Your month on Laambad",
      body: lines.join(" "),
      link: behind.length || ended.length ? "/dashboard/schedule" : "/dashboard/streak",
      email: withEmail
        ? {
            subject: period === "week" ? (active ? "Great week on Laambad — see your progress" : "Your Laambad week: plan, streak and leaderboard") : "Your month on Laambad",
            lines,
            cta: behind.length || ended.length ? "Open my schedule" : "See my progress",
            reminder: true,
          }
        : undefined,
    };
    await notifyNow(ev);
    if (withEmail) emails++;
    sent++;
  }
  return { period, ref, candidates: people.length, sent, emails };
}
