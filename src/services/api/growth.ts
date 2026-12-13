/**
 * A25 — API calls for the dashboards + business features: wishlist, lesson comments, invoices, password,
 * Q&A management, question bank, instructor profile, training providers, affiliates, push, marketing.
 */
import apiClient from "./client";
import type { Course } from "@/types";

export type WishCourse = Course & { saved_at: string; is_enrolled: boolean };

export type LessonComment = {
  id: string;
  parent_id: string | null;
  body: string;
  author_id: string;
  author_name: string;
  author_avatar_url: string | null;
  is_instructor: boolean;
  mine: boolean;
  can_delete: boolean;
  created_at: string;
  replies?: LessonComment[];
};

export type Invoice = {
  number: string;
  kind: "course" | "book";
  id: string;
  status: string;
  status_group: string;
  issued_at: string;
  item_title: string;
  amount: number; // minor units (cents)
  currency: string;
  provider: string;
  transaction_id: string | null;
  coupon_code: string | null;
  customer: { name: string | null; email: string | null; phone: string | null };
};

export type StaffQuestion = {
  id: string;
  body: string;
  answer: string | null;
  answered_at: string | null;
  created_at: string | null;
  author_name: string;
  course: { id: string; title: string; slug: string };
  lesson: { id: string; title: string } | null;
  link: string;
};

export type BankQuestion = {
  bank_id: string;
  type: string;
  text: string;
  explanation: string | null;
  points: number;
  options: { text: string; correct: boolean }[];
  quiz_title: string;
  course_title: string;
};

export type Provider = {
  id: string;
  name: string;
  slug: string;
  logo_url: string | null;
  website: string | null;
  description: string | null;
  is_active: boolean;
  course_count?: number;
};

export type InstructorProfile = {
  id: string;
  name: string;
  avatar_url: string | null;
  cover_url: string | null;
  headline: string | null;
  bio: string | null;
  qualifications: string[];
  rating: { average: number; count: number };
  student_count: number;
  course_count: number;
  courses: Course[];
};

export type AffiliateCommission = {
  id: string;
  kind: "course" | "book";
  item: string;
  buyer?: string;
  buyer_short: string;
  amount: number;
  rate: number;
  commission: number;
  currency: string;
  status: "pending" | "approved" | "paid" | "void";
  reference: string | null;
  created_at: string;
  paid_at: string | null;
  /** A38: the withdrawal that pays this commission */
  withdrawal_id?: string | null;
  affiliate?: { id: string; code: string; name: string; email: string } | null;
};

export type MyAffiliate =
  | { joined: false; default_rate: number; days: number }
  | {
      joined: true;
      code: string;
      status: string;
      rate: number;
      days: number;
      clicks: number;
      signups: number;
      orders: number;
      sales: number;
      pending: number;
      approved: number;
      paid: number;
      conversion: number;
      commissions: { data: AffiliateCommission[]; total: number; page: number; page_size: number };
      // A38
      available: number;
      requested: number;
      min_withdrawal: number;
      approve_after_days: number;
      methods: Record<string, string>;
      payout: { method: string | null; account: string | null; account_name: string | null };
      withdrawals: AffiliateWithdrawal[];
    };

/** A38: an affiliate withdrawal (with its invoice number) */
export type AffiliateWithdrawal = {
  id: string;
  invoice_no: string;
  amount: number;
  currency: string;
  method: string;
  method_label: string;
  account: string;
  account_name: string | null;
  note: string | null;
  status: "pending" | "paid" | "rejected" | "cancelled";
  admin_note: string | null;
  reference: string | null;
  created_at: string;
  processed_at: string | null;
  affiliate_id?: string;
  person?: { name: string; email: string; phone: string | null } | null;
};

export type AffiliateInvoice = AffiliateWithdrawal & {
  affiliate: { code: string; name: string; email: string; phone: string | null };
  items: AffiliateCommission[];
};

export type AffiliateDetail = {
  id: string;
  code: string;
  status: string;
  rate: number | null;
  default_rate: number;
  clicks: number;
  joined_at: string;
  person: { name: string; email: string; phone: string | null; registered_at: string | null } | null;
  payout: { method: string | null; method_label: string | null; account: string | null; account_name: string | null };
  signups: number;
  orders: number;
  sales: number;
  pending: number;
  approved: number;
  paid: number;
  available: number;
  requested: number;
  conversion: number;
  withdrawals: AffiliateWithdrawal[];
  commissions: AffiliateCommission[];
  signups_recent: { name: string; at: string | null }[];
};

