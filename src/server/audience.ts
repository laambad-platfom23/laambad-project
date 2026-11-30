/**
 * A21 — ONE definition of "students" and "learners", used by the home page, the admin / instructor
 * dashboards and the reports (before, each page counted differently: 10,933 vs 4,943 vs 4,423).
 *
 *  - Students  = registered student accounts (role "user", not deleted).
 *  - Learners  = students with at least one OPEN course: enrollment active / completed AND paid / free
 *                (pending, cancelled and refunded enrollments do not count), on a course that still exists.
 */
import { Prisma } from "@prisma/client";
import { prisma } from "@/lib/db";

/** SQL condition on an enrollments row `e` (joined with users `u`, courses `c`) for an open course */
export const OPEN_ENROLLMENT = Prisma.sql`e.deleted_at IS NULL AND c.deleted_at IS NULL AND u.deleted_at IS NULL
  AND lower(e.status) IN ('active','completed') AND lower(e.payment_status) IN ('paid','not_required','free')`;
const STUDENT_ROLE = Prisma.sql`u.role_id IN (SELECT id FROM roles WHERE slug = 'user')`;

export async function studentCount(): Promise<number> {
  return prisma.user.count({ where: { deletedAt: null, role: { slug: "user" } } });
}

/** learners (optionally only in one instructor's courses / one course / courses of a category) */
export async function learnerCount(f: { instructorId?: string; courseId?: string; categoryId?: string } = {}): Promise<number> {
  const extra: Prisma.Sql[] = [];
  if (f.instructorId) extra.push(Prisma.sql`c.instructor_id = ${f.instructorId}::uuid`);
  if (f.courseId) extra.push(Prisma.sql`c.id = ${f.courseId}::uuid`);
  if (f.categoryId) extra.push(Prisma.sql`c.category_id = ${f.categoryId}::uuid`);
  const rows = await prisma.$queryRaw<{ n: number }[]>`
    SELECT count(DISTINCT e.user_id)::int AS n
    FROM enrollments e JOIN users u ON u.id = e.user_id JOIN courses c ON c.id = e.course_id
    WHERE ${OPEN_ENROLLMENT} AND ${STUDENT_ROLE} ${extra.length ? Prisma.sql`AND ${Prisma.join(extra, " AND ")}` : Prisma.empty}`;
  return Number(rows[0]?.n ?? 0);
}

/** new learners per month (first open enrollment in that month), last `months` months */
export async function learnersByMonth(months = 7, instructorId?: string) {
  const rows = await prisma.$queryRaw<{ m: Date; n: number }[]>`
    SELECT date_trunc('month', first_at) AS m, count(*)::int AS n FROM (
      SELECT e.user_id, min(coalesce(e.enrolled_at, e.created_at)) AS first_at
      FROM enrollments e JOIN users u ON u.id = e.user_id JOIN courses c ON c.id = e.course_id
      WHERE ${OPEN_ENROLLMENT} AND ${STUDENT_ROLE} ${instructorId ? Prisma.sql`AND c.instructor_id = ${instructorId}::uuid` : Prisma.empty}
      GROUP BY e.user_id
    ) x WHERE first_at >= date_trunc('month', now()) - make_interval(months => ${months - 1})
    GROUP BY 1 ORDER BY 1`;
  const out: { month: string; count: number }[] = [];
  const now = new Date();
  for (let i = months - 1; i >= 0; i--) {
    const d = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth() - i, 1));
    const hit = rows.find((r) => r.m.getUTCFullYear() === d.getUTCFullYear() && r.m.getUTCMonth() === d.getUTCMonth());
    out.push({ month: d.toLocaleString("en", { month: "short", timeZone: "UTC" }), count: hit?.n ?? 0 });
  }
  return out;
}
