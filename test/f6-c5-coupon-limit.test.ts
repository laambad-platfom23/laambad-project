/**
 * F6 + C5 — a coupon's usage limit holds under parallel checkouts, a use is reserved while an order is
 * pending (Decision 10: 15 minutes), a settle over a full limit still settles and is logged, and the coupon
 * preview (course, book, and a cart quote with a code) is throttled (20 an hour per user, one count) with one
 * message for unknown, expired, not-yet-started and full coupons.
 * The gateway is the local stand-in (test/harness/waafipay-stub.ts).
 */
import { describe, expect, it } from "vitest";
import { prisma } from "@/lib/db";
import { api, json } from "./harness/api";
import { adminToken, coupon, couponUses, hasPaidEnrollment, paidBook, paidCourse, payBook, payCart, payCourse, student } from "./harness/shop";
import { installWaafiPayStub } from "./harness/waafipay-stub";

const waafi = installWaafiPayStub();

const CANNOT = "this coupon cannot be used";
const MINUTE = 60_000;

/** A coupon with `left` uses left out of `limit`. */
async function limitedCoupon(limit: number, left = limit) {
  const c = await coupon(50);
  return prisma.coupon.update({ where: { id: c.id }, data: { usageLimit: BigInt(limit), usageCount: BigInt(limit - left) } });
}

/** A pending course order that carries the coupon, created `ageMin` minutes ago. */
async function pendingOrder(couponCode: string, ageMin: number, status = "pending") {
  const s = await student();
  const course = await paidCourse();
  waafi.respond("slow");
  const res = await payCourse(s.token, course.id, { coupon_code: couponCode });
  expect(res.status).toBe(200);
  const id = String((await json(res)).id);
  await prisma.payment.update({ where: { id }, data: { status, createdAt: new Date(Date.now() - ageMin * MINUTE) } });
  return { id, user: s.user, course };
}

const errorMessage = async (res: Response) => (await json<{ error: { message: string } }>(res)).error.message;

describe("F6: the coupon limit holds under parallel checkouts", () => {
  it("1 use left and 5 parallel checkouts → one goes through, four are refused", async () => {
    const c = await limitedCoupon(1);
    const course = await paidCourse();
    const buyers = await Promise.all([1, 2, 3, 4, 5].map(() => student()));
    waafi.respond("slow"); // every PIN prompt stays open: the orders stay pending

    const results = await Promise.all(buyers.map((b) => payCourse(b.token, course.id, { coupon_code: c.code })));

    expect(results.map((r) => r.status).sort()).toEqual([200, 400, 400, 400, 400]);
    for (const r of results.filter((x) => x.status === 400)) expect(await errorMessage(r)).toBe(`coupon: ${CANNOT}`);
    expect(waafi.calls).toHaveLength(1);
    expect(await prisma.payment.count({ where: { couponId: c.id } })).toBe(1);
  });

  it("books: the same race → one order, four refused", async () => {
    const c = await limitedCoupon(1);
    const book = await paidBook();
    const buyers = await Promise.all([1, 2, 3, 4, 5].map(() => student()));
    waafi.respond("slow");

    const results = await Promise.all(buyers.map((b) => payBook(b.token, book.id, { coupon_code: c.code })));

    expect(results.map((r) => r.status).sort()).toEqual([200, 400, 400, 400, 400]);
    expect(await prisma.bookOrder.count({ where: { couponId: c.id } })).toBe(1);
  });

  it("a 100% coupon (free orders, settled at once): 5 parallel checkouts → one enrolment, four refused", async () => {
    const c = await prisma.coupon.update({ where: { id: (await limitedCoupon(1)).id }, data: { discountPercent: 100 } });
    const course = await paidCourse();
    const buyers = await Promise.all([1, 2, 3, 4, 5].map(() => student()));

    const results = await Promise.all(buyers.map((b) => payCourse(b.token, course.id, { coupon_code: c.code })));

    expect(results.map((r) => r.status).sort()).toEqual([200, 400, 400, 400, 400]);
    expect(waafi.calls).toHaveLength(0);
    expect(await couponUses(c.id)).toBe(1);
  });

  it("a cart that would use the coupon twice with 1 use left → refused, nothing charged", async () => {
    const c = await limitedCoupon(1);
    const { token } = await student();
    const [a, b] = [await paidCourse(), await paidCourse()];

    const res = await payCart(token, [{ kind: "course", id: a.id }, { kind: "course", id: b.id }], { coupon_code: c.code });

    expect(res.status).toBe(400);
    expect(await errorMessage(res)).toBe(`coupon: ${CANNOT}`);
    expect(waafi.calls).toHaveLength(0);
    expect(await prisma.payment.count({ where: { couponId: c.id } })).toBe(0);
  });

  it("a pending order younger than 15 minutes holds the last use", async () => {
    const c = await limitedCoupon(1);
    await pendingOrder(c.code, 14);
    const s = await student();

    const res = await payCourse(s.token, (await paidCourse()).id, { coupon_code: c.code });
    expect(res.status).toBe(400);
    expect(await errorMessage(res)).toBe(`coupon: ${CANNOT}`);
  });

  it.each([
    ["older than 15 minutes", 16, "pending"],
    ["failed", 1, "failed"],
  ])("a pending order %s frees its use", async (_what, ageMin, status) => {
    const c = await limitedCoupon(1);
    await pendingOrder(c.code, ageMin, status);
    const s = await student();
    const course = await paidCourse();
    waafi.respond("approved");

    const res = await payCourse(s.token, course.id, { coupon_code: c.code });
    expect(res.status).toBe(200);
    expect(await json(res)).toMatchObject({ outcome: "approved" });
    expect(await couponUses(c.id)).toBe(1);
  });
});

