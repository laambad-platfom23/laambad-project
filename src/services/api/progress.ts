/** A17: streak report, leaderboard and the course contents schedule (study plan). */
import apiClient from "./client";

export type PlanStatus = "finished" | "on_track" | "ahead" | "behind" | "ended";

export type PlanSection = {
  id: string;
  title: string;
  lessons: number;
  lessons_done: number;
  quizzes: number;
  quizzes_passed: number;
  days: number;
  auto: boolean;
  starts_on: string;
  due_on: string;
  status: "done" | "late" | "current" | "upcoming";
};

export type CoursePlan = {
  course: { id: string; slug: string; title: string };
  preview: boolean;
  restarted: boolean;
  started_on: string;
  ends_on: string;
  today: string;
  day_number: number;
  total_days: number;
  status: PlanStatus;
  lessons_total: number;
  lessons_done: number;
  expected_done: number;
  behind: number;
  today_goal: number;
  next_section: { id: string; title: string; due_on: string } | null;
  sections: PlanSection[];
};

export type MyPlanCourse = {
  course: { id: string; slug: string; title: string };
  status: PlanStatus;
  today_goal: number;
  behind: number;
  lessons_done: number;
  lessons_total: number;
  day_number: number;
  total_days: number;
  ends_on: string;
  next_section: { id: string; title: string; due_on: string } | null;
  started: boolean;
};
export type MyPlans = { today: string; today_goal: number; courses: MyPlanCourse[] };

export type StreakReport = {
  current_streak: number;
  longest_streak: number;
  active_today: boolean;
  total_active_days: number;
  today: string;
  this_week: { active_days: number; lessons: number };
  this_month: { active_days: number; lessons: number };
  last_30_days: { active_days: number; lessons: number };
  calendar: { day: string; activity: number; lessons: number; future: boolean }[];
  best_runs: { start: string; end: string; days: number }[];
  /** Sunday … Saturday */
  weekdays: number[];
  plan: MyPlans;
  month_rank: { rank: number; of: number; points: number } | null;
};

export type LeaderRow = {
  rank: number;
  me: boolean;
  name: string;
  avatar_url: string | null;
  points: number;
  lessons: number;
  minutes: number;
  courses: number;
  active_days: number;
  streak: number;
  /** A46: book pages read and exam-prep practices in the period */
  pages?: number;
  exams?: number;
  /** A38: the learner's best streak badge */
  badge?: { title: string; icon: string; days: number } | null;
};
export type Leaderboard = {
  period: "week" | "month" | "all";
  course_id: string | null;
  points: { lesson: number; minute: number; course: number; active_day: number; streak_day: number; book_page?: number; exam_practice?: number; exam_passed?: number };
  ranked: number;
  top: LeaderRow[];
  me: LeaderRow | null;
  courses: { id: string; title: string }[];
};

export type StaffStreakRow = {
  student: { id: string; name: string; email: string | null; avatar_url: string | null };
  current_streak: number;
  longest_streak: number;
  active_7: number;
  active_30: number;
  active_today: boolean;
  last_active: string | null;
  lessons_30: number;
  at_risk: boolean;
};
export type StaffStreaks = {
  today: string;
  summary: { students: number; active_today: number; active_7: number; at_risk: number; on_streak: number; avg_streak: number };
  courses: { id: string; title: string }[];
  sort: string;
  page: number;
  page_size: number;
  total: number;
  data: StaffStreakRow[];
};

const clean = (o: Record<string, unknown>) =>
  Object.fromEntries(Object.entries(o).filter(([, v]) => v !== undefined && v !== null && v !== "" && v !== "all"));

export const progressApi = {
  streakReport: () => apiClient.get<StreakReport>("/api/v1/me/streak-report"),
  myPlans: () => apiClient.get<MyPlans>("/api/v1/me/study-plan"),
  /** A44: planned lessons by day over all my courses */
  mySchedule: (params: { from?: string; to?: string; course?: string; status?: string; q?: string }) =>
    apiClient.get<MySchedule>("/api/v1/me/schedule", { params }),
  coursePlan: (courseId: string) => apiClient.get<CoursePlan>(`/api/v1/courses/${courseId}/study-plan`),
  restartPlan: (courseId: string) => apiClient.post<CoursePlan>(`/api/v1/courses/${courseId}/study-plan/restart`),
  leaderboard: (q: { period: string; course?: string }) =>
    apiClient.get<Leaderboard>("/api/v1/leaderboard", { params: { period: q.period, ...clean({ course: q.course }) } }),
  staffStreaks: (q: { course?: string; q?: string; sort?: string; page?: number }) =>
    apiClient.get<StaffStreaks>("/api/v1/staff/streaks", { params: clean({ ...q, page: q.page ?? 1 }) }),
};

/** "2026-11-29" → "29 Nov" (or "29 Nov 2025" outside the current year) */
export function shortDay(key: string, today?: string) {
  const d = new Date(`${key}T00:00:00Z`);
  const sameYear = !today || today.slice(0, 4) === key.slice(0, 4);
  return d.toLocaleDateString("en-GB", { day: "numeric", month: "short", ...(sameYear ? {} : { year: "numeric" }), timeZone: "UTC" });
}

/** A44: GET me/schedule */
export type MySchedule = {
  today: string;
  from: string;
  to: string;
  status: "all" | "todo" | "done" | "overdue";
  items: {
    date: string;
    course: { id: string; slug: string; title: string };
    section: string;
    lesson: { id: string; title: string; minutes: number | null };
    done: boolean;
  }[];
  truncated: boolean;
  counts: { planned: number; done: number; todo: number; overdue: number };
  courses: { id: string; title: string }[];
};
