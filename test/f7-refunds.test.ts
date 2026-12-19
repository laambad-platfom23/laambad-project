/**
 * F7 — refunds to the Laambad balance. The credit, the payment status, the closed course and the coupon give-back
 * are one transaction; eligibility comes from the server's own evidence (opened VdoCipher videos, downloaded
 * course files, a finished final-quiz attempt), not from the progress the browser reports; one automatic refund
 * per 90 days, later requests wait for an admin (payment status `refund_requested`).
 */
import { describe, expect, it } from "vitest";
import { newId, prisma } from "@/lib/db";
import { api, json } from "./harness/api";
import { createLesson } from "./harness/fixtures";
import { refuseRows } from "./harness/refuse-rows";
import { adminToken, coupon, couponUses, hasPaidEnrollment, paidCourse, payCourse, student } from "./harness/shop";
import { installVdoCipherStub, TEST_VDOCIPHER_VIDEO_ID } from "./harness/vdocipher-stub";
import { installWaafiPayStub } from "./harness/waafipay-stub";

// the VdoCipher stand-in first: the WaafiPay stand-in (put back before each test) passes other hosts on to it
installVdoCipherStub();
const waafi = installWaafiPayStub();

/** A paid course with `videos` VdoCipher lessons, bought through WaafiPay by a new student. */
async function boughtCourse(videos = 4, body: Record<string, unknown> = {}) {
  const s = await student();
  const course = await paidCourse();
  const lessons = [];
  for (let i = 0; i < videos; i++)
    lessons.push(
      await createLesson({
        course,
        title: `Video ${i + 1}`,
        vdocipherVideoId: TEST_VDOCIPHER_VIDEO_ID,
      }),
    );
  const paid = await json<{ id: string; status: string }>(await payCourse(s.token, course.id, body));
  expect(paid.status).toBe("paid");
  return { ...s, course, lessons, paymentId: paid.id };
}

const openVideo = (token: string, lessonId: string) => api("GET", `v1/lessons/${lessonId}/vdocipher`, { token });

const askRefund = (token: string, paymentId: string) =>
  api("POST", "v1/me/refunds", {
    token,
    body: { payment_id: paymentId, reason: "not what I expected" },
  });

/** A published quiz of the course with one finished attempt by the student. */
async function finishedQuiz(user: { id: string }, course: { id: string }, requiredForCert: boolean) {
  const t = new Date();
  const quiz = await prisma.quiz.create({
    data: {
      id: newId(),
      courseId: course.id,
      title: requiredForCert ? "Final quiz" : "Practice quiz",
      published: true,
      requiredForCert,
      createdAt: t,
      updatedAt: t,
    },
  });
  await prisma.quizAttempt.create({
    data: {
      id: newId(),
      quizId: quiz.id,
      userId: user.id,
      startedAt: t,
      finishedAt: t,
      createdAt: t,
      updatedAt: t,
    },
  });
}

async function refundable(token: string, paymentId: string) {
  const w = await json<{
    refundable: { payment_id: string; eligible: boolean; reasons: string[] }[];
  }>(await api("GET", "v1/me/wallet", { token }));
  return w.refundable.find((r) => r.payment_id === paymentId);
}

