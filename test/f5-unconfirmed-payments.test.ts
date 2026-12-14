/**
 * F5a — WaafiPay payments with no clear answer: rows still `pending` 10 minutes after the checkout are listed
 * on the admin page "Unconfirmed WaafiPay payments", with the reference to search for in the WaafiPay
 * merchant portal and approve / mark-failed actions (F3 settle). A job (GitHub Actions every 10 minutes,
 * Decision 6) releases stale payment locks. The student sees "being checked" on such an order.
 * The gateway is the local stand-in (test/harness/waafipay-stub.ts).
 */
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { prisma } from "@/lib/db";
import { api, json } from "./harness/api";
import { adminToken, hasPaidEnrollment, paidBook, paidCourse, paidExamPrep, payCart, payCourse, payExam, student } from "./harness/shop";
import { installWaafiPayStub } from "./harness/waafipay-stub";

const waafi = installWaafiPayStub();

const CRON_SECRET = "f5-test-cron-secret";
beforeAll(() => {
  process.env.CRON_SECRET = CRON_SECRET;
});
afterAll(() => {
  delete process.env.CRON_SECRET;
});

type Unconfirmed = {
  reference: string | null;
  rows: { kind: string; id: string; item_title: string }[];
};

/** A course checkout WaafiPay never answered: the row stays pending. `minutesAgo` moves its creation back. */
async function unansweredCoursePayment(minutesAgo: number) {
  const s = await student();
  const course = await paidCourse();
  waafi.respond("slow");
  const paymentId = String((await json(await payCourse(s.token, course.id))).id);
  waafi.approve();
  await prisma.payment.update({ where: { id: paymentId }, data: { createdAt: new Date(Date.now() - minutesAgo * 60_000) } });
  return { ...s, course, paymentId };
}

async function unconfirmedList(token: string) {
  return (await json<{ data: Unconfirmed[] }>(await api("GET", "v1/admin/unconfirmed-payments", { token }))).data;
}

const listed = (list: Unconfirmed[], id: string) => list.some((p) => p.rows.some((r) => r.id === id));

describe("F5: the admin list of unconfirmed WaafiPay payments", () => {
  it("a pending row older than 10 minutes is listed with the reference sent to WaafiPay; a newer one is not", async () => {
    const old = await unansweredCoursePayment(11);
    const recent = await unansweredCoursePayment(2);
    const list = await unconfirmedList(await adminToken());

    expect(listed(list, old.paymentId)).toBe(true);
    expect(listed(list, recent.paymentId)).toBe(false);
    const entry = list.find((p) => p.rows.some((r) => r.id === old.paymentId))!;
    // a one-product checkout sends its row id as WaafiPay's referenceId
    expect(entry.reference).toBe(old.paymentId);
    expect(entry.rows[0]).toMatchObject({ kind: "course", item_title: old.course.title });
  });
});

describe("F5: only admins", () => {
  it("a student gets 403 on the list and the actions; no sign-in gets 401", async () => {
    const { paymentId } = await unansweredCoursePayment(11);
    const { token } = await student();
    expect((await api("GET", "v1/admin/unconfirmed-payments", { token })).status).toBe(403);
    expect((await api("POST", `v1/admin/unconfirmed-payments/course/${paymentId}/approve`, { token, body: {} })).status).toBe(403);
    expect((await api("POST", `v1/admin/unconfirmed-payments/course/${paymentId}/fail`, { token, body: {} })).status).toBe(403);
    expect((await api("GET", "v1/admin/unconfirmed-payments")).status).toBe(401);
  });
});

