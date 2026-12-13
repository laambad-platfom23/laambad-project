/**
 * F1–F3 prefactor — characterisation of the five WaafiPay checkouts (course, cart, book, bundle, exam prep)
 * and of the admin approvals, as they behave before the shared `waafiCheckout()` / settle path. The
 * gateway is the local stand-in (test/harness/waafipay-stub.ts): approved, declined, slow and malformed.
 */
import { describe, expect, it } from "vitest";
import { prisma, newId } from "@/lib/db";
import { api, json } from "./harness/api";
import { createCourse, createUser, type TestUser } from "./harness/fixtures";
import { tokensFor } from "./harness/tokens";
import { installWaafiPayStub, STUB_TRANSACTION_ID } from "./harness/waafipay-stub";

const waafi = installWaafiPayStub();

const PHONE = "61 234 5678";
const MSISDN = "252612345678";
const DECLINE_MESSAGE = "The payment was cancelled on the phone.";
const DECLINE_NOTE = `waafipay 5310/E10205: ${DECLINE_MESSAGE}`;
const ANY_UUID = expect.stringMatching(/^[0-9a-f-]{36}$/);

// ── fixtures ──

async function student() {
  const user = await createUser();
  return { user, token: (await tokensFor(user)).accessToken };
}

async function adminToken() {
  return (await tokensFor(await createUser({ role: "admin" }))).accessToken;
}

let seq = 0;
const slug = (p: string) => `${p}-${++seq}-${newId().slice(0, 6)}`;

async function paidCourse(price = 10, title = "Paid course") {
  const owner = await createUser({ role: "instructor" });
  const course = await createCourse({ owner, title });
  const t = new Date();
  await prisma.coursePricing.create({
    data: { id: newId(), courseId: course.id, price, currency: "USD", isFree: false, isActive: true, createdAt: t, updatedAt: t },
  });
  return course;
}

async function coupon(percent = 50) {
  const t = new Date();
  return prisma.coupon.create({
    data: { id: newId(), code: slug("HALF").toUpperCase(), discountType: "percent", discountPercent: percent, isActive: true, createdAt: t, updatedAt: t },
  });
}

async function paidBook(price = 6) {
  return prisma.book.create({
    data: { id: newId(), title: "Paid book", slug: slug("book"), isFree: false, price, currency: "USD", status: "published" },
  });
}

