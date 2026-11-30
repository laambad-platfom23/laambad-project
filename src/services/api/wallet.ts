import apiClient from "@/services/api/client";

/** A20: account balance (refund credits, purchases with balance) */
export type RefundableOrder = {
  payment_id: string;
  course_id: string;
  course_title: string;
  course_slug: string | null;
  amount: number;
  paid_at: string | null;
  eligible: boolean;
  reasons: string[];
  watched: number;
  deadline: string | null;
};
export type WalletEntry = { id: string; amount: number; kind: "refund" | "purchase" | "adjust"; reason: string | null; course_title: string | null; created_at: string };
export type MyWallet = {
  balance: number;
  currency: string;
  rules: { days: number; maxWatched: number };
  history: WalletEntry[];
  refundable: RefundableOrder[];
};
export type AdminWallet = {
  rules: { days: number; maxWatched: number };
  total_balance: number;
  refunds: { id: string; user_name: string; user_email: string; course_title: string; amount: number; reason: string | null; watched_percent: number | null; created_at: string }[];
  balances: { user_id: string; user_name: string; user_email: string; balance: number }[];
};

export const walletApi = {
  mine: () => apiClient.get<MyWallet>("/api/v1/me/wallet"),
  requestRefund: (payment_id: string, reason: string) =>
    apiClient.post<{ ok: true; credited: number; balance: number }>("/api/v1/me/refunds", { payment_id, reason }),
  buyCourse: (courseId: string, coupon_code?: string) =>
    apiClient.post<{ ok: true; status: string; amount: number; balance: number; course_slug: string }>(`/api/v1/courses/${courseId}/payments/wallet`, coupon_code ? { coupon_code } : {}),
  admin: () => apiClient.get<AdminWallet>("/api/v1/admin/wallet"),
  adjust: (user_id: string, amount: number, reason: string) => apiClient.post<{ ok: true; balance: number }>("/api/v1/admin/wallet/adjust", { user_id, amount, reason }),
};

export const money = (cents: number) => `$${(cents / 100).toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
