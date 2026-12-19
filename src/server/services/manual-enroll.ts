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
import { withLegacyPrice } from "@/server/legacy-prices";
import { fromMinor, toMinor } from "@/server/money";
import { campaignPrice } from "@/server/services/campaigns";
import * as coupons from "@/server/services/coupons";
import { notifyBook } from "@/server/notify";

type Kind = "course" | "book";

/** the price today (sale price / campaign) and, with a code, after the coupon — cents */
async function priceOf(kind: Kind, id: string, userId: string | null, couponCode?: string | null) {
  let list = 0;
  let current = 0;
  let title = "";
  let onSale = false;
  if (kind === "course") {
    const course = await prisma.course.findFirst({ where: { id, deletedAt: null }, select: { id: true, title: true } });
    if (!course) throw Err.notFound("course not found");
    title = decodeHtmlEntities(course.title);
    const p = withLegacyPrice(await prisma.coursePricing.findFirst({ where: { courseId: id, isActive: true, deletedAt: null }, orderBy: { updatedAt: "desc" } }));
    if (p && !p.isFree) {
      list = toMinor(p.price);
      current = p.discountPrice != null && toMinor(p.discountPrice) < list ? toMinor(p.discountPrice) : list;
      onSale = coupons.courseOnSale(p);
    }
  } else {
    const b = await prisma.book.findFirst({ where: { id, deletedAt: null }, select: { id: true, title: true, isFree: true, price: true } });
    if (!b) throw Err.notFound("book not found");
    title = b.title;
    if (!b.isFree) {
      list = toMinor(b.price);
      current = campaignPrice("book", b.id, list);
    }
  }
  let total = current;
  let coupon: { valid: boolean; message: string; coupon_id: string | null; code: string | null } | null = null;
  if (couponCode?.trim()) {
    const r = await coupons.evaluate(couponCode, kind, current, kind === "course" ? { courseId: id, userId, onSale } : { bookId: id, userId });
    coupon = r.valid ? { valid: true, message: "coupon applied", coupon_id: r.coupon_id, code: r.code } : { valid: false, message: r.message, coupon_id: null, code: couponCode.trim().toUpperCase() };
    if (r.valid) total = r.amount_minor;
  }
  return { title, list, current, total, coupon };
}

/** GET admin/enrollments/quote?kind=&id=&user_id=&coupon= — what this enrollment costs (cents) */
export async function quote(admin: AuthUser, q: URLSearchParams) {
  if (admin.role !== "admin") throw Err.forbidden();
  const kind: Kind = q.get("kind") === "book" ? "book" : "course";
  const id = String(q.get("id") ?? "");
  if (!isUuid(id)) throw Err.invalidInput("choose the item");
  const userId = q.get("user_id");
  const r = await priceOf(kind, id, userId && isUuid(userId) ? userId : null, q.get("coupon"));
  return { kind, id, title: r.title, list_price: r.list, current_price: r.current, total: r.total, coupon: r.coupon };
}

/** GET admin/enrollments/books — the books an admin can enroll a student in */
export async function bookOptions(admin: AuthUser) {
  if (admin.role !== "admin") throw Err.forbidden();
  const rows = await prisma.book.findMany({ where: { deletedAt: null }, select: { id: true, title: true, isFree: true, price: true, status: true }, orderBy: { title: "asc" } });
  return { data: rows.map((b) => ({ id: b.id, title: b.title, status: b.status, price: b.isFree ? 0 : toMinor(b.price) })) };
}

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
  input: { user_id?: unknown; course_id?: unknown; book_id?: unknown; amount?: unknown; note?: unknown; coupon_code?: unknown },
  meta: { ip: string; userAgent: string }
) {
  if (admin.role !== "admin") throw Err.forbidden();
  if (input.book_id) return adminEnrollBook(admin, input, meta);
  const userId = String(input.user_id ?? "");
  const courseId = String(input.course_id ?? "");
  const couponCode = String(input.coupon_code ?? "").trim() || null;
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

  let couponId: string | null = null;
  if (couponCode) {
    const r = await priceOf("course", courseId, userId, couponCode);
    if (!r.coupon?.valid) throw Err.invalidInput(`coupon: ${r.coupon?.message ?? "invalid coupon"}`);
    couponId = r.coupon.coupon_id;
  }
  const t = now();
  const paymentStatus = amount > 0 ? "paid" : "not_required";
  let paymentId: string | null = null;
  await prisma.$transaction(async (tx) => {
    await coupons.holdIn(tx, [couponId]); // F6: under the coupon's lock, counted below in the same transaction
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
          couponId,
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
    await coupons.countUseIn(couponId, tx, { kind: "course", id: paymentId });
  });
  notifyEnrolled(userId, courseId);
  return { ok: true, student: student.name, course: decodeHtmlEntities(course.title), amount, payment_id: paymentId };
}

/** A22: give a student a book by hand (a paid "manual" book order — shows in Orders, counts for the author) */
async function adminEnrollBook(
  admin: AuthUser,
  input: { user_id?: unknown; book_id?: unknown; amount?: unknown; note?: unknown; coupon_code?: unknown },
  meta: { ip: string; userAgent: string }
) {
  const userId = String(input.user_id ?? "");
  const bookId = String(input.book_id ?? "");
  if (!isUuid(userId)) throw Err.invalidInput("choose the student");
  if (!isUuid(bookId)) throw Err.invalidInput("choose the book");
  const amount = Math.round(Number(input.amount ?? 0) * 100);
  if (!Number.isFinite(amount) || amount < 0 || amount > 10_000_000) throw Err.invalidInput("invalid amount");
  const note = String(input.note ?? "").trim().slice(0, 500) || null;
  const couponCode = String(input.coupon_code ?? "").trim() || null;
  const [student, book] = await Promise.all([
    prisma.user.findFirst({ where: { id: userId, deletedAt: null }, select: { id: true, name: true } }),
    prisma.book.findFirst({ where: { id: bookId, deletedAt: null }, select: { id: true, title: true, currency: true } }),
  ]);
  if (!student) throw Err.notFound("student not found");
  if (!book) throw Err.notFound("book not found");
  const owned = await prisma.bookOrder.count({ where: { bookId, userId, status: "paid" } });
  if (owned) throw new ApiError(409, "already_owned", `${student.name} already has this book`);
  let couponId: string | null = null;
  if (couponCode) {
    const r = await priceOf("book", bookId, userId, couponCode);
    if (!r.coupon?.valid) throw Err.invalidInput(`coupon: ${r.coupon?.message ?? "invalid coupon"}`);
    couponId = r.coupon.coupon_id;
  }
  const t = now();
  const id = newId();
  await prisma.$transaction(async (tx) => {
    await coupons.holdIn(tx, [couponId]); // F6: under the coupon's lock, counted below in the same transaction
    await tx.bookOrder.create({
      data: {
        id,
        bookId,
        userId,
        amount: fromMinor(amount),
        currency: book.currency || "USD",
        status: "paid",
        provider: amount > 0 ? "manual" : "free",
        couponId,
        transactionId: note ? note.slice(0, 255) : null,
        note: note ? `Added by admin: ${note}`.slice(0, 500) : "Added by admin",
        paidAt: t,
        createdAt: t,
        updatedAt: t,
      },
    });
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
        metadata: { action: "manual_book", student: userId, book: bookId, amount: amount / 100, note, order_id: id },
      },
    });
    await coupons.countUseIn(couponId, tx, { kind: "book", id });
  });
  notifyBook(userId, id, book.title);
  return { ok: true, student: student.name, book: book.title, amount: amount / 100, order_id: id };
}
