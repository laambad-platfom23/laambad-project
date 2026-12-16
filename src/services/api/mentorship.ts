/** A80 — Mentorship classes: the program page (link only), registration, and the admin pages. */
import apiClient from "./client";

export type MentorshipApproval = "review" | "auto";
export type RegistrationStatus = "pending" | "accepted" | "declined";

export type MentorshipPublic = {
  slug: string;
  title: string;
  tagline: string | null;
  description: string | null;
  covers: string[];
  duration: string | null;
  delivery: string | null;
  schedule: string | null;
  starts_on: string | null;
  seats: number | null;
  seats_left: number | null;
  cover_url: string | null;
  approval: MentorshipApproval;
  is_open: boolean;
  mentor: { id: string; name: string; avatar_url: string | null };
  lessons: number;
  learners: number;
  next_live: { starts_at: string; title: string } | null;
  course_slug: string;
  mine: { status: RegistrationStatus; can_open: boolean } | null;
  /** A83 */
  path: { title: string; slug: string; cover_url: string | null; month: number | null; week: number | null; unlock_on: string | null; is_paid: boolean }[];
  paid_monthly: boolean;
  first_payment: { slug: string; title: string; price: number } | null;
  ends_on: string | null;
  months: number | null;
  weeks: number | null;
};

export type MentorshipProgram = {
  id: string;
  slug: string;
  title: string;
  tagline: string | null;
  description: string | null;
  covers: string | null;
  duration: string | null;
  delivery: string | null;
  schedule: string | null;
  starts_on: string | null;
  seats: number | null;
  cover_url: string | null;
  approval: MentorshipApproval;
  is_open: boolean;
  months: number | null;
  weeks: number | null;
  ends_on: string | null;
  created_at: string | null;
  course: { id: string; slug: string; title: string; status: string };
  mentor: { id: string; name: string; avatar_url: string | null };
  registrations: { pending: number; accepted: number; declined: number };
  seats_left: number | null;
};

export type MentorshipInput = {
  title: string;
  slug?: string;
  tagline?: string;
  description?: string;
  covers?: string;
  duration?: string;
  delivery?: string;
  schedule?: string;
  starts_on?: string;
  seats?: number | string | null;
  cover_url?: string;
  approval: MentorshipApproval;
  is_open: boolean;
  mentor_id?: string;
  months?: number | string | null;
  weeks?: number | string | null;
  ends_on?: string;
};

export type MentorshipRegistration = {
  id: string;
  status: RegistrationStatus;
  phone: string | null;
  phone_verified?: boolean;
  source?: "page" | "staff";
  access_until?: string | null;
  motivation: string | null;
  created_at: string | null;
  reviewed_at: string | null;
  user: { id: string; name: string; email: string; avatar_url: string | null };
};

export const mentorshipApi = {
  get: (slug: string) => apiClient.get<{ data: MentorshipPublic }>(`/api/v1/mentorship/${encodeURIComponent(slug)}`).then((r) => r.data.data),
  register: (slug: string, body: { phone?: string; motivation?: string }) =>
    apiClient
      .post<{ status: RegistrationStatus; course_slug: string }>(`/api/v1/mentorship/${encodeURIComponent(slug)}/register`, body)
      .then((r) => r.data),

  list: () => apiClient.get<{ data: MentorshipProgram[] }>("/api/v1/admin/mentorship").then((r) => r.data.data),
  create: (body: MentorshipInput) => apiClient.post<MentorshipProgram>("/api/v1/admin/mentorship", body).then((r) => r.data),
  update: (id: string, body: Partial<MentorshipInput>) => apiClient.put<MentorshipProgram>(`/api/v1/admin/mentorship/${id}`, body).then((r) => r.data),
  remove: (id: string) => apiClient.delete(`/api/v1/admin/mentorship/${id}`),
  registrations: (id: string) =>
    apiClient.get<{ data: MentorshipRegistration[] }>(`/api/v1/admin/mentorship/${id}/registrations`).then((r) => r.data.data),
  decide: (registrationId: string, action: "accept" | "decline") =>
    apiClient.post<{ ok: boolean; status: RegistrationStatus }>(`/api/v1/admin/mentorship/registrations/${registrationId}`, { action }).then((r) => r.data),
};

/** the full address of a program page (to copy and send) */
export function mentorshipLink(slug: string) {
  const base = typeof window !== "undefined" ? window.location.origin : "https://laambad.online";
  return `${base}/mentorship/${encodeURIComponent(slug)}`;
}

// ───────────────────────── A83: class workspaces ─────────────────────────