/** A38: streak badges */
export type StreakBadge = {
  id: string;
  title: string;
  days: number;
  description: string | null;
  icon: string;
  gift_type: "none" | "coupon" | "course" | "text";
  gift_percent: number | null;
  gift_course_id: string | null;
  gift_text: string | null;
  gift_label: string | null;
  is_active: boolean;
  earned?: boolean;
  earned_at?: string;
  gift_detail?: string | null;
  holders?: number;
};
export type MyBadges = {
  current_streak: number;
  longest_streak: number;
  earned_count: number;
  next: { title: string; days: number; left: number } | null;
  data: StreakBadge[];
};
export type BadgeInput = Partial<Pick<StreakBadge, "title" | "days" | "description" | "icon" | "gift_type" | "gift_percent" | "gift_course_id" | "gift_text" | "is_active">>;

export type AdminAffiliate = {
  id: string;
  code: string;
  status: string;
  rate: number | null;
  clicks: number;
  name: string;
  email: string;
  created_at: string;
  signups: number;
  orders: number;
  sales: number;
  pending: number;
  approved: number;
  paid: number;
};

export const growthApi = {
  // wishlist
  wishlist: () => apiClient.get<{ data: WishCourse[] }>("/api/v1/my/wishlist"),
  wishlistIds: () => apiClient.get<{ data: string[] }>("/api/v1/my/wishlist/ids"),
  wish: (courseId: string) => apiClient.post("/api/v1/my/wishlist", { course_id: courseId }),
  unwish: (courseId: string) => apiClient.delete(`/api/v1/my/wishlist/${courseId}`),
  // lesson comments
  comments: (lessonId: string) => apiClient.get<{ data: LessonComment[]; total: number }>(`/api/v1/lessons/${lessonId}/comments`),
  comment: (lessonId: string, body: string, parentId?: string) =>
    apiClient.post(`/api/v1/lessons/${lessonId}/comments`, { body, ...(parentId ? { parent_id: parentId } : {}) }),
  deleteComment: (id: string) => apiClient.delete(`/api/v1/lesson-comments/${id}`),
  // invoice + password
  invoice: (kind: string, id: string) => apiClient.get<Invoice>(`/api/v1/my/orders/${kind}/${id}/invoice`),
  // B2: the other sessions end; the response carries a fresh token pair for this device
  changePassword: (current_password: string, new_password: string) =>
    apiClient.post<{ ok: true; access_token: string; refresh_token: string }>("/api/v1/me/password", { current_password, new_password }),
  // Q&A management
  staffQuestions: (p: { status?: string; course?: string; q?: string; page?: number }) =>
    apiClient.get<{
      data: StaffQuestion[];
      counts: { open: number; answered: number; all: number };
      total: number;
      page: number;
      page_size: number;
      courses: { id: string; title: string }[];
    }>("/api/v1/staff/questions", { params: p }),
  openQuestions: () => apiClient.get<{ count: number }>("/api/v1/staff/questions/count"),
  answerQuestion: (id: string, answer: string) => apiClient.patch(`/api/v1/lesson-questions/${id}`, { answer }),
  // question bank
  questionBank: (p: { q?: string; type?: string; course?: string; page?: number }) =>
    apiClient.get<{ data: BankQuestion[]; total: number; page: number; page_size: number }>("/api/v1/staff/question-bank", { params: p }),
  // instructor profile
  myProfile: () => apiClient.get<{ headline: string; bio: string; qualifications: string; cover_url: string }>("/api/v1/me/profile"),
  saveProfile: (b: { headline?: string; bio?: string; qualifications?: string; cover_url?: string }) => apiClient.put("/api/v1/me/profile", b),
  instructor: (id: string) => apiClient.get<InstructorProfile>(`/api/public/instructors/${id}`),
  // training providers
  providers: () => apiClient.get<{ data: Provider[] }>("/api/public/providers"),
  provider: (slug: string) => apiClient.get<Provider & { courses: Course[] }>(`/api/public/providers/${encodeURIComponent(slug)}`),
  staffProviders: () => apiClient.get<{ data: Provider[] }>("/api/v1/staff/providers"),
  createProvider: (b: Partial<Provider>) => apiClient.post<Provider>("/api/v1/admin/providers", b),
  updateProvider: (id: string, b: Partial<Provider>) => apiClient.patch<Provider>(`/api/v1/admin/providers/${id}`, b),
  deleteProvider: (id: string) => apiClient.delete(`/api/v1/admin/providers/${id}`),
  // affiliates
  myAffiliate: (page = 1, filter: { status?: string; kind?: string; from?: string; to?: string } = {}) =>
    apiClient.get<MyAffiliate>("/api/v1/me/affiliate", { params: { page, ...filter } }),
  // A38: withdrawals, invoice, admin detail + reminders
  requestAffiliateWithdrawal: (b: { method: string; account: string; account_name?: string; note?: string }) =>
    apiClient.post<{ ok: true; id: string; amount: number }>("/api/v1/me/affiliate/withdrawals", b),
  cancelAffiliateWithdrawal: (id: string) => apiClient.delete(`/api/v1/me/affiliate/withdrawals/${id}`),
  affiliateInvoice: (id: string, admin = false) =>
    apiClient.get<AffiliateInvoice>(admin ? `/api/v1/admin/affiliate-withdrawals/${id}` : `/api/v1/me/affiliate/withdrawals/${id}`),
  adminAffiliateWithdrawals: (p: { status?: string; page?: number }) =>
    apiClient.get<{ pending: { count: number; amount: number }; data: AffiliateWithdrawal[]; total: number; page: number; page_size: number }>("/api/v1/admin/affiliate-withdrawals", { params: p }),
  processAffiliateWithdrawal: (id: string, b: { action: "pay" | "reject"; reference?: string; note?: string }) =>
    apiClient.patch(`/api/v1/admin/affiliate-withdrawals/${id}`, b),
  adminAffiliate: (id: string) => apiClient.get<AffiliateDetail>(`/api/v1/admin/affiliates/${id}`),
  remindAffiliate: (id: string | "all") => apiClient.post<{ sent: number }>(`/api/v1/admin/affiliates/${id}/remind`, {}),
  // A38: streak badges
  myBadges: () => apiClient.get<MyBadges>("/api/v1/me/badges"),
  adminBadges: () => apiClient.get<{ icons: string[]; data: StreakBadge[] }>("/api/v1/admin/badges"),
  createBadge: (b: BadgeInput) => apiClient.post<{ icons: string[]; data: StreakBadge[] }>("/api/v1/admin/badges", b),
  updateBadge: (id: string, b: BadgeInput) => apiClient.put<{ icons: string[]; data: StreakBadge[] }>(`/api/v1/admin/badges/${id}`, b),
  deleteBadge: (id: string) => apiClient.delete<{ icons: string[]; data: StreakBadge[] }>(`/api/v1/admin/badges/${id}`),
  joinAffiliate: () => apiClient.post<MyAffiliate>("/api/v1/me/affiliate", {}),
  adminAffiliates: (p: { q?: string; page?: number; status?: string }) =>
    apiClient.get<{
      data: AdminAffiliate[];
      total: number;
      page: number;
      page_size: number;
      /** A68: requests waiting for an admin */
      pending_requests: number;
      settings: { rate: number; days: number };
      totals: Record<string, { amount: number; count: number }>;
    }>("/api/v1/admin/affiliates", { params: p }),
  updateAffiliate: (id: string, b: { rate?: number | null; status?: string }) => apiClient.patch(`/api/v1/admin/affiliates/${id}`, b),
  adminCommissions: (p: { status?: string; affiliate?: string; page?: number }) =>
    apiClient.get<{ data: AffiliateCommission[]; total: number; page: number; page_size: number }>("/api/v1/admin/affiliate-commissions", { params: p }),
  commissionAction: (id: string, action: "approve" | "pay" | "void", reference?: string) =>
    apiClient.patch(`/api/v1/admin/affiliate-commissions/${id}`, { action, reference }),
  saveAffiliateSettings: (b: { rate: number; days: number }) => apiClient.put("/api/v1/admin/affiliate-settings", b),
  // push
  pushStatus: () => apiClient.get<{ configured: boolean; public_key: string | null; devices: number }>("/api/v1/me/push"),
  pushSubscribe: (sub: PushSubscriptionJSON) => apiClient.post("/api/v1/me/push", sub),
  pushUnsubscribe: (endpoint: string) => apiClient.post("/api/v1/me/push/remove", { endpoint }),
  // marketing + channels (admin)
  marketing: () => apiClient.get<{ meta_pixel_id: string; ga_measurement_id: string }>("/api/v1/admin/marketing"),
  saveMarketing: (b: { meta_pixel_id: string; ga_measurement_id: string }) => apiClient.put("/api/v1/admin/marketing", b),
  channels: () => apiClient.get<{ whatsapp: boolean; push: boolean }>("/api/v1/admin/channels"),
};
