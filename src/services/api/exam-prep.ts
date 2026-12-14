import apiClient from "@/services/api/client";

/** A20: Exam Prep (practice exams sold like a course / a book) */
export type QuestionType = "mcq" | "true_false" | "fill_blank" | "matching";

export const QUESTION_TYPE_LABEL: Record<QuestionType, string> = {
  mcq: "Multiple choice",
  true_false: "True / False",
  fill_blank: "Fill in the blank",
  matching: "Matching",
};

export type ExamPrepCard = {
  id: string;
  title: string;
  slug: string;
  description: string | null;
  cover_url: string | null;
  is_free: boolean;
  price: number;
  sale_price: number | null;
  effective_price: number;
  currency: string;
  time_limit_minutes: number | null;
  pass_percent: number;
  /** A46: questions in one whole-exam practice (null = all) and "What you'll practise" */
  questions_per_attempt?: number | null;
  highlights?: string[];
  course_id: string | null;
  status: "draft" | "pending" | "published" | "rejected";
  question_count: number;
  question_types: Partial<Record<QuestionType, number>>;
  owned: boolean;
  instructor_name: string | null;
  instructor_id?: string | null;
  updated_at: string;
};

export type BookRef = { id: string; title: string; slug: string; page_count: number | null; has_file: boolean; status: string };
export type ExamSection = {
  id: string;
  title: string;
  page_from: number | null;
  page_to: number | null;
  question_count: number;
  question_types: QuestionType[];
  sort_order: number;
  generated_at: string | null;
  questions: number;
};

export type ExamPrepDetail = ExamPrepCard & {
  has_access: boolean;
  enrolled: boolean;
  book: BookRef | null;
  sections: { id: string; title: string; page_from: number | null; page_to: number | null; questions?: number }[];
  payment_pending: boolean;
  /** F5: a WaafiPay payment with no clear answer after 10 minutes, being checked by an admin */
  payment_being_checked?: boolean;
  attempts: { id: string; percent: number; passed: boolean; score: number; max_score: number; submitted_at: string | null; unit?: string | null }[];
};

export type StudentQuestion = {
  id: string;
  type: QuestionType;
  prompt: string;
  points: number;
  options?: string[];
  multiple?: boolean;
  blanks?: number;
  lefts?: string[];
  rights?: string[];
};

export type StartedAttempt = {
  attempt_id: string;
  title: string;
  /** A46: the unit practised (null = whole exam) */
  unit?: string | null;
  started_at: string;
  ends_at: string | null;
  pass_percent: number;
  questions: StudentQuestion[];
};

export type ReviewedQuestion = {
  id: string;
  type: QuestionType;
  prompt: string;
  points: number;
  explanation: string | null;
  given: unknown;
  correct: boolean;
  key: {
    correct?: number[];
    options?: string[];
    answer?: boolean;
    answers?: string[][];
    pairs?: { left: string; right: string }[];
    each?: boolean[];
  };
  section: string | null;
  ref_page: number | null;
  read_url: string | null;
};

export type AttemptResult = {
  attempt_id: string;
  title: string;
  slug: string;
  score: number;
  max_score: number;
  percent: number;
  passed: boolean;
  /** G1: submitted after the time limit (+ 60 s grace): the score is kept, but it does not pass */
  timed_out: boolean;
  pass_percent: number;
  submitted_at: string;
  book: { title: string; slug: string } | null;
  questions: ReviewedQuestion[];
};

export type QuestionData = {
  options?: string[];
  correct?: number[];
  answer?: boolean;
  answers?: string[][];
  pairs?: { left: string; right: string }[];
};

export type StaffQuestion = {
  id: string;
  type: QuestionType;
  prompt: string;
  data: QuestionData;
  explanation: string | null;
  points: number;
  sort_order: number;
  section_id: string | null;
  ref_page: number | null;
};

export type StaffExamPrep = ExamPrepCard & {
  review_note: string | null;
  shuffle_questions: boolean;
  book_id: string | null;
  book: BookRef | null;
  sections: ExamSection[];
  ai_available: boolean;
  questions: StaffQuestion[];
};

export type ExamPrepInput = {
  title?: string;
  description?: string | null;
  cover_url?: string | null;
  course_id?: string | null;
  is_free?: boolean;
  price?: number;
  sale_price?: number | null;
  time_limit_minutes?: number | null;
  pass_percent?: number;
  shuffle_questions?: boolean;
  book_id?: string | null;
  /** A46 */
  questions_per_attempt?: number | null;
  highlights?: string | null;
};