/** waiting: the course's date came, but the course before it is not finished yet */
export type StageStatus = "completed" | "in_progress" | "available" | "payment_required" | "waiting" | "upcoming" | "locked";

export type ClassProgress = {
  completion_percent: number;
  completed_courses: number;
  total_courses: number;
  /** weeks; months only for a class set up before weeks existed */
  duration_unit: "weeks" | "months";
  duration_elapsed: number;
  duration_total: number | null;
  duration_percent: number;
};

export type ClassStage = {
  course_id: string;
  slug: string;
  title: string;
  cover_url: string | null;
  position: number;
  month: number | null;
  week: number | null;
  unlock_on: string | null;
  /** the last day of the course's scheduled time (the day before the next course opens, or the class end) */
  closes_on: string | null;
  /** where today falls in that time */
  period: "past" | "current" | "future" | null;
  days_left: number | null;
  period_percent: number;
  included: boolean;
  is_paid: boolean;
  price?: number;
  list_price?: number;
  status: StageStatus;
  percent: number;
  done_lessons: number;
  total_lessons: number;
  unlocked: boolean;
  paid: boolean;
};

export type MyClassSummary = {
  slug: string;
  title: string;
  cover_url: string | null;
  mentor_name: string;
  status: RegistrationStatus;
  ended: boolean;
  ends_on: string | null;
  progress: ClassProgress;
  current: string | null;
};

export type MyClass = {
  slug: string;
  title: string;
  tagline: string | null;
  cover_url: string | null;
  mentor: { name: string; avatar_url: string | null };
  status: RegistrationStatus;
  starts_on: string | null;
  ends_on: string | null;
  ended: boolean;
  schedule: string | null;
  duration: string | null;
  class_course: { id: string; slug: string } | null;
  progress: ClassProgress;
  stages: ClassStage[];
  next_live: { id: string; title: string; starts_at: string } | null;
  attendance: {
    sessions: number;
    attended: number;
    percent: number;
    history: { id: string; title: string; starts_at: string; attended: boolean; joined_at: string | null }[];
  };
};

export type ReminderSettings = { live: boolean; payment: boolean; upcoming: boolean; upcoming_days: number; ending: boolean };

export type ClassPathItem = {
  course_id: string;
  slug: string;
  title: string;
  cover_url: string | null;
  month: number | null;
  week: number | null;
  unlock_on: string | null;
  closes_on: string | null;
  fixed_date: string | null;
  included: boolean;
  is_paid: boolean;
  price?: number;
};

export type ClassDetail = {
  id: string;
  slug: string;
  title: string;
  starts_on: string | null;
  ends_on: string | null;
  months: number | null;
  weeks: number | null;
  class_course: { id: string; slug: string };
  mentor: { id: string; name: string };
  is_open: boolean;
  approval: MentorshipApproval;
  seats: number | null;
  reminders: ReminderSettings;
  registrations: { pending: number; accepted: number; declined: number };
  average_completion: number;
  progress: ClassProgress;
  next_live: { id: string; title: string; starts_at: string } | null;
  can_see_money: boolean;
  /** only the admin changes a class; an assigned instructor sees it read-only */
  can_manage: boolean;
  /** admin and staff: accept learners, add them, activate courses paid by hand */
  can_manage_learners: boolean;
  path: ClassPathItem[];
};

export type ClassStudent = MentorshipRegistration & {
  ends_on: string | null;
  ended: boolean;
  progress: ClassProgress;
  attendance: { sessions: number; attended: number; percent: number };
  stages: { course_id: string; title: string; status: StageStatus; percent: number; unlocked: boolean; paid: boolean }[];
};

export type ClassAttendance = {
  sessions: { id: string; title: string; starts_at: string; attended: number; class_size: number }[];
  learners: {
    registration_id: string;
    name: string;
    avatar_url: string | null;
    sessions: number;
    attended: number;
    percent: number;
    marks: ("present" | "absent" | "before")[];
  }[];
  average: number;
};

export type PaymentState = "paid" | "unlocked" | "due" | "waiting" | "upcoming" | "locked" | "owned";

export type ClassPayments = {
  can_see_money: boolean;
  courses: { course_id: string; title: string; month: number | null; week: number | null; unlock_on: string | null; price?: number }[];
  learners: {
    registration_id: string;
    name: string;
    avatar_url: string | null;
    cells: { course_id: string; state: PaymentState; unlock_on: string | null }[];
    paid: number;
    due: number;
    due_amount?: number;
  }[];
  totals: { paid: number; due: number };
};

