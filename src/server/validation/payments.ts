/**
 * Request bodies of the payment routes (courses, books, bundles). Only the types are checked; prices are
 * always computed on the server, and the services validate phone numbers and coupons. Unknown fields are kept.
 */
import { z } from "zod";
import { optText } from "./fields";

/** Manual (EVC / bank) request or a free enrollment: POST courses/<id>/payments */
export const coursePaymentBody = z
  .object({ coupon_code: optText(), provider: optText(), sender_phone: optText(), reference: optText() })
  .passthrough();

/** WaafiPay USSD purchase: POST courses|books|bundles/<id>/pay…/waafi */
export const waafiPaymentBody = z.object({ phone: optText(), coupon_code: optText() }).passthrough();

/** Pay from the account balance: POST courses/<id>/payments/wallet */
export const walletPaymentBody = z.object({ coupon_code: optText() }).passthrough();

/** Manual payment request for a book or a bundle */
export const manualPaymentBody = z
  .object({ sender_phone: optText(), reference: optText(), coupon_code: optText() })
  .passthrough();

/** A39: the whole cart — items + one coupon (+ phone / sender / reference by method) */
export const cartBody = z
  .object({
    items: z.array(z.object({ kind: z.enum(["course", "book"]), id: z.string() }).passthrough(), { invalid_type_error: "must be a list" }).max(30),
    coupon_code: optText(),
    phone: optText(),
    sender_phone: optText(),
    reference: optText(),
  })
  .passthrough();

/** F5: approve an unconfirmed WaafiPay payment (WaafiPay's transaction id, optional) or mark it failed (a note). */
export const unconfirmedPaymentBody = z.object({ reference: optText(), note: optText() }).passthrough();