async function paidBundle(price = 20) {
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

async function paidExamPrep(price = 8) {
  const instructor = await createUser({ role: "instructor" });
  return prisma.examPrep.create({
    data: { id: newId(), title: "Paid exam prep", slug: slug("exam"), instructorId: instructor.id, isFree: false, price, currency: "USD", status: "published" },
  });
}

const couponUses = async (id: string) => Number((await prisma.coupon.findUniqueOrThrow({ where: { id } })).usageCount);

async function hasPaidEnrollment(user: TestUser, courseId: string) {
  const e = await prisma.enrollment.findFirst({ where: { userId: user.id, courseId, status: "active", paymentStatus: "paid" } });
  return !!e;
}

// ── the checkouts ──

const payCourse = (token: string, courseId: string, body: Record<string, unknown> = {}) =>
  api("POST", `v1/courses/${courseId}/payments/waafi`, { token, body: { phone: PHONE, ...body } });
const payBook = (token: string, bookId: string, body: Record<string, unknown> = {}) =>
  api("POST", `v1/books/${bookId}/pay/waafi`, { token, body: { phone: PHONE, ...body } });
const payBundle = (token: string, bundleId: string) => api("POST", `v1/bundles/${bundleId}/pay/waafi`, { token, body: { phone: PHONE } });
const payExam = (token: string, examId: string) => api("POST", `v1/exam-preps/${examId}/buy`, { token, body: { method: "waafi", phone: PHONE } });
const payCart = (token: string, items: { kind: string; id: string }[], body: Record<string, unknown> = {}) =>
  api("POST", "v1/cart/pay/waafi", { token, body: { items, phone: PHONE, ...body } });

describe("course checkout (courses/:id/payments/waafi)", () => {
  it("approved: one charge for the coupon price, the payment is paid, the coupon counted and the course opens", async () => {
    const { user, token } = await student();
    const course = await paidCourse(10, "Algebra &amp; more");
    const c = await coupon(50);

    const res = await payCourse(token, course.id, { coupon_code: c.code });
    expect(res.status).toBe(200);
    const body = await json(res);
    expect(body).toEqual({
      id: ANY_UUID,
      user_id: user.id,
      course_id: course.id,
      amount: 500,
      currency: "USD",
      status: "paid",
      provider: "wafi",
      transaction_id: STUB_TRANSACTION_ID,
      outcome: "approved",
      course_slug: course.slug,
      message: "Payment received. Your course is now open.",
    });

    expect(waafi.calls).toHaveLength(1);
    const call = waafi.calls[0];
    expect(call.url).toBe("https://sandbox.waafipay.net/asm");
    expect(call.serviceName).toBe("API_PURCHASE");
    expect(call.accountNo).toBe(MSISDN);
    expect(call.hadApiKey).toBe(true);
    expect(call.transactionInfo).toEqual({
      referenceId: body.id,
      invoiceId: String(body.id).replace(/-/g, "").slice(0, 20),
      amount: "5.00",
      currency: "USD",
      description: "Laambad course: Algebra & more",
    });

    const row = await prisma.payment.findUniqueOrThrow({ where: { id: String(body.id) } });
    expect(row).toMatchObject({ status: "paid", provider: "wafi", providerRefId: MSISDN, transactionId: STUB_TRANSACTION_ID, couponId: c.id });
    expect(row.paidAt).not.toBeNull();
    expect(row.idempotencyKey).toBeTruthy();
    expect(await couponUses(c.id)).toBe(1);
    expect(await hasPaidEnrollment(user, course.id)).toBe(true);
  });

  it("declined: the payment fails with WaafiPay's reason, no access, no coupon use", async () => {
    const { user, token } = await student();
    const course = await paidCourse();
    const c = await coupon(50);
    waafi.respond("declined");

    const res = await payCourse(token, course.id, { coupon_code: c.code });
    expect(res.status).toBe(200);
    const body = await json(res);
    expect(body).toMatchObject({ status: "failed", outcome: "declined", message: DECLINE_MESSAGE, course_slug: course.slug });
    const row = await prisma.payment.findUniqueOrThrow({ where: { id: String(body.id) } });
    expect(row).toMatchObject({ status: "failed", refundReason: DECLINE_NOTE, paidAt: null });
    expect(await couponUses(c.id)).toBe(0);
    expect(await hasPaidEnrollment(user, course.id)).toBe(false);
  });

  it.each(["slow", "malformed"] as const)("%s answer: outcome unknown, the payment stays pending for an admin, no access", async (answer) => {
    const { user, token } = await student();
    const course = await paidCourse();
    waafi.respond(answer);

    const body = await json(await payCourse(token, course.id));
    expect(body).toMatchObject({
      status: "pending",
      outcome: "unknown",
      message: "We could not confirm the payment yet. If money was taken from your account, the course will be opened after we verify it.",
    });
    const row = await prisma.payment.findUniqueOrThrow({ where: { id: String(body.id) } });
    expect(row).toMatchObject({ status: "pending", provider: "wafi", providerRefId: MSISDN, transactionId: null });
    expect(await hasPaidEnrollment(user, course.id)).toBe(false);
  });

  it("a second try while the first is still pending → 409 payment_in_progress, no second charge", async () => {
    const { token } = await student();
    const course = await paidCourse();
    waafi.respond("slow");
    await payCourse(token, course.id);

    const res = await payCourse(token, course.id);
    expect(res.status).toBe(409);
    expect(await json(res)).toMatchObject({ error: { code: "payment_in_progress" } });
    expect(waafi.calls).toHaveLength(1);
  });

  it("an invalid phone number → 400 and no charge", async () => {
    const { token } = await student();
    const course = await paidCourse();
    const res = await payCourse(token, course.id, { phone: "12" });
    expect(res.status).toBe(400);
    expect(waafi.calls).toHaveLength(0);
  });
});

describe("book checkout (books/:id/pay/waafi)", () => {
  it("approved: the order is paid, the coupon counted, the book is the student's", async () => {
    const { user, token } = await student();
    const book = await paidBook(6);
    const c = await coupon(50);

    const res = await payBook(token, book.id, { coupon_code: c.code });
    expect(res.status).toBe(200);
    const body = await json(res);
    expect(body).toEqual({
      id: ANY_UUID,
      book_id: book.id,
      amount: 300,
      currency: "USD",
      status: "paid",
      provider: "wafi",
      outcome: "approved",
      message: "Payment received. Your book is ready.",
    });
    expect(waafi.calls[0].transactionInfo).toEqual({
      referenceId: body.id,
      invoiceId: String(body.id).replace(/-/g, "").slice(0, 20),
      amount: "3.00",
      currency: "USD",
      description: "Laambad book: Paid book",
    });
    const row = await prisma.bookOrder.findUniqueOrThrow({ where: { id: String(body.id) } });
    expect(row).toMatchObject({ status: "paid", userId: user.id, providerRefId: MSISDN, transactionId: STUB_TRANSACTION_ID, couponId: c.id });
    expect(await couponUses(c.id)).toBe(1);
  });

  it("declined: the order fails with WaafiPay's reason in the note", async () => {
    const { token } = await student();
    const book = await paidBook();
    waafi.respond("declined");

    const body = await json(await payBook(token, book.id));
    expect(body).toMatchObject({ status: "failed", outcome: "declined", message: DECLINE_MESSAGE });
    expect(await prisma.bookOrder.findUniqueOrThrow({ where: { id: String(body.id) } })).toMatchObject({ status: "failed", note: DECLINE_NOTE });
  });

  it.each(["slow", "malformed"] as const)("%s answer: outcome unknown, the order stays pending", async (answer) => {
    const { token } = await student();
    const book = await paidBook();
    waafi.respond(answer);

    const body = await json(await payBook(token, book.id));
    expect(body).toMatchObject({
      status: "pending",
      outcome: "unknown",
      message: "We could not confirm the payment yet. If money was taken, the book will open after we verify it.",
    });
    expect(await prisma.bookOrder.findUniqueOrThrow({ where: { id: String(body.id) } })).toMatchObject({ status: "pending", transactionId: null });
  });
});

describe("bundle checkout (bundles/:id/pay/waafi)", () => {
  it("approved: the order is paid and every course of the diploma opens", async () => {
    const { user, token } = await student();
    const { bundle, courses } = await paidBundle(20);

    const res = await payBundle(token, bundle.id);
    expect(res.status).toBe(200);
    const body = await json(res);
    expect(body).toEqual({
      id: ANY_UUID,
      bundle_id: bundle.id,
      amount: 2000,
      currency: "USD",
      status: "paid",
      provider: "wafi",
      outcome: "approved",
      message: "Payment received. All courses are open.",
    });
    expect(waafi.calls[0].transactionInfo).toMatchObject({ referenceId: body.id, amount: "20.00", description: "Laambad bundle: Paid diploma" });
    expect(await prisma.bundleOrder.findUniqueOrThrow({ where: { id: String(body.id) } })).toMatchObject({
      status: "paid",
      providerRefId: MSISDN,
      transactionId: STUB_TRANSACTION_ID,
    });
    for (const c of courses) expect(await hasPaidEnrollment(user, c.id)).toBe(true);
  });

  it("declined: the order fails with the reason, no course opens", async () => {
    const { user, token } = await student();
    const { bundle, courses } = await paidBundle();
    waafi.respond("declined");

    const body = await json(await payBundle(token, bundle.id));
    expect(body).toMatchObject({ status: "failed", outcome: "declined", message: DECLINE_MESSAGE });
    expect(await prisma.bundleOrder.findUniqueOrThrow({ where: { id: String(body.id) } })).toMatchObject({ status: "failed", note: DECLINE_NOTE });
    expect(await hasPaidEnrollment(user, courses[0].id)).toBe(false);
  });

  it.each(["slow", "malformed"] as const)("%s answer: outcome unknown, the order stays pending", async (answer) => {
    const { token } = await student();
    const { bundle } = await paidBundle();
    waafi.respond(answer);

    const body = await json(await payBundle(token, bundle.id));
    expect(body).toMatchObject({
      status: "pending",
      outcome: "unknown",
      message: "We could not confirm the payment yet. If money was taken, the courses open after we verify it.",
    });
    expect(await prisma.bundleOrder.findUniqueOrThrow({ where: { id: String(body.id) } })).toMatchObject({ status: "pending" });
  });
});

describe("exam prep checkout (exam-preps/:id/buy, method waafi)", () => {
  const purchase = (user: TestUser, examId: string) => prisma.examPrepPurchase.findFirstOrThrow({ where: { userId: user.id, examId } });

  it("approved: the purchase is paid and holds WaafiPay's transaction id", async () => {
    const { user, token } = await student();
    const exam = await paidExamPrep(8);

    const res = await payExam(token, exam.id);
    expect(res.status).toBe(200);
    expect(await json(res)).toEqual({ outcome: "approved", message: "Payment received. You can start the exam." });
    const row = await purchase(user, exam.id);
    expect(row).toMatchObject({ status: "paid", provider: "waafi", providerRef: STUB_TRANSACTION_ID });
    expect(row.paidAt).not.toBeNull();
    expect(waafi.calls[0].transactionInfo).toEqual({
      referenceId: row.id,
      invoiceId: row.id.replace(/-/g, "").slice(0, 20),
      amount: "8.00",
      currency: "USD",
      description: "Laambad exam prep: Paid exam prep",
    });
  });

  it("declined: the purchase fails and keeps the payer number", async () => {
    const { user, token } = await student();
    const exam = await paidExamPrep();
    waafi.respond("declined");

    expect(await json(await payExam(token, exam.id))).toEqual({ outcome: "declined", message: DECLINE_MESSAGE });
    expect(await purchase(user, exam.id)).toMatchObject({ status: "failed", providerRef: MSISDN });
  });

  it.each(["slow", "malformed"] as const)("%s answer: outcome unknown, the purchase stays pending", async (answer) => {
    const { user, token } = await student();
    const exam = await paidExamPrep();
    waafi.respond(answer);

    expect(await json(await payExam(token, exam.id))).toEqual({
      outcome: "unknown",
      message: "We could not confirm the payment yet. If money was taken, the exam opens after we verify it.",
    });
    expect(await purchase(user, exam.id)).toMatchObject({ status: "pending", providerRef: MSISDN });
  });
});

describe("cart checkout (cart/pay/waafi)", () => {
  async function cartSetup() {
    const s = await student();
    const course = await paidCourse(10, "Cart course");
    const book = await paidBook(6);
    const c = await coupon(50);
    const items = [
      { kind: "course", id: course.id },
      { kind: "book", id: book.id },
    ];
    return { ...s, course, book, c, items };
  }
  const rowsOf = async (user: TestUser) => ({
    payments: await prisma.payment.findMany({ where: { userId: user.id } }),
    orders: await prisma.bookOrder.findMany({ where: { userId: user.id } }),
  });

  it("approved: ONE charge for the total, every row paid, coupons counted, the course opens", async () => {
    const { user, token, course, c, items } = await cartSetup();

    const res = await payCart(token, items, { coupon_code: c.code });
    expect(res.status).toBe(200);
    const body = await json(res);
    expect(body).toEqual({
      outcome: "approved",
      total: 800,
      reference: expect.stringMatching(/^CART-[0-9A-F]{6}$/),
      message: "Payment received. Everything in your cart is now open.",
    });

    expect(waafi.calls).toHaveLength(1);
    const info = waafi.calls[0].transactionInfo;
    expect(info).toMatchObject({ amount: "8.00", currency: "USD", description: `Laambad ${body.reference}: 2 items` });
    expect(info.invoiceId).toBe(info.referenceId.replace(/-/g, "").slice(0, 20));

    const { payments, orders } = await rowsOf(user);
    expect(payments).toHaveLength(1);
    expect(orders).toHaveLength(1);
    // the reference sent is the cart's own id, not a row id
    expect([payments[0].id, orders[0].id]).not.toContain(info.referenceId);
    expect(payments[0]).toMatchObject({ status: "paid", provider: "wafi", providerRefId: MSISDN, transactionId: STUB_TRANSACTION_ID, couponId: c.id });
    expect(payments[0].idempotencyKey).toBe(`${body.reference}:${payments[0].id}`);
    expect(orders[0]).toMatchObject({ status: "paid", provider: "wafi", providerRefId: MSISDN, transactionId: STUB_TRANSACTION_ID, couponId: c.id, note: body.reference });
    expect(Number(payments[0].amount)).toBe(5);
    expect(Number(orders[0].amount)).toBe(3);
    expect(await couponUses(c.id)).toBe(2);
    expect(await hasPaidEnrollment(user, course.id)).toBe(true);
  });

  it("declined: every row fails with the reason, nothing opens", async () => {
    const { user, token, course, items } = await cartSetup();
    waafi.respond("declined");

    const body = await json(await payCart(token, items));
    expect(body).toEqual({ outcome: "declined", total: 1600, reference: expect.stringMatching(/^CART-/), message: DECLINE_MESSAGE });
    const { payments, orders } = await rowsOf(user);
    expect(payments[0]).toMatchObject({ status: "failed", refundReason: DECLINE_NOTE });
    expect(orders[0]).toMatchObject({ status: "failed", note: DECLINE_NOTE });
    expect(await hasPaidEnrollment(user, course.id)).toBe(false);
  });

  it.each(["slow", "malformed"] as const)("%s answer: outcome unknown, every row stays pending", async (answer) => {
    const { user, token, items } = await cartSetup();
    waafi.respond(answer);

    const body = await json(await payCart(token, items));
    expect(body).toEqual({
      outcome: "unknown",
      total: 1600,
      reference: expect.stringMatching(/^CART-/),
      message: "We could not confirm the payment yet. If money was taken from your account, your items open after we verify it.",
    });
    const { payments, orders } = await rowsOf(user);
    expect(payments[0].status).toBe("pending");
    expect(orders[0]).toMatchObject({ status: "pending", note: body.reference });
  });
});

// ── admin approvals of a WaafiPay row left pending (no clear answer) ──

describe("admin approval", () => {
  async function pendingCoursePayment() {
    const s = await student();
    const course = await paidCourse();
    const c = await coupon(50);
    waafi.respond("slow");
    const body = await json(await payCourse(s.token, course.id, { coupon_code: c.code }));
    return { ...s, course, c, paymentId: String(body.id) };
  }

  it("course (payments/:id/complete): paid with the admin's reference, coupon counted once, course opens; again → already", async () => {
    const { user, course, c, paymentId } = await pendingCoursePayment();
    const admin = await adminToken();

    const res = await api("POST", `v1/payments/${paymentId}/complete`, { token: admin, body: { reference: "EVC-77" } });
    expect(res.status).toBe(200);
    expect(await json(res)).toEqual({ ok: true });
    expect(await prisma.payment.findUniqueOrThrow({ where: { id: paymentId } })).toMatchObject({ status: "paid", transactionId: "EVC-77" });
    expect(await couponUses(c.id)).toBe(1);
    expect(await hasPaidEnrollment(user, course.id)).toBe(true);

    expect(await json(await api("POST", `v1/payments/${paymentId}/complete`, { token: admin, body: {} }))).toEqual({ ok: true, already: true });
    expect(await couponUses(c.id)).toBe(1);
  });

  it("course (admin/orders/course/:id/approve) goes the same way", async () => {
    const { user, course, paymentId } = await pendingCoursePayment();
    const res = await api("POST", `v1/admin/orders/course/${paymentId}/approve`, { token: await adminToken(), body: {} });
    expect(await json(res)).toEqual({ ok: true });
    expect(await prisma.payment.findUniqueOrThrow({ where: { id: paymentId } })).toMatchObject({ status: "paid", transactionId: null });
    expect(await hasPaidEnrollment(user, course.id)).toBe(true);
  });

  it("course set to Completed by hand (admin/orders/course/:id/status): paid with the note, course opens", async () => {
    const { user, course, c, paymentId } = await pendingCoursePayment();
    const res = await api("POST", `v1/admin/orders/course/${paymentId}/status`, {
      token: await adminToken(),
      body: { status: "paid", reference: "EVC-9", note: "seen in the merchant portal" },
    });
    expect(await json(res)).toEqual({ ok: true, from: "pending", status: "paid" });
    expect(await prisma.payment.findUniqueOrThrow({ where: { id: paymentId } })).toMatchObject({
      status: "paid",
      transactionId: "EVC-9",
      refundReason: "seen in the merchant portal",
      refundedAt: null,
    });
    expect(await couponUses(c.id)).toBe(1);
    expect(await hasPaidEnrollment(user, course.id)).toBe(true);
  });

  it("course: a refunded payment cannot be completed (409)", async () => {
    const { paymentId } = await pendingCoursePayment();
    await prisma.payment.update({ where: { id: paymentId }, data: { status: "refunded" } });
    const res = await api("POST", `v1/payments/${paymentId}/complete`, { token: await adminToken(), body: {} });
    expect(res.status).toBe(409);
  });

  async function pendingBookOrder() {
    const s = await student();
    const book = await paidBook();
    const c = await coupon(50);
    waafi.respond("malformed");
    const body = await json(await payBook(s.token, book.id, { coupon_code: c.code }));
    return { ...s, book, c, orderId: String(body.id) };
  }

  it("book (admin/book-orders/:id/approve): paid with the reference, coupon counted once; again → already", async () => {
    const { c, orderId } = await pendingBookOrder();
    const admin = await adminToken();

    expect(await json(await api("POST", `v1/admin/book-orders/${orderId}/approve`, { token: admin, body: { reference: "EVC-5" } }))).toEqual({ ok: true });
    expect(await prisma.bookOrder.findUniqueOrThrow({ where: { id: orderId } })).toMatchObject({ status: "paid", transactionId: "EVC-5" });
    expect(await couponUses(c.id)).toBe(1);
    expect(await json(await api("POST", `v1/admin/orders/book/${orderId}/approve`, { token: admin, body: {} }))).toEqual({ ok: true, already: true });
    expect(await couponUses(c.id)).toBe(1);
  });

  it("book set to Completed by hand (admin/orders/book/:id/status): paid with reference and note", async () => {
    const { c, orderId } = await pendingBookOrder();
    const res = await api("POST", `v1/admin/orders/book/${orderId}/status`, {
      token: await adminToken(),
      body: { status: "paid", reference: "EVC-6", note: "checked" },
    });
    expect(await json(res)).toEqual({ ok: true, from: "pending", status: "paid" });
    expect(await prisma.bookOrder.findUniqueOrThrow({ where: { id: orderId } })).toMatchObject({ status: "paid", transactionId: "EVC-6", note: "checked" });
    expect(await couponUses(c.id)).toBe(1);
  });

  it("bundle (admin/bundle-orders/:id/approve): paid with the reference, every course opens; again → already", async () => {
    const { user, token } = await student();
    const { bundle, courses } = await paidBundle();
    waafi.respond("slow");
    const orderId = String((await json(await payBundle(token, bundle.id))).id);
    const admin = await adminToken();

    expect(await json(await api("POST", `v1/admin/bundle-orders/${orderId}/approve`, { token: admin, body: { reference: "EVC-8" } }))).toEqual({ ok: true });
    expect(await prisma.bundleOrder.findUniqueOrThrow({ where: { id: orderId } })).toMatchObject({ status: "paid", transactionId: "EVC-8" });
    for (const c of courses) expect(await hasPaidEnrollment(user, c.id)).toBe(true);
    expect(await json(await api("POST", `v1/admin/bundle-orders/${orderId}/approve`, { token: admin, body: {} }))).toEqual({ ok: true, already: true });
  });

  it("exam prep (staff/exam-prep-payments/:id paid): paid and listed in My exam prep; again → 409 not_pending", async () => {
    const { user, token } = await student();
    const exam = await paidExamPrep();
    waafi.respond("slow");
    await payExam(token, exam.id);
    const row = await prisma.examPrepPurchase.findFirstOrThrow({ where: { userId: user.id, examId: exam.id } });
    const admin = await adminToken();

    const res = await api("POST", `v1/staff/exam-prep-payments/${row.id}`, { token: admin, body: { action: "paid" } });
    expect(await json(res)).toEqual({ ok: true, status: "paid" });
    expect(await prisma.examPrepPurchase.findUniqueOrThrow({ where: { id: row.id } })).toMatchObject({ status: "paid", providerRef: MSISDN });
    const mine = await json<{ data: { id: string }[] }>(await api("GET", "v1/me/exam-preps", { token }));
    expect(mine.data.map((e) => e.id)).toContain(exam.id);

    const again = await api("POST", `v1/staff/exam-prep-payments/${row.id}`, { token: admin, body: { action: "paid" } });
    expect(again.status).toBe(409);
  });

  it("course: a 100% coupon put on by the admin (admin/orders/course/:id/coupon) settles the payment and opens the course", async () => {
    const { user, course, paymentId } = await pendingCoursePayment();
    const free = await coupon(100);

    const res = await api("POST", `v1/admin/orders/course/${paymentId}/coupon`, { token: await adminToken(), body: { code: free.code } });
    expect(await json(res)).toEqual({ ok: true, status: "paid", amount: 0 });
    const row = await prisma.payment.findUniqueOrThrow({ where: { id: paymentId } });
    expect(row).toMatchObject({ status: "paid", couponId: free.id, transactionId: null });
    expect(Number(row.amount)).toBe(0);
    expect(row.paidAt).not.toBeNull();
    expect(await couponUses(free.id)).toBe(1);
    expect(await hasPaidEnrollment(user, course.id)).toBe(true);
  });

  it("book: a 100% coupon put on by the admin (admin/orders/book/:id/coupon) settles the order with a note", async () => {
    const { orderId } = await pendingBookOrder();
    const free = await coupon(100);

    const res = await api("POST", `v1/admin/orders/book/${orderId}/coupon`, { token: await adminToken(), body: { code: free.code } });
    expect(await json(res)).toEqual({ ok: true, status: "paid", amount: 0 });
    const row = await prisma.bookOrder.findUniqueOrThrow({ where: { id: orderId } });
    expect(row).toMatchObject({ status: "paid", couponId: free.id, note: `coupon ${free.code} by admin`, transactionId: null });
    expect(Number(row.amount)).toBe(0);
    expect(await couponUses(free.id)).toBe(1);
  });

  it("exam prep (staff/exam-prep-payments/:id failed): the purchase fails", async () => {
    const { user, token } = await student();
    const exam = await paidExamPrep();
    waafi.respond("slow");
    await payExam(token, exam.id);
    const row = await prisma.examPrepPurchase.findFirstOrThrow({ where: { userId: user.id, examId: exam.id } });

    const res = await api("POST", `v1/staff/exam-prep-payments/${row.id}`, { token: await adminToken(), body: { action: "failed" } });
    expect(await json(res)).toEqual({ ok: true, status: "failed" });
    expect((await prisma.examPrepPurchase.findUniqueOrThrow({ where: { id: row.id } })).status).toBe("failed");
  });
});
