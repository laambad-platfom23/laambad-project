/** Phase 2 (batch 6): an instructor's own students and their quiz attempts (admins: every course). */
import apiClient from "./client";

export type StaffPerson = { id: string; name: string; email: string; avatar_url: string | null };
export type Option = { id: string; title: string };

export type StudentRow = {
  enrollment_id: string;
  student: StaffPerson;
  course: { id: string; title: string; slug: string };
  status: string;
  payment_status: string;
  enrolled_at: string;
  completed_at: string | null;
  total_lessons: number;
  completed_lessons: number;
  percent: number;
  last_activity_at: string | null;
};
export type StudentList = {
  data: StudentRow[];
  total: number;
  page: number;
  page_size: number;
  /** different students in all of my courses */
  students: number;
  courses: Option[];
};

export type AttemptRow = {
  id: string;
  student: StaffPerson;
  quiz: { id: string; title: string; pass_percent: number };
  course: { id: string; title: string; slug: string };
  attempt: number;
  score: number;
  max_score: number;
  percent: number;
  passed: boolean;
  answered: number | null;
  questions: number | null;
  finished_at: string;
  migrated: boolean;
};
export type AttemptList = {
  data: AttemptRow[];
  total: number;
  page: number;
  page_size: number;
  summary: { passed: number; failed: number; average_percent: number | null };
  courses: Option[];
  quizzes: Option[];
};

const clean = (o: Record<string, string | number | undefined | null>) =>
  Object.fromEntries(Object.entries(o).filter(([, v]) => v !== undefined && v !== null && v !== "" && v !== "all"));

export const instructorApi = {
  students: (q: { course?: string; q?: string; page?: number }) =>
    apiClient.get<StudentList>("/api/v1/staff/students", { params: clean({ ...q, page: q.page ?? 1 }) }),
  quizAttempts: (q: { course?: string; quiz?: string; result?: "all" | "passed" | "failed"; q?: string; page?: number }) =>
    apiClient.get<AttemptList>("/api/v1/staff/quiz-attempts", { params: clean({ ...q, page: q.page ?? 1 }) }),
};

/** A68: one student in one of my courses (GET staff/students/:enrollmentId) */
export type StudentDetail = {
  enrollment: { id: string; status: string; payment_status: string; enrolled_at: string | null; completed_at: string | null };
  student: { id: string; name: string; email: string; phone: string | null; avatar_url: string | null };
  course: { id: string; title: string; slug: string };
  summary: {
    lessons_total: number;
    lessons_done: number;
    lessons_started: number;
    percent: number;
    quizzes_total: number;
    quizzes_passed: number;
    assignments_total: number;
    assignments_submitted: number;
    active_days_7: number;
    active_days_30: number;
    streak: number;
    last_learning_day: string | null;
    last_activity_at: string | null;
    activeness: "very_active" | "active" | "low" | "inactive";
  };
  sections: { id: string; title: string; lessons: { id: string; title: string; minutes: number | null; percent: number; completed: boolean; at: string | null }[] }[];
  quizzes: { id: string; title: string; pass_percent: number; attempts: number; best_percent: number | null; passed: boolean; last_at: string | null }[];
  assignments: {
    id: string;
    title: string;
    due_at: string | null;
    max_points: number;
    pass_points: number | null;
    submitted_at: string | null;
    grade: number | null;
    graded: boolean;
    passed: boolean | null;
  }[];
  calendar: { day: string; count: number }[];
};

export const studentDetailApi = {
  get: (enrollmentId: string) => apiClient.get<StudentDetail>(`/api/v1/staff/students/${enrollmentId}`),
};
