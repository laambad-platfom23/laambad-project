/**
 * F1 — one WaafiPay prompt in progress per user, for any product (`payment_locks`).
 * F2 — every row a WaafiPay checkout writes keeps the `referenceId` sent to WaafiPay (`provider_reference`).
 * The gateway is the local stand-in (test/harness/waafipay-stub.ts).
 */
import { describe, expect, it } from "vitest";
import { prisma } from "@/lib/db";
import { json } from "./harness/api";
import { paidBook, paidBundle, paidCourse, paidExamPrep, payBook, payBundle, payCart, payCourse, payExam, student } from "./harness/shop";
import { installWaafiPayStub } from "./harness/waafipay-stub";

const waafi = installWaafiPayStub();

/**
 * Starts two checkouts while the first one's prompt is still waiting for the PIN. The answer that comes
 * back first is the one that was refused (the other is held at the gateway until released).
 */
async function overlapping(first: () => Promise<Response>, second: () => Promise<Response>) {
  const held = waafi.hold();
  const a = first();
  await held.arrived;
  const refused = await second();
  held.release();
  return { accepted: await a, refused };
}

/** A payment_locks row as a checkout killed mid-prompt leaves it, expiring `inSeconds` from now. */
async function leftBehindLock(userId: string, inSeconds: number) {
  const t = Date.now();
  await prisma.paymentLock.create({
    data: { userId, reference: "killed-checkout", startedAt: new Date(t - 180_000), expiresAt: new Date(t + inSeconds * 1000) },
  });
}

describe("F1: one WaafiPay prompt per user at a time", () => {
  it("a second checkout of the same course while the first waits for the PIN → 409 payment_in_progress, one charge", async () => {
    const { token } = await student();
    const course = await paidCourse();

    const { accepted, refused } = await overlapping(
      () => payCourse(token, course.id),
      () => payCourse(token, course.id)
    );
    expect(refused.status).toBe(409);
    expect(await json(refused)).toMatchObject({ error: { code: "payment_in_progress" } });
    expect(accepted.status).toBe(200);
    expect(await json(accepted)).toMatchObject({ outcome: "approved" });
    expect(waafi.calls).toHaveLength(1);
  });

  it("a checkout of another product (a book) while a course prompt waits → 409, one charge", async () => {
    const { token } = await student();
    const course = await paidCourse();
    const book = await paidBook();

    const { accepted, refused } = await overlapping(
      () => payCourse(token, course.id),
      () => payBook(token, book.id)
    );
    expect(refused.status).toBe(409);
    expect(await json(refused)).toMatchObject({ error: { code: "payment_in_progress" } });
    expect(accepted.status).toBe(200);
    expect(waafi.calls).toHaveLength(1);
  });

  it("a lock left behind by a killed checkout expires: the next checkout goes through", async () => {
    const { user, token } = await student();
    const course = await paidCourse();
    await leftBehindLock(user.id, -1);

    const res = await payCourse(token, course.id);
    expect(res.status).toBe(200);
    expect(await json(res)).toMatchObject({ outcome: "approved" });
    expect(waafi.calls).toHaveLength(1);
  });

  it("a lock that has not expired yet (a prompt still in progress elsewhere) → 409, no charge, no row", async () => {
    const { user, token } = await student();
    const course = await paidCourse();
    await leftBehindLock(user.id, +60);

    const res = await payCourse(token, course.id);
    expect(res.status).toBe(409);
    expect(await json(res)).toMatchObject({ error: { code: "payment_in_progress" } });
    expect(waafi.calls).toHaveLength(0);
    expect(await prisma.payment.count({ where: { userId: user.id } })).toBe(0);
  });

  it("another user's prompt does not hold this user back", async () => {
    const first = await student();
    const second = await student();
    const course = await paidCourse();

    const { accepted, refused: other } = await overlapping(
      () => payCourse(first.token, course.id),
      () => payCourse(second.token, course.id)
    );
    expect(other.status).toBe(200);
    expect(accepted.status).toBe(200);
    expect(waafi.calls).toHaveLength(2);
  });

  it.each(["approved", "declined", "slow", "malformed"] as const)(
    "the lock is released once the outcome is known (%s): the next checkout starts right away",
    async (answer) => {
      const { token } = await student();
      const course = await paidCourse();
      const book = await paidBook();
      waafi.respond(answer);
      expect((await payCourse(token, course.id)).status).toBe(200);

      waafi.respond("approved");
      const next = await payBook(token, book.id);
      expect(next.status).toBe(200);
      expect(await json(next)).toMatchObject({ outcome: "approved" });
      expect(waafi.calls).toHaveLength(2);
    }
  );
});

describe("F2: every row keeps the reference sent to WaafiPay", () => {
  const sentReference = () => {
    expect(waafi.calls).toHaveLength(1);
    return waafi.calls[0].transactionInfo.referenceId;
  };

  it.each(["approved", "declined", "slow"] as const)("course (%s)", async (answer) => {
    const { user, token } = await student();
    const course = await paidCourse();
    waafi.respond(answer);
    await payCourse(token, course.id);

    const row = await prisma.payment.findFirstOrThrow({ where: { userId: user.id } });
    expect(row.providerReference).toBe(sentReference());
  });

  it("book", async () => {
    const { user, token } = await student();
    const book = await paidBook();
    await payBook(token, book.id);
    const row = await prisma.bookOrder.findFirstOrThrow({ where: { userId: user.id } });
    expect(row.providerReference).toBe(sentReference());
  });

  it("bundle", async () => {
    const { user, token } = await student();
    const { bundle } = await paidBundle();
    await payBundle(token, bundle.id);
    const row = await prisma.bundleOrder.findFirstOrThrow({ where: { userId: user.id } });
    expect(row.providerReference).toBe(sentReference());
  });

  it("exam prep", async () => {
    const { user, token } = await student();
    const exam = await paidExamPrep();
    await payExam(token, exam.id);
    const row = await prisma.examPrepPurchase.findFirstOrThrow({ where: { userId: user.id } });
    expect(row.providerReference).toBe(sentReference());
  });

  it("cart: every row of the cart carries the one reference sent", async () => {
    const { user, token } = await student();
    const course = await paidCourse();
    const book = await paidBook();
    await payCart(token, [
      { kind: "course", id: course.id },
      { kind: "book", id: book.id },
    ]);
    const reference = sentReference();
    const payment = await prisma.payment.findFirstOrThrow({ where: { userId: user.id } });
    const order = await prisma.bookOrder.findFirstOrThrow({ where: { userId: user.id } });
    expect(payment.providerReference).toBe(reference);
    expect(order.providerReference).toBe(reference);
  });
});