describe("F7: eligibility comes from the server's evidence", () => {
  it("opened videos over the limit → not eligible, though the browser reports 0%", async () => {
    const { token, lessons, paymentId } = await boughtCourse(4);
    for (const l of lessons.slice(0, 2)) expect((await openVideo(token, l.id)).status).toBe(200);
    // the browser never reported any progress: every lesson stays at 0%
    expect(
      await prisma.lessonProgress.count({
        where: {
          completedPercent: { gt: 0 },
          lessonId: { in: lessons.map((l) => l.id) },
        },
      }),
    ).toBe(0);

    expect((await refundable(token, paymentId))?.eligible).toBe(false);
    const res = await askRefund(token, paymentId);
    expect(res.status).toBe(409);
    expect(await json(res)).toMatchObject({
      error: { code: "refund_not_allowed" },
    });
  });

  it("opened videos at the limit → eligible, and the refund credits the balance", async () => {
    const { token, lessons, paymentId } = await boughtCourse(4);
    expect((await openVideo(token, lessons[0].id)).status).toBe(200);

    expect((await refundable(token, paymentId))?.eligible).toBe(true);
    const res = await askRefund(token, paymentId);
    expect(res.status).toBe(200);
    expect(await json(res)).toMatchObject({
      ok: true,
      credited: 1000,
      balance: 1000,
    });
  });

  it("a finished attempt on a quiz that counts toward the certificate → not eligible", async () => {
    const { user, token, course, paymentId } = await boughtCourse(4);
    await finishedQuiz(user, course, true);

    expect((await refundable(token, paymentId))?.eligible).toBe(false);
    expect((await askRefund(token, paymentId)).status).toBe(409);
  });

  it("a finished practice-quiz attempt does not block the refund", async () => {
    const { user, token, course, paymentId } = await boughtCourse(4);
    await finishedQuiz(user, course, false);

    expect((await askRefund(token, paymentId)).status).toBe(200);
  });

  it("a downloaded course file → not eligible (the student keeps the file)", async () => {
    const { token, course, paymentId } = await boughtCourse(4);
    const file = await prisma.courseResource.create({
      data: {
        id: newId(),
        courseId: course.id,
        title: "Workbook",
        kind: "file",
        url: "https://storeid123.public.blob.vercel-storage.com/course/workbook.pdf",
      },
    });
    expect((await refundable(token, paymentId))?.eligible).toBe(true);

    expect((await api("GET", `v1/resources/${file.id}/link`, { token })).status).toBe(200);

    expect((await refundable(token, paymentId))?.eligible).toBe(false);
    expect((await askRefund(token, paymentId)).status).toBe(409);
  });
});

const balance = async (token: string) => (await json<{ balance: number }>(await api("GET", "v1/me/wallet", { token }))).balance;

describe("F7: the refund is all or nothing", () => {
  it("a failure after the credit (closing the course) leaves neither the credit nor the closed course", async () => {
    const c = await coupon(50);
    const { user, token, course, paymentId } = await boughtCourse(4, {
      coupon_code: c.code,
    });
    expect(await couponUses(c.id)).toBe(1);

    await refuseRows("enrollments", "UPDATE", async () => {
      expect((await askRefund(token, paymentId)).status).toBe(500);
    });
    expect(await balance(token)).toBe(0);
    expect(await hasPaidEnrollment(user, course.id)).toBe(true);
    expect(await couponUses(c.id)).toBe(1);
    expect((await prisma.payment.findUniqueOrThrow({ where: { id: paymentId } })).status).toBe("paid");

    // nothing half-done is left behind: asking again works
    expect((await askRefund(token, paymentId)).status).toBe(200);
    expect(await balance(token)).toBe(500);
    expect(await hasPaidEnrollment(user, course.id)).toBe(false);
    expect(await couponUses(c.id)).toBe(0);
  });
});

describe("F7: a refund racing a WaafiPay approval of the same order", () => {
  it("ends in one consistent state: paid and open with no credit, or refunded, closed and credited", async () => {
    const { user, token } = await student();
    const course = await paidCourse();
    const c = await coupon(50);

    const held = waafi.hold();
    const checkout = payCourse(token, course.id, { coupon_code: c.code });
    await held.arrived;
    const row = await prisma.payment.findFirstOrThrow({
      where: { userId: user.id, status: "pending" },
    });
    held.release();
    await Promise.all([checkout, askRefund(token, row.id)]);

    const { status } = await prisma.payment.findUniqueOrThrow({
      where: { id: row.id },
    });
    if (status === "paid") {
      expect(await hasPaidEnrollment(user, course.id)).toBe(true);
      expect(await balance(token)).toBe(0);
      expect(await couponUses(c.id)).toBe(1);
    } else {
      expect(status).toBe("refunded");
      expect(await hasPaidEnrollment(user, course.id)).toBe(false);
      expect(await balance(token)).toBe(500);
      expect(await couponUses(c.id)).toBe(0);
    }
  });
});

