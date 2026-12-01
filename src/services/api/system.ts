import apiClient from "@/services/api/client";

/** A21: reports + system management (admin) */
export type ReportName = "sales" | "courses" | "learning" | "users" | "traffic" | "sessions" | "instructors";
export type ReportColumn = { key: string; label: string };
export type Report = {
  name: ReportName;
  title: string;
  filters: { from: string; to: string; course_id: string | null; instructor_id: string | null; category_id: string | null };
  note?: string;
  summary: { label: string; value: number; format?: "money" | "percent" | "number" | "duration"; hint?: string }[];
  series?: { title: string; keys: { key: string; label: string; format?: "money" | "number" }[]; data: Record<string, number | string>[] };
  breakdowns?: { title: string; columns: ReportColumn[]; rows: Record<string, unknown>[] }[];
  pies?: { title: string; format?: "money" | "number"; data: { name: string; value: number }[] }[];
  table: { title: string; columns: ReportColumn[]; rows: Record<string, unknown>[]; total: number };
};
export type ReportFilters = { from?: string; to?: string; course_id?: string; instructor_id?: string; category_id?: string };
type Opt = { id: string; name: string };

export type Paged<T> = { total: number; page: number; page_size: number; data: T[] };
export type AuditRow = { id: string; created_at: string | null; user_name: string; user_email: string; role: string | null; action: string; method: string; path: string; status: number; ip: string | null; device: string | null };
export type LoginRow = { id: string; created_at: string; user_name: string; email: string; method: string; success: boolean; ip: string | null; device: string | null };
export type SessionRow = { id: string; user_name: string; email: string; ip: string | null; device: string | null; last_active_at: string | null; expires_at: string };
export type NotificationCenter = {
  summary: { emails_30d: number; emails_failed_30d: number; in_app_30d: number; in_app_unread_30d: number; whatsapp_contacts: number; whatsapp_sending: boolean };
  in_app_by_type: { type: string; count: number }[];
  emails: Paged<{ id: string; to: string; subject: string; ok: boolean; created_at: string }>;
};
export type BackupRun = {
  id: string;
  started_at: string;
  finished_at: string | null;
  status: string;
  size_bytes: number | null;
  tables: number | null;
  restore_ok: boolean | null;
  restore_note: string | null;
  artifact: string | null;
  run_url: string | null;
  trigger?: string;
  note?: string | null;
  requested_by?: string | null;
};
export type Faq = { id: string; question: string; answer: string; category: string; sort_order: number; is_published: boolean; updated_at: string };

const clean = (o: Record<string, unknown>) => Object.fromEntries(Object.entries(o).filter(([, v]) => v !== undefined && v !== "" && v !== null));

export const systemApi = {
  report: (name: ReportName, f: ReportFilters) => apiClient.get<Report>(`/api/v1/admin/reports/${name}`, { params: clean(f) }),
  reportCsv: (name: ReportName, f: ReportFilters) =>
    apiClient.get<Blob>(`/api/v1/admin/reports/${name}`, { params: { ...clean(f), format: "csv" }, responseType: "blob" }),
  reportOptions: () => apiClient.get<{ courses: Opt[]; instructors: Opt[]; categories: Opt[] }>("/api/v1/admin/reports-options"),

  audit: (p: Record<string, unknown>) => apiClient.get<Paged<AuditRow>>("/api/v1/admin/audit", { params: clean(p) }),
  logins: (p: Record<string, unknown>) => apiClient.get<Paged<LoginRow> & { failed_last_24h: number }>("/api/v1/admin/logins", { params: clean(p) }),
  sessions: (p: Record<string, unknown>) => apiClient.get<Paged<SessionRow> & { users_signed_in: number; online_now: number }>("/api/v1/admin/sessions", { params: clean(p) }),
  endSession: (id: string) => apiClient.delete(`/api/v1/admin/sessions/${id}`),
  notificationCenter: (p: Record<string, unknown>) => apiClient.get<NotificationCenter>("/api/v1/admin/notification-center", { params: clean(p) }),
  backups: () =>
    apiClient.get<{ manual_available: boolean; configured: boolean; last_ok_at: string | null; hours_since_last_ok: number | null; data: BackupRun[] }>("/api/v1/admin/backups"),
  runBackup: (reason: string) => apiClient.post<{ ok: true; message: string }>("/api/v1/admin/backups/run", { reason }),

  faqs: () => apiClient.get<{ data: Faq[] }>("/api/v1/admin/faqs"),
  publicFaqs: () => apiClient.get<{ data: Faq[] }>("/api/faqs"),
  createFaq: (b: Partial<Faq>) => apiClient.post<Faq>("/api/v1/admin/faqs", b),
  updateFaq: (id: string, b: Partial<Faq>) => apiClient.put<Faq>(`/api/v1/admin/faqs/${id}`, b),
  deleteFaq: (id: string) => apiClient.delete(`/api/v1/admin/faqs/${id}`),
};

export const fmtWhen = (iso: string | null | undefined) =>
  iso ? new Date(iso).toLocaleString("en-GB", { day: "numeric", month: "short", year: "numeric", hour: "2-digit", minute: "2-digit" }) : "—";