describe("F6: settlement over a full limit", () => {
  it("an old pending order approved after the limit filled still settles; the count goes over by one and the event is logged", async () => {
    const c = await limitedCoupon(1);
    const late = await pendingOrder(c.code, 20); // its reservation ran out …
    const s = await student();
    waafi.respond("approved");
    expect((await payCourse(s.token, (await paidCourse()).id, { coupon_code: c.code })).status).toBe(200); // … and the last use went
    expect(await couponUses(c.id)).toBe(1);

    const res = await api("POST", `v1/payments/${late.id}/complete`, { token: await adminToken(), body: { reference: "EVC-1" } });

    expect(res.status).toBe(200);
    expect(await prisma.payment.findUniqueOrThrow({ where: { id: late.id } })).toMatchObject({ status: "paid" });
    expect(await hasPaidEnrollment(late.user, late.course.id)).toBe(true);
    expect(await couponUses(c.id)).toBe(2);
    const logged = await prisma.auditLog.findMany({ where: { path: `coupons/${c.id}/over-limit` } });
    expect(logged).toHaveLength(1);
    expect(logged[0].metadata).toMatchObject({
      action: "coupon_over_limit",
      coupon_id: c.id,
      code: c.code,
      usage_limit: 1,
      usage_count: 2,
      order: { kind: "course", id: late.id },
    });
  });

  it("a settle under the limit logs nothing", async () => {
    const c = await limitedCoupon(2);
    const s = await student();
    waafi.respond("approved");
    expect((await payCourse(s.token, (await paidCourse()).id, { coupon_code: c.code })).status).toBe(200);
    expect(await couponUses(c.id)).toBe(1);
    expect(await prisma.auditLog.count({ where: { path: `coupons/${c.id}/over-limit` } })).toBe(0);
  });
});

describe("C5: coupon preview", () => {
  const previewCourse = (token: string, courseId: string, code: string) => api("POST", `v1/courses/${courseId}/coupon-preview`, { token, body: { code } });
  const previewBook = (token: string, bookId: string, code: string) => api("POST", `v1/books/${bookId}/coupon-preview`, { token, body: { code } });

  it("unknown, expired, not-yet-started and full coupons get the same message", async () => {
    const { token } = await student();
    const course = await paidCourse();
    const expired = await coupon(50);
    await prisma.coupon.update({ where: { id: expired.id }, data: { expiresAt: new Date(Date.now() - 60 * MINUTE) } });
    const later = await coupon(50);
    await prisma.coupon.update({ where: { id: later.id }, data: { startsAt: new Date(Date.now() + 24 * 60 * MINUTE) } });
    const full = await limitedCoupon(3, 0);
    const reserved = await limitedCoupon(1);
    await pendingOrder(reserved.code, 1);

    const answers = [];
    for (const code of ["NO-SUCH-CODE", expired.code, later.code, full.code, reserved.code]) {
      const res = await previewCourse(token, course.id, code);
      expect(res.status).toBe(200);
      answers.push(await json(res));
    }
    for (const a of answers) {
      expect(a).toEqual({ valid: false, currency: "USD", amount_minor: 1000, original_amount_minor: 1000, saved_minor: 0, message: CANNOT });
    }
  });

  it("the 21st preview in an hour → 429 (courses and books share the count)", async () => {
    const { token } = await student();
    const course = await paidCourse();
    const book = await paidBook();
    for (let i = 0; i < 20; i++) {
      const res = i % 2 ? await previewBook(token, book.id, `TRY-${i}`) : await previewCourse(token, course.id, `TRY-${i}`);
      expect(res.status).toBe(200);
    }
    expect((await previewCourse(token, course.id, "TRY-21")).status).toBe(429);
    expect((await previewBook(token, book.id, "TRY-22")).status).toBe(429);

    // another user has their own count
    expect((await previewCourse((await student()).token, course.id, "TRY-1")).status).toBe(200);
  });

  it("a cart quote with a code shares the preview count; a quote without a code is not counted", async () => {
    const { token } = await student();
    const course = await paidCourse();
    const items = [{ kind: "course", id: course.id }];
    const quote = (code?: string) => api("POST", "v1/cart/quote", { token, body: { items, coupon_code: code } });

    for (let i = 0; i < 10; i++) expect((await previewCourse(token, course.id, `TRY-${i}`)).status).toBe(200);
    for (let i = 10; i < 20; i++) expect((await quote(`TRY-${i}`)).status).toBe(200);
    for (let i = 0; i < 25; i++) expect((await quote()).status).toBe(200);

    expect((await quote("TRY-21")).status).toBe(429);
    expect((await previewCourse(token, course.id, "TRY-22")).status).toBe(429);
    expect((await quote()).status).toBe(200);
  });

  it("paying a cart with a code is not a preview: it is not refused by the preview count", async () => {
    const { token } = await student();
    const course = await paidCourse();
    const c = await coupon(50);
    for (let i = 0; i < 20; i++) expect((await previewCourse(token, course.id, `TRY-${i}`)).status).toBe(200);
    waafi.respond("approved");

    const res = await payCart(token, [{ kind: "course", id: course.id }], { coupon_code: c.code });
    expect(res.status).toBe(200);
    expect(await json(res)).toMatchObject({ outcome: "approved" });
  });
});
