/**
 * F4 — an APPROVED answer from WaafiPay is accepted only when it is about the charge we sent: its reference
 * must be ours, and its amount (when WaafiPay returns one) the amount we charged. Anything else is treated
 * as unknown: the row stays pending for an admin, nothing opens.
 * The gateway is the local stand-in (test/harness/waafipay-stub.ts).
 */
import { describe, expect, it } from "vitest";
import { prisma } from "@/lib/db";
import { json } from "./harness/api";
import { coupon, couponUses, hasPaidEnrollment, paidCourse, payCart, payCourse, paidBook, student } from "./harness/shop";
import { installWaafiPayStub } from "./harness/waafipay-stub";

const waafi = installWaafiPayStub();

async function courseCheckout(code?: string) {
  const s = await student();
  const course = await paidCourse(10);
  const res = await payCourse(s.token, course.id, code ? { coupon_code: code } : {});
  const row = await prisma.payment.findFirstOrThrow({ where: { userId: s.user.id } });
  return { ...s, course, res, body: await json(res), row };
}

describe("F4: WaafiPay's approved answer must match what was sent", () => {
  it("an approval with another reference → unknown, the payment stays pending, nothing opens, no coupon use", async () => {
    const c = await coupon(50);
    waafi.approve({ referenceId: "someone-elses-payment" });

    const { user, course, res, body, row } = await courseCheckout(c.code);
    expect(res.status).toBe(200);
    expect(body).toMatchObject({ status: "pending", outcome: "unknown" });
    expect(row).toMatchObject({ status: "pending", paidAt: null, transactionId: null });
    expect(await hasPaidEnrollment(user, course.id)).toBe(false);
    expect(await couponUses(c.id)).toBe(0);
  });

  it("an approval that carries no reference → unknown", async () => {
    waafi.approve({ referenceId: null });
    const { user, course, body, row } = await courseCheckout();
    expect(body).toMatchObject({ outcome: "unknown" });
    expect(row.status).toBe("pending");
    expect(await hasPaidEnrollment(user, course.id)).toBe(false);
  });

  it.each(["9.99", "10.01", "1000", "", "ten"])("an approval for another amount (%j, 10.00 charged) → unknown", async (txAmount) => {
    waafi.approve({ txAmount });
    const { user, course, body, row } = await courseCheckout();
    expect(body).toMatchObject({ outcome: "unknown" });
    expect(row.status).toBe("pending");
    expect(await hasPaidEnrollment(user, course.id)).toBe(false);
  });

  it.each([9.99, 100])("an approval whose amount is a number (%j, 10.00 charged) → unknown", async (txAmount) => {
    waafi.approve({ txAmount });
    const { body } = await courseCheckout();
    expect(body).toMatchObject({ outcome: "unknown" });
  });

  it.each(["10.00", "10", "10.0", 10])("an approval for the amount charged (%j) settles as before", async (txAmount) => {
    waafi.approve({ txAmount });
    const { user, course, body, row } = await courseCheckout();
    expect(body).toMatchObject({ status: "paid", outcome: "approved" });
    expect(row.status).toBe("paid");
    expect(await hasPaidEnrollment(user, course.id)).toBe(true);
  });

  it("cart: an approval for the cart's total and reference settles every row", async () => {
    const { user, token } = await student();
    const course = await paidCourse(10);
    const book = await paidBook(6);
    waafi.approve({ txAmount: "16.00" });

    const body = await json(
      await payCart(token, [
        { kind: "course", id: course.id },
        { kind: "book", id: book.id },
      ])
    );
    expect(body).toMatchObject({ outcome: "approved" });
    expect(await prisma.bookOrder.findFirstOrThrow({ where: { userId: user.id } })).toMatchObject({ status: "paid" });
    expect(await hasPaidEnrollment(user, course.id)).toBe(true);
  });

  it("cart: an approval for another total → unknown, every row stays pending", async () => {
    const { user, token } = await student();
    const course = await paidCourse(10);
    const book = await paidBook(6);
    waafi.approve({ txAmount: "10.00" });

    const body = await json(
      await payCart(token, [
        { kind: "course", id: course.id },
        { kind: "book", id: book.id },
      ])
    );
    expect(body).toMatchObject({ outcome: "unknown" });
    expect(await prisma.bookOrder.findFirstOrThrow({ where: { userId: user.id } })).toMatchObject({ status: "pending" });
    expect(await prisma.payment.findFirstOrThrow({ where: { userId: user.id } })).toMatchObject({ status: "pending" });
    expect(await hasPaidEnrollment(user, course.id)).toBe(false);
  });
});