describe("F5: approve from the list", () => {
  it("approve twice (double click) → the course opens once, the second answer is already", async () => {
    const { user, course, paymentId } = await unansweredCoursePayment(11);
    const admin = await adminToken();
    const [a, b] = await Promise.all([
      api("POST", `v1/admin/unconfirmed-payments/course/${paymentId}/approve`, { token: admin, body: { reference: "WAAFI-PORTAL-7" } }).then((r) => json(r)),
      api("POST", `v1/admin/unconfirmed-payments/course/${paymentId}/approve`, { token: admin, body: {} }).then((r) => json(r)),
    ]);
    expect([a, b]).toContainEqual(expect.objectContaining({ ok: true, settled: 1 }));
    expect([a, b]).toContainEqual({ ok: true, already: true });
    expect(await prisma.enrollment.count({ where: { userId: user.id, courseId: course.id } })).toBe(1);
    expect(await hasPaidEnrollment(user, course.id)).toBe(true);
    expect(listed(await unconfirmedList(admin), paymentId)).toBe(false);
  });

  it("an approval racing WaafiPay's own approval of the same order → access once", async () => {
    const { user, token } = await student();
    const course = await paidCourse();
    const admin = await adminToken();
    const held = waafi.hold();
    const checkout = payCourse(token, course.id);
    await held.arrived;
    const row = await prisma.payment.findFirstOrThrow({ where: { userId: user.id, status: "pending" } });
    // WaafiPay's answer comes very late: the row is already on the list
    await prisma.payment.update({ where: { id: row.id }, data: { createdAt: new Date(Date.now() - 11 * 60_000) } });
    held.release();
    const [res, approval] = await Promise.all([checkout, api("POST", `v1/admin/unconfirmed-payments/course/${row.id}/approve`, { token: admin, body: {} })]);
    expect(res.status).toBe(200);
    expect(approval.status).toBe(200);
    expect(await prisma.enrollment.count({ where: { userId: user.id, courseId: course.id } })).toBe(1);
    expect(await hasPaidEnrollment(user, course.id)).toBe(true);
  });

  it("a cart is one charge: approving one of its rows settles all of them", async () => {
    const { user, token } = await student();
    const course = await paidCourse();
    const book = await paidBook();
    waafi.respond("slow");
    await payCart(token, [
      { kind: "course", id: course.id },
      { kind: "book", id: book.id },
    ]);
    waafi.approve();
    const old = new Date(Date.now() - 11 * 60_000);
    await prisma.payment.updateMany({ where: { userId: user.id }, data: { createdAt: old } });
    await prisma.bookOrder.updateMany({ where: { userId: user.id }, data: { createdAt: old } });
    const admin = await adminToken();
    const payment = await prisma.payment.findFirstOrThrow({ where: { userId: user.id } });

    const entry = (await unconfirmedList(admin)).find((p) => p.rows.some((r) => r.id === payment.id))!;
    expect(entry.rows.map((r) => r.kind).sort()).toEqual(["book", "course"]);

    expect(await json(await api("POST", `v1/admin/unconfirmed-payments/course/${payment.id}/approve`, { token: admin, body: {} }))).toMatchObject({ ok: true, settled: 2 });
    expect(await hasPaidEnrollment(user, course.id)).toBe(true);
    expect((await prisma.bookOrder.findFirstOrThrow({ where: { userId: user.id } })).status).toBe("paid");
  });
});

describe("F5: mark failed", () => {
  it("closes the row with no access, and it leaves the list", async () => {
    const { user, course, paymentId } = await unansweredCoursePayment(11);
    const admin = await adminToken();
    const res = await api("POST", `v1/admin/unconfirmed-payments/course/${paymentId}/fail`, { token: admin, body: { note: "nothing in the portal" } });
    expect(await json(res)).toMatchObject({ ok: true, failed: 1 });
    expect((await prisma.payment.findUniqueOrThrow({ where: { id: paymentId } })).status).toBe("failed");
    expect(await hasPaidEnrollment(user, course.id)).toBe(false);
    expect(listed(await unconfirmedList(admin), paymentId)).toBe(false);
    // approving it afterwards is refused: it must be set back to Pending on the Orders page first
    expect((await api("POST", `v1/admin/unconfirmed-payments/course/${paymentId}/approve`, { token: admin, body: {} })).status).toBe(409);
  });

  it("after the order was approved meanwhile → 409, the order stays paid", async () => {
    const { user, course, paymentId } = await unansweredCoursePayment(11);
    const admin = await adminToken();
    await api("POST", `v1/admin/unconfirmed-payments/course/${paymentId}/approve`, { token: admin, body: {} });
    expect((await api("POST", `v1/admin/unconfirmed-payments/course/${paymentId}/fail`, { token: admin, body: {} })).status).toBe(409);
    expect(await hasPaidEnrollment(user, course.id)).toBe(true);
  });
});

