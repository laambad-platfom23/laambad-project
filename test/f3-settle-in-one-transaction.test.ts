/**
 * F3 — settling a payment (a WaafiPay approval or an admin approval) is one transaction: the status update
 * from pending → (stop when another settle got there first) → coupon count → access. A failure rolls it all
 * back, so the row stays pending and can be approved again. A refund closes access.
 * The gateway is the local stand-in (test/harness/waafipay-stub.ts).
 */
import { describe, expect, it } from "vitest";
import { prisma } from "@/lib/db";
import { api, json } from "./harness/api";
import { refuseRows } from "./harness/refuse-rows";
import {
  adminToken,
  coupon,
  couponUses,
  hasPaidEnrollment,
  paidBook,
  paidBundle,
  paidCourse,
  payBook,
  payBundle,
  payCart,
  payCourse,
  student,
} from "./harness/shop";
import { installWaafiPayStub, STUB_TRANSACTION_ID } from "./harness/waafipay-stub";

const waafi = installWaafiPayStub();

const enrollments = (userId: string, courseId: string) => prisma.enrollment.count({ where: { userId, courseId } });

async function ownsBook(token: string, bookId: string) {
  return (await json<{ owned?: boolean }>(await api("GET", `v1/books/${bookId}`, { token }))).owned === true;
}

/** Runs `checkout` with WaafiPay holding the PIN prompt; `meanwhile` runs before the APPROVED answer comes back. */
async function whilePromptOpen(checkout: () => Promise<Response>, meanwhile: () => Promise<void>) {
  const held = waafi.hold();
  const res = checkout();
  await held.arrived;
  await meanwhile();
  held.release();
  return res;
}

describe("F3: a settle that comes second changes nothing", () => {
  it("course: an admin approves while the PIN prompt is open, then WaafiPay approves → coupon counted once, one enrolment", async () => {
    const { user, token } = await student();
    const course = await paidCourse();
    const c = await coupon(50);
    const admin = await adminToken();

    const res = await whilePromptOpen(
      () => payCourse(token, course.id, { coupon_code: c.code }),
      async () => {
        const row = await prisma.payment.findFirstOrThrow({ where: { userId: user.id, status: "pending" } });
        expect((await api("POST", `v1/payments/${row.id}/complete`, { token: admin, body: { reference: "EVC-1" } })).status).toBe(200);
      }
    );
    expect(res.status).toBe(200);
    expect(await couponUses(c.id)).toBe(1);
    expect(await enrollments(user.id, course.id)).toBe(1);
    expect(await hasPaidEnrollment(user, course.id)).toBe(true);
    // the admin's settle stands: WaafiPay's answer did not overwrite it
    expect(await prisma.payment.findFirstOrThrow({ where: { userId: user.id } })).toMatchObject({ status: "paid", transactionId: "EVC-1" });
  });

  it("book: the same race → coupon counted once", async () => {
    const { user, token } = await student();
    const book = await paidBook();
    const c = await coupon(50);
    const admin = await adminToken();

    await whilePromptOpen(
      () => payBook(token, book.id, { coupon_code: c.code }),
      async () => {
        const row = await prisma.bookOrder.findFirstOrThrow({ where: { userId: user.id, status: "pending" } });
        expect((await api("POST", `v1/admin/book-orders/${row.id}/approve`, { token: admin, body: {} })).status).toBe(200);
      }
    );
    expect(await couponUses(c.id)).toBe(1);
    expect(await ownsBook(token, book.id)).toBe(true);
  });
});