export type QuestionInput = { type: QuestionType; prompt: string; data: QuestionData; explanation?: string | null; points?: number; section_id?: string | null; ref_page?: number | null };
export type SectionInput = { title?: string; page_from?: number | null; page_to?: number | null; question_count?: number; question_types?: QuestionType[] };

export const examPrepApi = {
  list: () => apiClient.get<{ data: ExamPrepCard[] }>("/api/exam-preps"),
  get: (slug: string) => apiClient.get<ExamPrepDetail>(`/api/exam-preps/${encodeURIComponent(slug)}`),
  mine: () => apiClient.get<{ data: ExamPrepCard[] }>("/api/v1/me/exam-preps"),
  buy: (id: string, body: { method: "wallet" | "waafi"; phone?: string }) =>
    apiClient.post<{ outcome: "approved" | "declined" | "unknown"; message: string; balance?: number }>(`/api/v1/exam-preps/${id}/buy`, body),
  enroll: (id: string) => apiClient.post<{ ok: true }>(`/api/v1/exam-preps/${id}/enroll`, {}),
  addSection: (id: string, body: SectionInput) => apiClient.post<ExamSection>(`/api/v1/staff/exam-preps/${id}/sections`, body),
  updateSection: (sid: string, body: SectionInput) => apiClient.patch<ExamSection>(`/api/v1/staff/exam-prep-sections/${sid}`, body),
  deleteSection: (sid: string) => apiClient.delete(`/api/v1/staff/exam-prep-sections/${sid}`),
  /** A24: the AI writes the section's questions from the book pages (takes up to ~2 minutes) */
  generateSection: (sid: string) =>
    apiClient.post<{ ok: true; created: number; skipped: number; requested: number }>(`/api/v1/staff/exam-prep-sections/${sid}/generate`, {}, { timeout: 300_000 }),
  /** A46: sectionId = practise one unit; none = the whole exam */
  start: (id: string, sectionId?: string | null) => apiClient.post<StartedAttempt>(`/api/v1/exam-preps/${id}/attempts`, sectionId ? { section_id: sectionId } : {}),
  submit: (attemptId: string, answers: Record<string, unknown>) => apiClient.post<AttemptResult>(`/api/v1/exam-prep-attempts/${attemptId}/submit`, { answers }),
  result: (attemptId: string) => apiClient.get<AttemptResult>(`/api/v1/exam-prep-attempts/${attemptId}`),

  staffList: () => apiClient.get<{ data: (ExamPrepCard & { sales: number; review_note: string | null })[]; pending_payments: number }>("/api/v1/staff/exam-preps"),
  staffGet: (id: string) => apiClient.get<StaffExamPrep>(`/api/v1/staff/exam-preps/${id}`),
  create: (body: ExamPrepInput) => apiClient.post<StaffExamPrep>("/api/v1/staff/exam-preps", body),
  update: (id: string, body: ExamPrepInput) => apiClient.patch<StaffExamPrep>(`/api/v1/staff/exam-preps/${id}`, body),
  remove: (id: string) => apiClient.delete(`/api/v1/staff/exam-preps/${id}`),
  setStatus: (id: string, action: "submit" | "publish" | "unpublish" | "reject", note?: string) =>
    apiClient.post<{ ok: true; status: string }>(`/api/v1/staff/exam-preps/${id}/status`, { action, note }),
  addQuestion: (id: string, body: QuestionInput) => apiClient.post<StaffQuestion>(`/api/v1/staff/exam-preps/${id}/questions`, body),
  updateQuestion: (qid: string, body: Partial<QuestionInput> & { sort_order?: number }) => apiClient.patch<StaffQuestion>(`/api/v1/staff/exam-prep-questions/${qid}`, body),
  deleteQuestion: (qid: string) => apiClient.delete(`/api/v1/staff/exam-prep-questions/${qid}`),
  pendingPayments: () =>
    apiClient.get<{ data: { id: string; exam_title: string; user_name: string; user_email: string; amount: number; provider: string; phone: string | null; created_at: string }[] }>(
      "/api/v1/staff/exam-prep-payments"
    ),
  settlePayment: (id: string, action: "paid" | "failed") => apiClient.post(`/api/v1/staff/exam-prep-payments/${id}`, { action }),
};

export const examPrice = (cents: number) => (cents <= 0 ? "Free" : `$${(cents / 100).toFixed(2)}`);
