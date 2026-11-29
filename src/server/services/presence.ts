/**
 * A15 (Phase 2 feedback): who is active on the platform right now. Every open, visible signed-in page checks in
 * about once a minute (learning, the dashboard, a live session, the class chat); a member of a class counts as
 * "online" in its group discussion wherever on Laambad they are.
 */
import { prisma } from "@/lib/db";
import type { AuthUser } from "@/lib/auth/request";

/** a check-in every ~60 s keeps a user online; 2.5 minutes without one = gone */
export const ACTIVE_MS = 150_000;
const PLACES = new Set(["learning", "dashboard", "live", "chat"]);

/** The page check-in. Writes at most every 25 s per user (or when the place changes). */
export async function heartbeat(user: AuthUser, place: unknown) {
  const where = typeof place === "string" && PLACES.has(place) ? place : "dashboard";
  await prisma.$executeRaw`
    INSERT INTO user_presence (user_id, last_seen_at, place)
    VALUES (${user.user_id}::uuid, now(), ${where})
    ON CONFLICT (user_id) DO UPDATE
      SET last_seen_at = now(), place = EXCLUDED.place
      WHERE user_presence.last_seen_at < now() - interval '25 seconds' OR user_presence.place IS DISTINCT FROM EXCLUDED.place`;
  return { ok: true };
}

/**
 * Members of a class (students with access, and its instructor) active anywhere on Laambad right now.
 * Admins count only while they have the chat open (they are members of every class).
 */
export async function activeInCourse(courseId: string, instructorId: string) {
  return prisma.$queryRaw<{ user_id: string; last_seen_at: Date; place: string | null }[]>`
    SELECT p.user_id::text AS user_id, p.last_seen_at, p.place
    FROM user_presence p
    WHERE p.last_seen_at > now() - interval '150 seconds'
      AND (
        p.user_id = ${instructorId}::uuid
        OR EXISTS (
          SELECT 1 FROM enrollments e
          WHERE e.user_id = p.user_id AND e.course_id = ${courseId}::uuid AND e.deleted_at IS NULL
            AND lower(e.status) IN ('active', 'completed')
            AND lower(e.payment_status) IN ('paid', 'not_required', 'free')
        )
      )
    ORDER BY p.last_seen_at DESC
    LIMIT 500`;
}

/** For the class list: how many members of each class are active right now (platform-wide or in its chat). */
export async function activeCounts(courseIds: string[]) {
  if (!courseIds.length) return new Map<string, number>();
  const rows = await prisma.$queryRaw<{ course_id: string; n: number }[]>`
    SELECT course_id, count(DISTINCT user_id)::int AS n FROM (
      SELECT e.course_id, e.user_id
      FROM enrollments e
      JOIN user_presence p ON p.user_id = e.user_id
      WHERE e.course_id = ANY(${courseIds}::uuid[]) AND e.deleted_at IS NULL
        AND lower(e.status) IN ('active', 'completed')
        AND lower(e.payment_status) IN ('paid', 'not_required', 'free')
        AND p.last_seen_at > now() - interval '150 seconds'
      UNION
      SELECT d.course_id, d.user_id
      FROM discussion_presence d
      WHERE d.course_id = ANY(${courseIds}::uuid[]) AND d.last_seen_at > now() - interval '30 seconds'
    ) x
    GROUP BY course_id`;
  return new Map(rows.map((r) => [r.course_id, Number(r.n)]));
}