describe("F3: settles at the same moment", () => {
  async function pendingCoursePayment(c?: { code: string }) {
    const s = await student();
    const course = await paidCourse();
    waafi.respond("slow");
    const paymentId = String((await json(await payCourse(s.token, course.id, c ? { coupon_code: c.code } : {}))).id);
    waafi.approve();
    return { ...s, course, paymentId };
  }

  it("two admins approve one payment at once → one settles, the other answers already; coupon counted once, one enrolment", async () => {
    const c = await coupon(50);
    const { user, course, paymentId } = await pendingCoursePayment(c);
    const [a, b] = [await adminToken(), await adminToken()];

    const answers = await Promise.all([
      api("POST", `v1/payments/${paymentId}/complete`, { token: a, body: {} }).then((r) => json(r)),
      api("POST", `v1/admin/orders/course/${paymentId}/approve`, { token: b, body: {} }).then((r) => json(r)),
    ]);
    expect(answers).toContainEqual({ ok: true });
    expect(answers).toContainEqual({ ok: true, already: true });
    expect(await couponUses(c.id)).toBe(1);
    expect(await enrollments(user.id, course.id)).toBe(1);
  });

  it("WaafiPay's APPROVED answer and an admin approval at the same moment → coupon counted once, one enrolment", async () => {
    const { user, token } = await student();
    const course = await paidCourse();
    const c = await coupon(50);
    const admin = await adminToken();

    const held = waafi.hold();
    const checkout = payCourse(token, course.id, { coupon_code: c.code });
    await held.arrived;
    const row = await prisma.payment.findFirstOrThrow({ where: { userId: user.id, status: "pending" } });
    held.release();
    const [res, approval] = await Promise.all([checkout, api("POST", `v1/payments/${row.id}/complete`, { token: admin, body: {} })]);
    expect(res.status).toBe(200);
    expect(approval.status).toBe(200);
    expect(await couponUses(c.id)).toBe(1);
    expect(await enrollments(user.id, course.id)).toBe(1);
    expect(await hasPaidEnrollment(user, course.id)).toBe(true);
  });

  it("two refunds of one paid payment at once → the coupon use is given back once", async () => {
    const { user, token } = await student();
    const course = await paidCourse();
    const c = await coupon(50);
    const paymentId = String((await json(await payCourse(token, course.id, { coupon_code: c.code }))).id);
    await prisma.coupon.update({ where: { id: c.id }, data: { usageCount: 5 } });
    const [a, b] = [await adminToken(), await adminToken()];

    await Promise.all([
      api("POST", `v1/payments/${paymentId}/refund`, { token: a, body: { reason: "one" } }),
      api("POST", `v1/admin/orders/course/${paymentId}/status`, { token: b, body: { status: "refunded" } }),
    ]);
    expect(await couponUses(c.id)).toBe(4);
    expect(await hasPaidEnrollment(user, course.id)).toBe(false);
  });

  it("a refund of a pending payment at the moment WaafiPay approves it → either paid and open, or refunded and closed, never in between", async () => {
    const { user, token } = await student();
    const course = await paidCourse();
    const c = await coupon(50);
    const admin = await adminToken();

    const held = waafi.hold();
    const checkout = payCourse(token, course.id, { coupon_code: c.code });
    await held.arrived;
    const row = await prisma.payment.findFirstOrThrow({ where: { userId: user.id, status: "pending" } });
    held.release();
    await Promise.all([checkout, api("POST", `v1/payments/${row.id}/refund`, { token: admin, body: {} })]);

    const { status } = await prisma.payment.findUniqueOrThrow({ where: { id: row.id } });
    if (status === "paid") {
      expect(await hasPaidEnrollment(user, course.id)).toBe(true);
      expect(await couponUses(c.id)).toBe(1);
    } else {
      expect(status).toBe("refunded");
      expect(await hasPaidEnrollment(user, course.id)).toBe(false);
      expect(await couponUses(c.id)).toBe(0);
    }
  });
});

