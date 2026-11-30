/**
 * A19 — Manual enrollment by an admin: a student who already has an account gets another course without
 * ordering it (paid outside the site, a gift, a scholarship …).
 *  - amount > 0: a "manual" payment row is written (paid now), so the sale shows in Orders and the instructor's
 *    commission is counted like any other sale;
 *  - amount 0: the enrollment is free (payment_status not_required).
 * The student gets the usual "enrolled" notification; the action is written to audit_logs.
 */
import { Prisma } from "@prisma/client";
import { prisma, newId, now } from "@/lib/db";
import { ApiError, Err } from "@/lib/api/errors";
import type { AuthUser } from "@/lib/auth/request";
import { isUuid } from "@/lib/uuid";
import { findBestEnrollment, hasCourseAccess } from "@/server/enrollment-status";
import { notifyEnrolled } from "@/server/notify";
import { decodeHtmlEntities } from "@/lib/html-entities";

/** GET admin/students/search?q= — find a learner by name, e-mail or username (10 results). */
export async function searchStudents(user: AuthUser, q: string) {
  if (user.role !== "admin") throw Err.forbidden();
  const term = q.trim().slice(0, 100);
  if (term.length < 2) return { data: [] };
  const rows = await prisma.user.findMany({
    where: {
      deletedAt: null,
      OR: [
        { email: { contains: term, mode: "insensitive" } },
        { name: { contains: term, mode: "insensitive" } },
        { username: { contains: term, mode: "insensitive" } },
      ],
    },
    select: { id: true, name: true, email: true, role: { select: { slug: true } } },
    orderBy: { name: "asc" },
    take: 10,
  });
  return { data: rows.map((u) => ({ id: u.id, name: u.name, email: u.email, role: u.role.slug })) };
}

/** POST admin/enrollments {user_id, course_id, amount?, note?} */
export async function adminEnroll(
  admin: AuthUser,
  input: { user_id?: unknown; course_id?: unknown; amount?: unknown; note?: unknown },
  meta: { ip: string; userAgent: string }
) {
  if (admin.role !== "admin") throw Err.forbidden();
  const userId = String(input.user_id ?? "");
  const courseId = String(input.course_id ?? "");
  if (!isUuid(userId)) throw Err.invalidInput("choose the student");
  if (!isUuid(courseId)) throw Err.invalidInput("choose the course");
  const amount = Math.round(Number(input.amount ?? 0) * 100) / 100;
  if (!Number.isFinite(amount) || amount < 0 || amount > 100000) throw Err.invalidInput("invalid amount");
  const note = String(input.note ?? "").trim().slice(0, 500) || null;
  const [student, course] = await Promise.all([
    prisma.user.findFirst({ where: { id: userId, deletedAt: null }, select: { id: true, name: true, isActive: true } }),
    prisma.course.findFirst({ where: { id: courseId, deletedAt: null }, select: { id: true, title: true } }),
  ]);
  if (!student) throw Err.notFound("student not found");
  if (!course) throw Err.notFound("course not found");
  const existing = await findBestEnrollment(userId, courseId);
  if (existing && hasCourseAccess(existing)) throw new ApiError(409, "already_enrolled", `${student.name} already has this course`);

  const t = now();
  const paymentStatus = amount > 0 ? "paid" : "not_required";
  let paymentId: string | null = null;
  await prisma.$transaction(async (tx) => {
    if (amount > 0) {
      paymentId = newId();
      await tx.payment.create({
        data: {
          id: paymentId,
          userId,
          courseId,
          amount: new Prisma.Decimal(amount),
          currency: "USD",
          status: "paid",
          provider: "manual",
          transactionId: note ? note.slice(0, 255) : null,
          paidAt: t,
          createdAt: t,
          updatedAt: t,
        },
      });
    }
    if (existing) {
      await tx.enrollment.update({ where: { id: existing.id }, data: { status: "active", paymentStatus, sourceStatus: "manual_admin", deletedAt: null, updatedAt: t } });
    } else {
      await tx.enrollment.create({
        data: { id: newId(), userId, courseId, status: "active", paymentStatus, sourceStatus: "manual_admin", enrolledAt: t, createdAt: t, updatedAt: t },
      });
    }
    await tx.auditLog.create({
      data: {
        id: newId(),
        createdAt: t,
        userId: admin.user_id,
        roleSlug: admin.role,
        method: "POST",
        path: "admin/enrollments",
        statusCode: BigInt(201),
        clientIp: meta.ip.slice(0, 128),
        userAgent: meta.userAgent.slice(0, 512),
        metadata: { action: "manual_enroll", student: userId, course: courseId, amount, note, payment_id: paymentId },
      },
    });
  });
  notifyEnrolled(userId, courseId);
  return { ok: true, student: student.name, course: decodeHtmlEntities(course.title), amount, payment_id: paymentId };
}