describe("F5: the job (GitHub Actions every 10 minutes)", () => {
  const runJob = (secret?: string) => api("GET", "cron/waafi-unconfirmed", secret ? { headers: { authorization: `Bearer ${secret}` } } : {});

  it("releases a payment lock whose time is up, keeps one still running, and counts the unconfirmed payments", async () => {
    const stale = await student();
    const running = await student();
    await unansweredCoursePayment(11);
    const t = Date.now();
    await prisma.paymentLock.create({ data: { userId: stale.user.id, reference: "stale", startedAt: new Date(t - 600_000), expiresAt: new Date(t - 60_000) } });
    await prisma.paymentLock.create({ data: { userId: running.user.id, reference: "running", startedAt: new Date(t), expiresAt: new Date(t + 120_000) } });

    const res = await runJob(CRON_SECRET);
    expect(res.status).toBe(200);
    const body = await json<{ locks_released: number; unconfirmed: number }>(res);
    expect(body.locks_released).toBeGreaterThanOrEqual(1);
    expect(body.unconfirmed).toBeGreaterThanOrEqual(1);
    expect(await prisma.paymentLock.findUnique({ where: { userId: stale.user.id } })).toBeNull();
    expect(await prisma.paymentLock.findUnique({ where: { userId: running.user.id } })).not.toBeNull();
  });

  it("without the cron secret → 401", async () => {
    expect((await runJob()).status).toBe(401);
    expect((await runJob("wrong")).status).toBe(401);
  });
});

describe("F5: the student's order page", () => {
  it("an unconfirmed payment says it is being checked; a newer pending one does not yet", async () => {
    const old = await unansweredCoursePayment(11);
    const recent = await unansweredCoursePayment(2);
    const mine = async (token: string) => (await json<{ data: { id: string; being_checked?: boolean }[] }>(await api("GET", "v1/my/orders", { token }))).data;

    expect((await mine(old.token)).find((o) => o.id === old.paymentId)).toMatchObject({ being_checked: true });
    expect((await mine(recent.token)).find((o) => o.id === recent.paymentId)).toMatchObject({ being_checked: false });
  });
});

describe("F5 review: the actions only take unconfirmed payments", () => {
  it("a pending payment younger than 10 minutes (its PIN prompt may still be open) cannot be approved or failed here → 409", async () => {
    const { paymentId } = await unansweredCoursePayment(2);
    const admin = await adminToken();
    for (const action of ["approve", "fail"]) {
      const res = await api("POST", `v1/admin/unconfirmed-payments/course/${paymentId}/${action}`, { token: admin, body: {} });
      expect(res.status).toBe(409);
      expect(await json(res)).toMatchObject({ error: { code: "not_unconfirmed_yet" } });
    }
    expect((await prisma.payment.findUniqueOrThrow({ where: { id: paymentId } })).status).toBe("pending");
  });

  it("mark failed twice (double click) → one fails it, the other answers already", async () => {
    const { paymentId } = await unansweredCoursePayment(11);
    const admin = await adminToken();
    const answers = await Promise.all(
      [1, 2].map(() => api("POST", `v1/admin/unconfirmed-payments/course/${paymentId}/fail`, { token: admin, body: {} }).then((r) => json(r)))
    );
    expect(answers).toContainEqual(expect.objectContaining({ ok: true, failed: 1 }));
    expect(answers).toContainEqual({ ok: true, already: true });
  });

  it("a body field of the wrong type → 400", async () => {
    const { paymentId } = await unansweredCoursePayment(11);
    const res = await api("POST", `v1/admin/unconfirmed-payments/course/${paymentId}/approve`, { token: await adminToken(), body: { reference: 5 } });
    expect(res.status).toBe(400);
  });
});

describe("F5 review: exam prep says it is being checked", () => {
  it("an unconfirmed exam-prep payment → payment_being_checked on the exam page", async () => {
    const { token } = await student();
    const exam = await paidExamPrep();
    waafi.respond("slow");
    await payExam(token, exam.id);
    waafi.approve();
    const view = async () => json<{ payment_pending: boolean; payment_being_checked: boolean }>(await api("GET", `exam-preps/${exam.slug}`, { token }));
    expect(await view()).toMatchObject({ payment_pending: true, payment_being_checked: false });
    await prisma.examPrepPurchase.updateMany({ where: { examId: exam.id }, data: { createdAt: new Date(Date.now() - 11 * 60_000) } });
    expect(await view()).toMatchObject({ payment_pending: true, payment_being_checked: true });
  });
});