describe("F7: one automatic refund per 90 days (Decision 6)", () => {
  /** a second course bought by the same student */
  async function secondCourse(token: string) {
    const course = await paidCourse();
    const paid = await json<{ id: string }>(await payCourse(token, course.id));
    return { course, paymentId: paid.id };
  }

  it("a second request inside 90 days goes to the admin queue; the course stays open; an admin approves it with the existing admin refund", async () => {
    const first = await boughtCourse(1);
    expect((await askRefund(first.token, first.paymentId)).status).toBe(200);
    const { course, paymentId } = await secondCourse(first.token);

    const res = await askRefund(first.token, paymentId);
    expect(res.status).toBe(200);
    expect(await json(res)).toMatchObject({
      ok: true,
      queued: true,
      status: "refund_requested",
    });
    expect((await prisma.payment.findUniqueOrThrow({ where: { id: paymentId } })).status).toBe("refund_requested");
    expect(await hasPaidEnrollment(first.user, course.id)).toBe(true);
    expect(await balance(first.token)).toBe(1000);
    // the wallet page still lists it, with why it cannot be asked again; asking again changes nothing
    expect((await refundable(first.token, paymentId))?.reasons.join(" ")).toMatch(/waiting for an admin/);
    expect((await askRefund(first.token, paymentId)).status).toBe(409);

    const admin = await adminToken();
    const queue = await json<{ requests: { payment_id: string }[] }>(await api("GET", "v1/admin/wallet", { token: admin }));
    expect(queue.requests.map((r) => r.payment_id)).toContain(paymentId);

    expect(
      (
        await api("POST", `v1/payments/${paymentId}/refund`, {
          token: admin,
          body: { reason: "approved" },
        })
      ).status,
    ).toBe(200);
    expect((await prisma.payment.findUniqueOrThrow({ where: { id: paymentId } })).status).toBe("refunded");
    expect(await hasPaidEnrollment(first.user, course.id)).toBe(false);
    expect(await balance(first.token)).toBe(2000);
  });

  it("an admin declines a queued request by setting the order back to Completed: no credit, the course stays open", async () => {
    const first = await boughtCourse(1);
    expect((await askRefund(first.token, first.paymentId)).status).toBe(200);
    const { course, paymentId } = await secondCourse(first.token);
    expect(await json(await askRefund(first.token, paymentId))).toMatchObject({
      queued: true,
    });

    const admin = await adminToken();
    expect(
      (
        await api("POST", `v1/admin/orders/course/${paymentId}/status`, {
          token: admin,
          body: { status: "paid" },
        })
      ).status,
    ).toBe(200);
    expect((await prisma.payment.findUniqueOrThrow({ where: { id: paymentId } })).status).toBe("paid");
    expect(await hasPaidEnrollment(first.user, course.id)).toBe(true);
    expect(await balance(first.token)).toBe(1000);
  });

  it("after 90 days the next refund is automatic again", async () => {
    const first = await boughtCourse(1);
    expect((await askRefund(first.token, first.paymentId)).status).toBe(200);
    await prisma.walletTransaction.updateMany({
      where: { userId: first.user.id, kind: "refund" },
      data: { createdAt: new Date(Date.now() - 91 * 86_400_000) },
    });
    const { paymentId } = await secondCourse(first.token);

    expect(await json(await askRefund(first.token, paymentId))).toMatchObject({ ok: true, credited: 1000 });
  });

  it("a refund an admin approved does not count as the student's automatic refund", async () => {
    const first = await boughtCourse(1);
    expect((await askRefund(first.token, first.paymentId)).status).toBe(200);
    const second = await secondCourse(first.token);
    expect(await json(await askRefund(first.token, second.paymentId))).toMatchObject({ queued: true });
    expect((await api("POST", `v1/payments/${second.paymentId}/refund`, { token: await adminToken(), body: {} })).status).toBe(200);
    // only the first (automatic) refund is older than 90 days
    await prisma.walletTransaction.updateMany({
      where: { paymentId: first.paymentId },
      data: { createdAt: new Date(Date.now() - 91 * 86_400_000) },
    });
    const third = await secondCourse(first.token);

    expect(await json(await askRefund(first.token, third.paymentId))).toMatchObject({ ok: true, credited: 1000 });
  });
});
