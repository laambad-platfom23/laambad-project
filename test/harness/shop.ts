/**
 * F1–F3 — shop fixtures (paid course, book, bundle, exam prep, coupon) and the five WaafiPay checkout calls,
 * shared by the WaafiPay checkout tests. Every checkout pays from PHONE (MSISDN in WaafiPay's form).
 */
import { prisma, newId } from "@/lib/db";
import { api } from "./api";
import { createCourse, createUser } from "./fixtures";
import { tokensFor } from "./tokens";

const PHONE = "61 234 5678";
export const MSISDN = "252612345678";

// ── fixtures ──

export async function student() {
  const user = await createUser();
  return { user, token: (await tokensFor(user)).accessToken };
}

export async function adminToken() {
  return (await tokensFor(await createUser({ role: "admin" }))).accessToken;
}

let seq = 0;
const slug = (p: string) => `${p}-${++seq}-${newId().slice(0, 6)}`;

export async function paidCourse(price = 10, title = "Paid course") {
  const owner = await createUser({ role: "instructor" });
  const course = await createCourse({ owner, title });
  const t = new Date();
  await prisma.coursePricing.create({
    data: { id: newId(), courseId: course.id, price, currency: "USD", isFree: false, isActive: true, createdAt: t, updatedAt: t },
  });
  return course;
}

export async function coupon(percent = 50) {
  const t = new Date();
  return prisma.coupon.create({
    data: { id: newId(), code: slug("HALF").toUpperCase(), discountType: "percent", discountPercent: percent, isActive: true, createdAt: t, updatedAt: t },
  });
}

export async function paidBook(price = 6) {
  return prisma.book.create({
    data: { id: newId(), title: "Paid book", slug: slug("book"), isFree: false, price, currency: "USD", status: "published" },
  });
}

export async function paidBundle(price = 20) {
  const owner = await createUser({ role: "instructor" });
  const courses = [await createCourse({ owner, title: "Diploma course 1" }), await createCourse({ owner, title: "Diploma course 2" })];
  const bundle = await prisma.bundle.create({
    data: {
      id: newId(),
      title: "Paid diploma",
      slug: slug("bundle"),
      price,
      currency: "USD",
      status: "published",
      courses: { create: courses.map((c, i) => ({ courseId: c.id, sortOrder: i })) },
    },
  });
  return { bundle, courses };
}

export async function paidExamPrep(price = 8) {
  const instructor = await createUser({ role: "instructor" });
  return prisma.examPrep.create({
    data: { id: newId(), title: "Paid exam prep", slug: slug("exam"), instructorId: instructor.id, isFree: false, price, currency: "USD", status: "published" },
  });
}


export const couponUses = async (id: string) => Number((await prisma.coupon.findUniqueOrThrow({ where: { id } })).usageCount);

/** The student has the course as a paid, active enrolment. */
export async function hasPaidEnrollment(user: { id: string }, courseId: string) {
  const e = await prisma.enrollment.findFirst({ where: { userId: user.id, courseId, status: "active", paymentStatus: "paid" } });
  return !!e;
}

// ── the checkouts ──

export const payCourse = (token: string, courseId: string, body: Record<string, unknown> = {}) =>
  api("POST", `v1/courses/${courseId}/payments/waafi`, { token, body: { phone: PHONE, ...body } });
export const payBook = (token: string, bookId: string, body: Record<string, unknown> = {}) =>
  api("POST", `v1/books/${bookId}/pay/waafi`, { token, body: { phone: PHONE, ...body } });
export const payBundle = (token: string, bundleId: string) => api("POST", `v1/bundles/${bundleId}/pay/waafi`, { token, body: { phone: PHONE } });
export const payExam = (token: string, examId: string) => api("POST", `v1/exam-preps/${examId}/buy`, { token, body: { method: "waafi", phone: PHONE } });
export const payCart = (token: string, items: { kind: string; id: string }[], body: Record<string, unknown> = {}) =>
  api("POST", "v1/cart/pay/waafi", { token, body: { items, phone: PHONE, ...body } });