export type ClassReports = {
  enrollment: { pending: number; accepted: number; declined: number; added_by_staff: number; verified_phones: number; seats: number | null };
  attendance: { sessions: number; average: number };
  progress: { average_completion: number };
  completion: {
    course_id: string;
    title: string;
    month: number | null;
    week: number | null;
    completed: number;
    in_progress: number;
    not_started: number;
    waiting_payment: number;
    learners: number;
  }[];
  payments: { paid: number; due: number; unlocked_by_staff: number };
  engagement: { messages_30d: number; learners_posting_30d: number; announcements: number; active_learners_7d: number };
};

export type CourseOption = { id: string; slug: string; title: string; status: string; cover_url: string | null; instructor_name: string | null };
export type PersonOption = { id: string; name: string; email: string; phone: string | null; avatar_url: string | null };

export const classApi = {
  mine: () => apiClient.get<{ data: MyClassSummary[] }>("/api/v1/me/mentorship").then((r) => r.data.data),
  myClass: (slug: string) => apiClient.get<{ data: MyClass }>(`/api/v1/me/mentorship/${encodeURIComponent(slug)}`).then((r) => r.data.data),

  get: (id: string) => apiClient.get<{ data: ClassDetail }>(`/api/v1/admin/mentorship/${id}`).then((r) => r.data.data),
  setCourses: (id: string, courses: { course_id: string; week: number | null; month: number | null; unlock_on: string | null; included: boolean }[]) =>
    apiClient.put<{ data: ClassDetail }>(`/api/v1/admin/mentorship/${id}/courses`, { courses }).then((r) => r.data.data),
  courseOptions: (q: string) =>
    apiClient.get<{ data: CourseOption[] }>("/api/v1/admin/mentorship/course-options", { params: { q } }).then((r) => r.data.data),
  students: (id: string) => apiClient.get<{ data: ClassStudent[] }>(`/api/v1/admin/mentorship/${id}/students`).then((r) => r.data.data),
  people: (q: string) => apiClient.get<{ data: PersonOption[] }>("/api/v1/admin/mentorship/people", { params: { q } }).then((r) => r.data.data),
  addStudent: (id: string, userId: string) => apiClient.post(`/api/v1/admin/mentorship/${id}/students`, { user_id: userId }),
  extend: (registrationId: string, accessUntil: string | null) =>
    apiClient.patch<{ ok: boolean; access_until: string | null }>(`/api/v1/admin/mentorship/registrations/${registrationId}`, { access_until: accessUntil }),
  unlock: (registrationId: string, courseId: string) =>
    apiClient.post(`/api/v1/admin/mentorship/registrations/${registrationId}/unlock`, { course_id: courseId }),
  recordPayment: (registrationId: string, body: { course_id: string; amount: number; note?: string }) =>
    apiClient.post(`/api/v1/admin/mentorship/registrations/${registrationId}/payment`, body),
  attendance: (id: string) => apiClient.get<ClassAttendance>(`/api/v1/admin/mentorship/${id}/attendance`).then((r) => r.data),
  payments: (id: string) => apiClient.get<ClassPayments>(`/api/v1/admin/mentorship/${id}/payments`).then((r) => r.data),
  reports: (id: string) => apiClient.get<ClassReports>(`/api/v1/admin/mentorship/${id}/reports`).then((r) => r.data),
  saveReminders: (id: string, body: ReminderSettings) =>
    apiClient.put<{ reminders: ReminderSettings }>(`/api/v1/admin/mentorship/${id}/reminders`, body).then((r) => r.data.reminders),
};

export const STAGE_LABEL: Record<StageStatus, string> = {
  completed: "Completed",
  in_progress: "In progress",
  available: "Available",
  payment_required: "Payment required",
  waiting: "Finish the previous course",
  upcoming: "Scheduled",
  locked: "Locked",
};

export const STAGE_STYLE: Record<StageStatus, string> = {
  completed: "bg-success/15 text-success",
  in_progress: "bg-sky-500/15 text-sky-700 dark:text-sky-300",
  available: "bg-lb-orange/15 text-lb-ink",
  payment_required: "bg-amber-500/15 text-amber-700 dark:text-amber-300",
  waiting: "bg-lb-muted text-lb-ink",
  upcoming: "bg-lb-muted text-lb-soft",
  locked: "bg-lb-muted text-lb-soft",
};

/** "Week 3", or "Month 2" for a class set up before weeks existed, else "Step 4" */
export function stageLabel(s: { week?: number | null; month?: number | null; position: number }) {
  return s.week ? `Week ${s.week}` : s.month ? `Month ${s.month}` : `Step ${s.position}`;
}
