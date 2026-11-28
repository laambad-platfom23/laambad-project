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
