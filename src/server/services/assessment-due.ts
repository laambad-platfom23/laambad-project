/**
 * A49 — "assessment still not submitted" reminders (WhatsApp template laambad_assessment_due + the bell).
 *
 * An assessment (a published quiz or assignment placed under a lesson) "opens" for a student when they complete
 * that lesson. If it is still not submitted 7, 14 or 21 days later, they get one reminder. To keep it calm:
 *  - at most ONE reminder per student per day (the oldest open assessment),
 *  - only for courses the student can still use and has not completed,
 *  - each (assessment, day 7/14/21) is claimed once, so a re-run of the cron never repeats it.
 * Quizzes count as submitted once an attempt was finished (any status other than "attempt_started").
 */
import { prisma, newId, now } from "@/lib/db";
import { decodeHtmlEntities } from "@/lib/html-entities";
import { notifyNow } from "@/server/notify";

const DAYS = [7, 14, 21];

type Row = {
  user_id: string;
  kind: "quiz" | "assignment";
  item_id: string;
  title: string;
  course_title: string;
  slug: string;
  days: number;
};

export async function runAssessmentDue(opts: { dryRun?: boolean; deadline?: number } = {}) {
  const rows = await prisma.$queryRaw<Row[]>`
    WITH opened AS (
      SELECT 'quiz'::text AS kind, q.id AS item_id, q.title, q.course_id, lp.user_id, lp.completed_at AS opened_at
        FROM quizzes q
        JOIN lesson_progresses lp ON lp.lesson_id = q.lesson_id AND lp.completed_at IS NOT NULL AND lp.deleted_at IS NULL
       WHERE q.deleted_at IS NULL AND q.published AND q.lesson_id IS NOT NULL
         AND (current_date - lp.completed_at::date) = ANY(${DAYS}::int[])
         AND NOT EXISTS (SELECT 1 FROM quiz_attempts a WHERE a.quiz_id = q.id AND a.user_id = lp.user_id
                           AND a.deleted_at IS NULL AND a.attempt_status IS DISTINCT FROM 'attempt_started')
      UNION ALL
      SELECT 'assignment'::text, s.id, s.title, s.course_id, lp.user_id, lp.completed_at
        FROM assignments s
        JOIN lesson_progresses lp ON lp.lesson_id = s.lesson_id AND lp.completed_at IS NOT NULL AND lp.deleted_at IS NULL
       WHERE s.deleted_at IS NULL AND s.published AND s.lesson_id IS NOT NULL
         AND (current_date - lp.completed_at::date) = ANY(${DAYS}::int[])
         AND NOT EXISTS (SELECT 1 FROM submissions x WHERE x.assignment_id = s.id AND x.student_id = lp.user_id AND x.deleted_at IS NULL)
    )
    SELECT DISTINCT ON (o.user_id)
           o.user_id::text, o.kind, o.item_id::text, o.title, c.title AS course_title, c.slug,
           (current_date - o.opened_at::date)::int AS days
      FROM opened o
      JOIN courses c ON c.id = o.course_id AND c.deleted_at IS NULL
      JOIN users u ON u.id = o.user_id AND u.deleted_at IS NULL AND u.is_active
     WHERE EXISTS (SELECT 1 FROM enrollments e
                    WHERE e.user_id = o.user_id AND e.course_id = o.course_id AND e.deleted_at IS NULL
                      AND e.status = 'active' AND e.completed_at IS NULL
                      AND e.payment_status IN ('paid', 'not_required', 'free'))
     ORDER BY o.user_id, o.opened_at ASC
     LIMIT 5000`;

  let sent = 0;
  for (const r of rows) {
    if (opts.deadline && Date.now() > opts.deadline) break;
    if (opts.dryRun) {
      sent++;
      continue;
    }
    const ref = `${r.kind}:${r.item_id}:d${r.days}`;
    // claim first (unique user + kind + ref): a second cron run the same day adds no second bell entry
    try {
      await prisma.emailLog.create({ data: { id: newId(), userId: r.user_id, kind: "assessment_due_claim", refKey: ref, createdAt: now(), ok: true } });
    } catch {
      continue;
    }
    const course = decodeHtmlEntities(r.course_title);
    const title = decodeHtmlEntities(r.title);
    await notifyNow({
      userId: r.user_id,
      kind: "assessment_due",
      // the WhatsApp send is claimed per (user, kind, ref) in email_log: never twice for the same day 7/14/21
      ref,
      title: `Still waiting for you: ${title}`,
      body: `${title} in ${course} has been open for ${r.days} days. Submit it to keep your progress on track.`,
      link: `/learn/${encodeURIComponent(r.slug)}?${r.kind}=${r.item_id}`,
      wa: { template: "assessment_due", vars: [title, course, String(r.days)] },
    });
    sent++;
  }
  return { due: rows.length, sent };
}
