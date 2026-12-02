/** A18: commission, earnings, withdrawals, discount campaigns, notification rules, storage status. */
import apiClient from "./client";

export type Money = {
  sales: number;
  earned: number;
  platform: number;
  refunded: number;
  withdrawn: number;
  pending_withdrawal: number;
  balance: number;
  sales_count: number;
};

export type InstructorEarningsRow = Money & {
  instructor: { id: string; name: string; email: string; avatar_url: string | null; active: boolean };
  courses: number;
  rate: number;
  custom_rate: boolean;
  contract_note: string | null;
};

export type AdminEarnings = {
  default_rate: number;
  min_withdrawal: number;
  pending_withdrawals: number;
  totals: { sales: number; instructors_earned: number; platform: number; withdrawn: number; pending_withdrawal: number; balance_owed: number; refunded: number };
  page: number;
  page_size: number;
  total: number;
  data: InstructorEarningsRow[];
};

export type Withdrawal = {
  id: string;
  amount: number;
  status: string;
  method: string | null;
  account: string | null;
  account_name: string | null;
  details: string | null;
  note: string | null;
  admin_note: string | null;
  reference: string | null;
  created_at: string | null;
  processed_at: string | null;
  source: "laambad" | "old_site";
};

export type EarningLine = {
  id: string;
  date: string | null;
  item: string;
  kind: "course" | "book";
  status: string;
  sale: number;
  rate: number;
  earned: number;
  platform: number;
  source: "laambad" | "old_site";
};

export type InstructorEarnings = Money & {
  instructor: { id: string; name: string; email?: string; avatar_url: string | null };
  rate: number;
  rate_history: { rate: number; from: string; note: string | null }[];
  min_withdrawal: number;
  per_item: { title: string; kind: string; sales: number; earned: number; count: number }[];
  page: number;
  page_size: number;
  total: number;
  data: EarningLine[];
  withdrawals: Withdrawal[];
};

export type AdminWithdrawal = Withdrawal & {
  instructor: { id: string; name: string; email: string; avatar_url: string | null } | null;
  balance_after: number | null;
};
export type AdminWithdrawals = {
  counts: Record<string, { count: number; amount: number }>;
  page: number;
  page_size: number;
  total: number;
  data: AdminWithdrawal[];
};

export type Campaign = {
  id: string;
  title: string;
  percent_off: number;
  discount_type?: "percent" | "amount_off" | "fixed_price";
  discount_amount?: number | null;
  applies_to: "all" | "courses" | "books";
  course_ids: string[];
  starts_at: string;
  ends_at: string;
  is_active: boolean;
  show_slider: boolean;
  show_popup: boolean;
  headline: string | null;
  message: string | null;
  image_url: string | null;
  cta_label: string | null;
  cta_link: string | null;
  slider_style?: SliderStyle;
  popup_style?: PopupStyle;
  state: "running" | "scheduled" | "ended" | "off";
};
export type SliderStyle = "gradient" | "light" | "image" | "strip";
export type PopupStyle = "classic" | "split" | "dark" | "coupon";
export type PublicCampaign = {
  id: string;
  title: string;
  percent_off: number;
  discount_type?: "percent" | "amount_off" | "fixed_price";
  discount_amount?: number | null;
  applies_to: string;
  ends_at: string;
  show_slider: boolean;
  show_popup: boolean;
  headline: string;
  message: string | null;
  image_url: string | null;
  cta_label: string;
  cta_link: string;
  slider_style?: SliderStyle;
  popup_style?: PopupStyle;
};

export type NotificationRule = {
  kind: string;
  label: string;
  audience: "students" | "instructors" | "admins" | "new_users";
  email: boolean;
  in_app: boolean;
  email_on: boolean;
  /** A25 */
  whatsapp?: boolean;
  whatsapp_on?: boolean;
  push_on?: boolean;
};

export type StorageStatus = {
  video_security?: { otp_watermark: number; from_video_id: number; from_embed: number; not_secured: number; not_secured_lessons: { id: string; title: string; course: string }[] };
  s3: { configured: boolean; region: string; bucket: string; files: number; link_seconds: number; access: string };
  vdocipher: { configured: boolean };
  videos: { provider: string; n: number }[];
  builder_files: Record<string, number>;
  notes: string[];
};

const clean = (o: Record<string, unknown>) =>
  Object.fromEntries(Object.entries(o).filter(([, v]) => v !== undefined && v !== null && v !== "" && v !== "all"));

export const financeApi = {
  adminEarnings: (q: { q?: string; page?: number }) => apiClient.get<AdminEarnings>("/api/v1/admin/earnings", { params: clean(q) }),
  adminInstructor: (id: string, page = 1) => apiClient.get<InstructorEarnings>(`/api/v1/admin/earnings/instructors/${id}`, { params: { page } }),
  setRate: (data: { user_id: string | null; rate: number; note?: string }) => apiClient.put("/api/v1/admin/earnings/rates", data),
  useDefaultRate: (userId: string) => apiClient.delete(`/api/v1/admin/earnings/rates/${userId}`),
  saveSettings: (data: { min_withdrawal: number }) => apiClient.put("/api/v1/admin/earnings/settings", data),
  adminWithdrawals: (q: { status?: string; q?: string; page?: number }) =>
    apiClient.get<AdminWithdrawals>("/api/v1/admin/withdrawals", { params: clean(q) }),
  processWithdrawal: (id: string, data: { action: "approve" | "reject"; reference?: string; note?: string }) =>
    apiClient.post<Withdrawal>(`/api/v1/admin/withdrawals/${id}`, data),
  myEarnings: (page = 1) => apiClient.get<InstructorEarnings>("/api/v1/my/earnings", { params: { page } }),
  requestWithdrawal: (data: { amount: number; method: string; account: string; account_name: string; note?: string }) =>
    apiClient.post<Withdrawal>("/api/v1/my/withdrawals", data),
  cancelWithdrawal: (id: string) => apiClient.delete(`/api/v1/my/withdrawals/${id}`),

  campaigns: () => apiClient.get<{ data: Campaign[] }>("/api/v1/admin/campaigns"),
  createCampaign: (data: Partial<Campaign>) => apiClient.post<Campaign>("/api/v1/admin/campaigns", data),
  updateCampaign: (id: string, data: Partial<Campaign>) => apiClient.put<Campaign>(`/api/v1/admin/campaigns/${id}`, data),
  deleteCampaign: (id: string) => apiClient.delete(`/api/v1/admin/campaigns/${id}`),
  activeCampaigns: () => apiClient.get<{ data: PublicCampaign[] }>("/api/campaigns/active"),

  notificationRules: () => apiClient.get<{ data: NotificationRule[] }>("/api/v1/admin/notification-rules"),
  saveNotificationRule: (kind: string, data: { in_app?: boolean; email?: boolean; whatsapp?: boolean; push?: boolean }) => apiClient.put<NotificationRule>(`/api/v1/admin/notification-rules/${kind}`, data),
  broadcast: (data: { audience: string; course_id?: string; title: string; body: string; link?: string; email?: boolean }) =>
    apiClient.post<{ sent: number }>("/api/v1/admin/notifications/broadcast", data),

  storage: () => apiClient.get<StorageStatus>("/api/v1/admin/storage"),
};

export const usd = (n: number) => `$${n.toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