describe("F3: a failure while giving access rolls the settle back", () => {
  it("WaafiPay approves but the enrolment cannot be written → the payment stays pending, no access, no coupon use; an admin approves it later", async () => {
    const { user, token } = await student();
    const course = await paidCourse();
    const c = await coupon(50);

    await refuseRows("enrollments", "INSERT", async () => {
      const res = await payCourse(token, course.id, { coupon_code: c.code });
      expect(res.status).toBe(200);
      expect(await json(res)).toMatchObject({ status: "pending", outcome: "unknown" });
    });
    const row = await prisma.payment.findFirstOrThrow({ where: { userId: user.id } });
    // WaafiPay's transaction id is kept for the admin who approves it later
    expect(row).toMatchObject({ status: "pending", paidAt: null, transactionId: STUB_TRANSACTION_ID });
    expect(await hasPaidEnrollment(user, course.id)).toBe(false);
    expect(await couponUses(c.id)).toBe(0);

    const again = await api("POST", `v1/payments/${row.id}/complete`, { token: await adminToken(), body: { reference: "EVC-2" } });
    expect(await json(again)).toEqual({ ok: true });
    expect(await hasPaidEnrollment(user, course.id)).toBe(true);
    expect(await couponUses(c.id)).toBe(1);
  });

  it("an admin approval that fails while opening the course leaves the payment pending; approving again works", async () => {
    const { user, token } = await student();
    const course = await paidCourse();
    const c = await coupon(50);
    waafi.respond("slow");
    const paymentId = String((await json(await payCourse(token, course.id, { coupon_code: c.code }))).id);
    const admin = await adminToken();

    await refuseRows("enrollments", "INSERT", async () => {
      expect((await api("POST", `v1/payments/${paymentId}/complete`, { token: admin, body: {} })).status).toBe(500);
    });
    expect(await prisma.payment.findUniqueOrThrow({ where: { id: paymentId } })).toMatchObject({ status: "pending", paidAt: null });
    expect(await couponUses(c.id)).toBe(0);
    expect(await hasPaidEnrollment(user, course.id)).toBe(false);

    expect(await json(await api("POST", `v1/payments/${paymentId}/complete`, { token: admin, body: {} }))).toEqual({ ok: true });
    expect(await couponUses(c.id)).toBe(1);
    expect(await hasPaidEnrollment(user, course.id)).toBe(true);
  });

  it("bundle: no course of the diploma opens when one cannot, and the order stays pending", async () => {
    const { user, token } = await student();
    const { bundle, courses } = await paidBundle();

    await refuseRows("enrollments", "INSERT", async () => {
      expect(await json(await payBundle(token, bundle.id))).toMatchObject({ status: "pending", outcome: "unknown" });
    });
    expect(await prisma.bundleOrder.findFirstOrThrow({ where: { userId: user.id } })).toMatchObject({ status: "pending" });
    for (const course of courses) expect(await hasPaidEnrollment(user, course.id)).toBe(false);
  });

  it("cart: all or nothing, a book settled before the course that fails is rolled back too", async () => {
    const { user, token } = await student();
    const book = await paidBook();
    const course = await paidCourse();
    const c = await coupon(50);

    await refuseRows("enrollments", "INSERT", async () => {
      const body = await json(
        await payCart(
          token,
          [
            { kind: "book", id: book.id },
            { kind: "course", id: course.id },
          ],
          { coupon_code: c.code }
        )
      );
      expect(body).toMatchObject({ outcome: "unknown" });
    });
    expect(await prisma.bookOrder.findFirstOrThrow({ where: { userId: user.id } })).toMatchObject({ status: "pending" });
    expect(await prisma.payment.findFirstOrThrow({ where: { userId: user.id } })).toMatchObject({ status: "pending" });
    expect(await ownsBook(token, book.id)).toBe(false);
    expect(await hasPaidEnrollment(user, course.id)).toBe(false);
    expect(await couponUses(c.id)).toBe(0);
  });
});

