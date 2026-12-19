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
  /** what the browser reported (shown, decides nothing) */
  watched: number;
  /** F7: share of the course's videos the server opened for the student (decides) */
  videos_opened: number;
  deadline: string | null;
};
export type WalletEntry = { id: string; amount: number; kind: "refund" | "purchase" | "adjust"; reason: string | null; course_title: string | null; created_at: string };
export type MyWallet = {
  balance: number;
  currency: string;
  rules: RefundRules;
  history: WalletEntry[];
  refundable: RefundableOrder[];
};
/** F7: within `days` of the payment, at most `maxVideosOpened` % of the videos opened; one automatic refund per `autoEveryDays` */
export type RefundRules = { days: number; maxVideosOpened: number; autoEveryDays: number };
/** F7: a refund over the automatic limit, waiting for an admin */
export type RefundRequest = { payment_id: string; user_name: string; user_email: string; course_title: string; amount: number; reason: string | null; paid_at: string | null; requested_at: string | null };
export type AdminWallet = {
  rules: RefundRules;
  total_balance: number;
  requests: RefundRequest[];
  refunds: { id: string; user_name: string; user_email: string; course_title: string; amount: number; reason: string | null; watched_percent: number | null; created_at: string }[];
  balances: { user_id: string; user_name: string; user_email: string; balance: number }[];
};

export const walletApi = {
  mine: () => apiClient.get<MyWallet>("/api/v1/me/wallet"),
  requestRefund: (payment_id: string, reason: string) =>
    apiClient.post<{ ok: true; credited: number; balance: number } | { ok: true; queued: true; status: "refund_requested"; message: string }>("/api/v1/me/refunds", {
      payment_id,
      reason,
    }),
  buyCourse: (courseId: string, coupon_code?: string) =>
    apiClient.post<{ ok: true; status: string; amount: number; balance: number; course_slug: string }>(`/api/v1/courses/${courseId}/payments/wallet`, coupon_code ? { coupon_code } : {}),
  admin: () => apiClient.get<AdminWallet>("/api/v1/admin/wallet"),
  /** F7: approve a waiting refund request (the existing admin refund: credits the balance, closes the course) */
  approveRequest: (paymentId: string) => apiClient.post(`/api/v1/payments/${paymentId}/refund`, { reason: "refund request approved" }),
  /** F7: decline it: the order is Completed (paid) again and the course stays open */
  declineRequest: (paymentId: string, note?: string) => apiClient.post(`/api/v1/admin/orders/course/${paymentId}/status`, { status: "paid", note }),
  adjust: (user_id: string, amount: number, reason: string) => apiClient.post<{ ok: true; balance: number }>("/api/v1/admin/wallet/adjust", { user_id, amount, reason }),
};

export const money = (cents: number) => `$${(cents / 100).toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
