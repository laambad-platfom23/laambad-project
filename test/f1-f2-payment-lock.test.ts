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
 * Starts `second` while `first`'s prompt is still waiting for the PIN (held at the gateway), then lets
 * the PIN come in. Returns both answers.
 */
async function overlapping(first: () => Promise<Response>, second: () => Promise<Response>) {
  const held = waafi.hold();
  const a = first();
  await held.arrived;
  const b = await second();
  held.release();
  return { first: await a, second: b };
}

/** A payment_locks row as a checkout killed mid-prompt leaves it, expiring `inSeconds` from now. */
async function leftBehindLock(userId: string, inSeconds: number) {
  const t = Date.now();
  await prisma.paymentLock.create({
    data: { userId, reference: "killed-checkout", startedAt: new Date(t - 180_000), expiresAt: new Date(t + inSeconds * 1000) },
  });
}

/** Moves the user's lock past its expiry, as if the three minutes had gone by. */
async function expireLock(userId: string) {
  await prisma.paymentLock.update({ where: { userId }, data: { expiresAt: new Date(Date.now() - 1000) } });
}

/** Runs `fn` while the database refuses every new `payments` row (this worktree's own test database). */
async function refusePaymentRows(fn: () => Promise<void>) {
  await prisma.$executeRawUnsafe(`
    CREATE FUNCTION f1_test_refuse_row() RETURNS trigger LANGUAGE plpgsql AS $$
    BEGIN RAISE EXCEPTION 'database went away'; END $$`);
  await prisma.$executeRawUnsafe(`CREATE TRIGGER f1_test_refuse_payment BEFORE INSERT ON payments FOR EACH ROW EXECUTE FUNCTION f1_test_refuse_row()`);
  try {
    await fn();
  } finally {
    await prisma.$executeRawUnsafe(`DROP TRIGGER f1_test_refuse_payment ON payments`);
    await prisma.$executeRawUnsafe(`DROP FUNCTION f1_test_refuse_row()`);
  }
}

describe("F1: one WaafiPay prompt per user at a time", () => {
  it("a second checkout of the same course while the first waits for the PIN → 409 payment_in_progress, one charge", async () => {
    const { token } = await student();
    const course = await paidCourse();

    const { first, second } = await overlapping(
      () => payCourse(token, course.id),
      () => payCourse(token, course.id)
    );
    expect(second.status).toBe(409);
    expect(await json(second)).toMatchObject({ error: { code: "payment_in_progress" } });
    expect(first.status).toBe(200);
    expect(await json(first)).toMatchObject({ outcome: "approved" });
    expect(waafi.calls).toHaveLength(1);
  });

  it("a checkout of another product (a book) while a course prompt waits → 409, one charge", async () => {
    const { token } = await student();
    const course = await paidCourse();
    const book = await paidBook();

    const { first, second } = await overlapping(
      () => payCourse(token, course.id),
      () => payBook(token, book.id)
    );
    expect(second.status).toBe(409);
    expect(await json(second)).toMatchObject({ error: { code: "payment_in_progress" } });
    expect(first.status).toBe(200);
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
    const one = await student();
    const other = await student();
    const course = await paidCourse();

    const { first, second } = await overlapping(
      () => payCourse(one.token, course.id),
      () => payCourse(other.token, course.id)
    );
    expect(second.status).toBe(200);
    expect(first.status).toBe(200);
    expect(waafi.calls).toHaveLength(2);
  });

  it.each(["approved", "declined"] as const)("the lock is released once the outcome is known (%s): the next checkout starts right away", async (answer) => {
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
  });

  it.each(["slow", "malformed"] as const)(
    "an unclear answer (%s) keeps the lock (the PIN prompt may still be open) until it expires",
    async (answer) => {
      const { user, token } = await student();
      const course = await paidCourse();
      const book = await paidBook();
      waafi.respond(answer);
      expect(await json(await payCourse(token, course.id))).toMatchObject({ outcome: "unknown" });

      waafi.respond("approved");
      const meanwhile = await payBook(token, book.id);
      expect(meanwhile.status).toBe(409);
      expect(await json(meanwhile)).toMatchObject({ error: { code: "payment_in_progress" } });
      expect(waafi.calls).toHaveLength(1);

      await expireLock(user.id);
      const later = await payBook(token, book.id);
      expect(later.status).toBe(200);
      expect(await json(later)).toMatchObject({ outcome: "approved" });
      expect(waafi.calls).toHaveLength(2);
    }
  );

  it("a checkout that breaks before WaafiPay answers releases the lock", async () => {
    const { token } = await student();
    const course = await paidCourse();
    const book = await paidBook();
    await refusePaymentRows(async () => {
      expect((await payCourse(token, course.id)).status).toBe(500);
    });
    expect(waafi.calls).toHaveLength(0);

    const next = await payBook(token, book.id);
    expect(next.status).toBe(200);
    expect(await json(next)).toMatchObject({ outcome: "approved" });
  });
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