describe("F3: an admin settles only a pending order", () => {
  async function courseOrder(status: string) {
    const s = await student();
    const course = await paidCourse();
    waafi.respond("slow");
    const paymentId = String((await json(await payCourse(s.token, course.id))).id);
    await prisma.payment.update({ where: { id: paymentId }, data: { status } });
    return { ...s, course, paymentId };
  }

  it.each(["failed", "cancelled"])("course %s: Completed by hand and approve → 409 not_pending, no access", async (status) => {
    const { user, course, paymentId } = await courseOrder(status);
    const admin = await adminToken();

    const byHand = await api("POST", `v1/admin/orders/course/${paymentId}/status`, { token: admin, body: { status: "paid" } });
    expect(byHand.status).toBe(409);
    expect(await json(byHand)).toMatchObject({ error: { code: "not_pending" } });
    const approve = await api("POST", `v1/payments/${paymentId}/complete`, { token: admin, body: {} });
    expect(approve.status).toBe(409);
    expect(await json(approve)).toMatchObject({ error: { code: "not_pending" } });
    expect(await prisma.payment.findUniqueOrThrow({ where: { id: paymentId } })).toMatchObject({ status });
    expect(await hasPaidEnrollment(user, course.id)).toBe(false);
  });

  it("course refunded: Completed by hand → 409, no access", async () => {
    const { user, course, paymentId } = await courseOrder("refunded");
    const res = await api("POST", `v1/admin/orders/course/${paymentId}/status`, { token: await adminToken(), body: { status: "paid" } });
    expect(res.status).toBe(409);
    expect(await hasPaidEnrollment(user, course.id)).toBe(false);
  });

  it("course failed → set back to Pending, then Completed works (the way to fix a WaafiPay payment that failed by mistake)", async () => {
    const { user, course, paymentId } = await courseOrder("failed");
    const admin = await adminToken();
    expect((await api("POST", `v1/admin/orders/course/${paymentId}/status`, { token: admin, body: { status: "pending" } })).status).toBe(200);
    expect((await api("POST", `v1/admin/orders/course/${paymentId}/status`, { token: admin, body: { status: "paid" } })).status).toBe(200);
    expect(await hasPaidEnrollment(user, course.id)).toBe(true);
  });

  it("book cancelled: approve and Completed by hand → 409 not_pending, not the student's", async () => {
    const { token } = await student();
    const book = await paidBook();
    waafi.respond("slow");
    const orderId = String((await json(await payBook(token, book.id))).id);
    await prisma.bookOrder.update({ where: { id: orderId }, data: { status: "cancelled" } });
    const admin = await adminToken();

    expect((await api("POST", `v1/admin/book-orders/${orderId}/approve`, { token: admin, body: {} })).status).toBe(409);
    expect((await api("POST", `v1/admin/orders/book/${orderId}/status`, { token: admin, body: { status: "paid" } })).status).toBe(409);
    expect(await ownsBook(token, book.id)).toBe(false);
  });

  it("bundle failed: approve → 409 not_pending, no course opens; set back to Pending, then approve works", async () => {
    const { user, token } = await student();
    const { bundle, courses } = await paidBundle();
    waafi.respond("declined");
    const orderId = String((await json(await payBundle(token, bundle.id))).id);
    const admin = await adminToken();

    const res = await api("POST", `v1/admin/bundle-orders/${orderId}/approve`, { token: admin, body: {} });
    expect(res.status).toBe(409);
    expect(await json(res)).toMatchObject({ error: { code: "not_pending" } });
    for (const c of courses) expect(await hasPaidEnrollment(user, c.id)).toBe(false);

    expect(await json(await api("POST", `v1/admin/bundle-orders/${orderId}/reopen`, { token: admin, body: {} }))).toEqual({ ok: true, status: "pending" });
    expect(await json(await api("POST", `v1/admin/bundle-orders/${orderId}/approve`, { token: admin, body: {} }))).toEqual({ ok: true });
    for (const c of courses) expect(await hasPaidEnrollment(user, c.id)).toBe(true);
  });

  it("bundle: only a failed or cancelled order can be set back to Pending (a paid one → 409)", async () => {
    const { token } = await student();
    const { bundle } = await paidBundle();
    const orderId = String((await json(await payBundle(token, bundle.id))).id);
    const res = await api("POST", `v1/admin/bundle-orders/${orderId}/reopen`, { token: await adminToken(), body: {} });
    expect(res.status).toBe(409);
    expect(await prisma.bundleOrder.findUniqueOrThrow({ where: { id: orderId } })).toMatchObject({ status: "paid" });
  });
});

describe("F3: a refund closes access (SEC PAY-004)", () => {
  it("course (payments/:id/refund): refunded with the reason, the course closes and the coupon use is given back", async () => {
    const { user, token } = await student();
    const course = await paidCourse();
    const c = await coupon(50);
    const paymentId = String((await json(await payCourse(token, course.id, { coupon_code: c.code }))).id);
    expect(await hasPaidEnrollment(user, course.id)).toBe(true);

    const res = await api("POST", `v1/payments/${paymentId}/refund`, { token: await adminToken(), body: { reason: "student asked" } });
    expect(res.status).toBe(200);
    expect(await prisma.payment.findUniqueOrThrow({ where: { id: paymentId } })).toMatchObject({ status: "refunded", refundReason: "student asked" });
    expect(await hasPaidEnrollment(user, course.id)).toBe(false);
    expect(await couponUses(c.id)).toBe(0);
  });

  it("course (admin/orders/course/:id/status refunded): the course closes", async () => {
    const { user, token } = await student();
    const course = await paidCourse();
    const paymentId = String((await json(await payCourse(token, course.id))).id);

    await api("POST", `v1/admin/orders/course/${paymentId}/status`, { token: await adminToken(), body: { status: "refunded" } });
    expect(await hasPaidEnrollment(user, course.id)).toBe(false);
  });

  it("book (admin/orders/book/:id/status refunded): the book is no longer the student's", async () => {
    const { token } = await student();
    const book = await paidBook();
    const orderId = String((await json(await payBook(token, book.id))).id);
    expect(await ownsBook(token, book.id)).toBe(true);

    await api("POST", `v1/admin/orders/book/${orderId}/status`, { token: await adminToken(), body: { status: "refunded" } });
    expect(await ownsBook(token, book.id)).toBe(false);
  });
});
