import apiClient from "./client";

/** A39 — paying for the whole cart at once (courses + books, one coupon). */
export type CartItemRef = { kind: "course" | "book"; id: string };
export type CartQuoteLine = {
  kind: "course" | "book";
  id: string;
  title: string;
  slug: string;
  amount: number;
  list: number;
  currency: string;
  coupon_applied: boolean;
  skipped?: string;
};
export type CartQuote = {
  lines: CartQuoteLine[];
  total: number;
  list_total: number;
  saved: number;
  currency: string;
  mixed_currency: boolean;
  coupon: { code: string; applied: boolean; items: number } | null;
  balance: number;
  balance_can_pay: boolean;
};
export type CartWaafiResult = { outcome: "approved" | "declined" | "unknown"; total: number; reference?: string; message: string };

export const cartApi = {
  quote: (items: CartItemRef[], coupon_code?: string) => apiClient.post<CartQuote>("/api/v1/cart/quote", { items, coupon_code }),
  payWaafi: (items: CartItemRef[], phone: string, coupon_code?: string) =>
    apiClient.post<CartWaafiResult>("/api/v1/cart/pay/waafi", { items, phone, coupon_code }, { timeout: 170_000 }),
  payManual: (items: CartItemRef[], b: { sender_phone?: string; reference?: string; coupon_code?: string }) =>
    apiClient.post<{ ok: true; total: number; currency: string; reference: string; items: number }>("/api/v1/cart/pay/manual", { items, ...b }),
  payWallet: (items: CartItemRef[], coupon_code?: string) => apiClient.post<{ ok: true; total: number; balance: number }>("/api/v1/cart/pay/wallet", { items, coupon_code }),
};
