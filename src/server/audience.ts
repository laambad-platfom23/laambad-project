/**
 * A21 / A45 — ONE definition, used by the home page, course cards, instructor pages, the admin / instructor
 * dashboards and the reports:
 *
 *  - STUDENTS ("learners" in code) = student accounts (role "user", not deleted) with at least one OPEN course:
 *    enrollment active / completed AND paid / free (pending, cancelled and refunded enrollments do not count),
 *    on a course that still exists. A course's "enrolled" number and an instructor's "students" use the same rule.
 *  - REGISTERED ACCOUNTS = every student account, also those who never enrolled (admin pages only).
 *
 * A47 (the user's choice, 2026-12-04) — what the pages SHOW is "Enrollments":
 *  - home page + admin dashboard: Enrollments = registered student accounts (studentCount);
 *  - a course / an instructor (cards, profile, dashboard, reports): Enrollments = every enrollment in the
 *    course(s) by a student account, whatever its status (ENROLLED below). An instructor's number is the sum
 *    of their courses' numbers.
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
    ) x WHERE first_at >= date_trunc('month', now()) - make_interval(months => ${months - 1}::int)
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

/** A45: students (open enrollments, distinct people) per course — the "enrolled" number on course cards */
export async function learnersByCourse(courseIds: string[]): Promise<Map<string, number>> {
  const map = new Map<string, number>();
  if (!courseIds.length) return map;
  const rows = await prisma.$queryRaw<{ course_id: string; n: number }[]>`
    SELECT e.course_id::text, count(DISTINCT e.user_id)::int AS n
    FROM enrollments e JOIN users u ON u.id = e.user_id JOIN courses c ON c.id = e.course_id
    WHERE ${OPEN_ENROLLMENT} AND ${STUDENT_ROLE} AND e.course_id = ANY(${courseIds}::uuid[])
    GROUP BY e.course_id`;
  for (const r of rows) map.set(r.course_id, Number(r.n));
  return map;
}

/** A45: new open enrollments per month (charts), optionally of one instructor's courses */
export async function enrollmentsByMonth(months = 7, instructorId?: string) {
  const rows = await prisma.$queryRaw<{ m: Date; n: number }[]>`
    SELECT date_trunc('month', coalesce(e.enrolled_at, e.created_at)) AS m, count(*)::int AS n
    FROM enrollments e JOIN users u ON u.id = e.user_id JOIN courses c ON c.id = e.course_id
    WHERE ${OPEN_ENROLLMENT} AND ${STUDENT_ROLE}
      ${instructorId ? Prisma.sql`AND c.instructor_id = ${instructorId}::uuid` : Prisma.empty}
      AND coalesce(e.enrolled_at, e.created_at) >= date_trunc('month', now()) - make_interval(months => ${months - 1}::int)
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

/** A45: students per instructor (all their courses), for public instructor lists / profiles */
export async function learnersByInstructor(instructorIds: string[]): Promise<Map<string, number>> {
  const map = new Map<string, number>();
  if (!instructorIds.length) return map;
  const rows = await prisma.$queryRaw<{ instructor_id: string; n: number }[]>`
    SELECT c.instructor_id::text, count(DISTINCT e.user_id)::int AS n
    FROM enrollments e JOIN users u ON u.id = e.user_id JOIN courses c ON c.id = e.course_id
    WHERE ${OPEN_ENROLLMENT} AND ${STUDENT_ROLE} AND c.instructor_id = ANY(${instructorIds}::uuid[])
    GROUP BY c.instructor_id`;
  for (const r of rows) map.set(r.instructor_id, Number(r.n));
  return map;
}

/** A47: an enrollment row that counts as an "Enrollment" (student account, course and enrollment not deleted) */
export const ENROLLED = Prisma.sql`e.deleted_at IS NULL AND c.deleted_at IS NULL AND u.deleted_at IS NULL`;

/** A47: Enrollments — every enrollment (optionally of one instructor / course) */
export async function enrollmentCount(f: { instructorId?: string; courseId?: string } = {}): Promise<number> {
  const rows = await prisma.$queryRaw<{ n: number }[]>`
    SELECT count(*)::int AS n
    FROM enrollments e JOIN users u ON u.id = e.user_id JOIN courses c ON c.id = e.course_id
    WHERE ${ENROLLED} AND ${STUDENT_ROLE}
      ${f.instructorId ? Prisma.sql`AND c.instructor_id = ${f.instructorId}::uuid` : Prisma.empty}
      ${f.courseId ? Prisma.sql`AND c.id = ${f.courseId}::uuid` : Prisma.empty}`;
  return Number(rows[0]?.n ?? 0);
}

/** A47: Enrollments per course (course cards / pages) */
export async function enrollmentsByCourse(courseIds: string[]): Promise<Map<string, number>> {
  const map = new Map<string, number>();
  if (!courseIds.length) return map;
  const rows = await prisma.$queryRaw<{ course_id: string; n: number }[]>`
    SELECT e.course_id::text, count(*)::int AS n
    FROM enrollments e JOIN users u ON u.id = e.user_id JOIN courses c ON c.id = e.course_id
    WHERE ${ENROLLED} AND ${STUDENT_ROLE} AND e.course_id = ANY(${courseIds}::uuid[])
    GROUP BY e.course_id`;
  for (const r of rows) map.set(r.course_id, Number(r.n));
  return map;
}

/** A47: Enrollments per instructor (all their courses) */
export async function enrollmentsByInstructor(instructorIds: string[]): Promise<Map<string, number>> {
  const map = new Map<string, number>();
  if (!instructorIds.length) return map;
  const rows = await prisma.$queryRaw<{ instructor_id: string; n: number }[]>`
    SELECT c.instructor_id::text, count(*)::int AS n
    FROM enrollments e JOIN users u ON u.id = e.user_id JOIN courses c ON c.id = e.course_id
    WHERE ${ENROLLED} AND ${STUDENT_ROLE} AND c.instructor_id = ANY(${instructorIds}::uuid[])
    GROUP BY c.instructor_id`;
  for (const r of rows) map.set(r.instructor_id, Number(r.n));
  return map;
}
