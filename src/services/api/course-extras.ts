/** A7 — the student's notebook, course announcements and course reviews. */
import apiClient from "./client";

// ── notes ──
export type Note = {
  id: string;
  course: { id: string; title: string; slug: string };
  lesson: { id: string; title: string; section_title: string; deleted: boolean };
  body: string;
  /** video position when written (seconds) */
  position_secs: number | null;
  created_at: string;
  updated_at: string;
};

export const notesApi = {
  list: (filter: { course_id?: string; lesson_id?: string; q?: string } = {}) =>
    apiClient.get<{ data: Note[] }>("/api/v1/notes", { params: filter }),
  create: (data: { lesson_id: string; body: string; position_secs?: number | null }) => apiClient.post<Note>("/api/v1/notes", data),
  update: (id: string, body: string) => apiClient.patch<Note>(`/api/v1/notes/${id}`, { body }),
  remove: (id: string) => apiClient.delete(`/api/v1/notes/${id}`),
};

// ── announcements ──
export type Announcement = {
  id: string;
  course: { id: string; title: string; slug: string };
  title: string;
  body: string;
  author: { id: string; name: string; avatar_url: string | null } | null;
  created_at: string;
  updated_at: string;
  edited: boolean;
};

export const announcementsApi = {
  forCourse: (courseId: string) =>
    apiClient.get<{ data: Announcement[]; can_post: boolean }>(`/api/v1/courses/${courseId}/announcements`),
  /** dashboard: staff → the courses they teach; students → their courses */
  dashboard: () => apiClient.get<{ data: Announcement[]; staff: boolean }>("/api/v1/announcements"),
  create: (courseId: string, data: { title: string; body: string }) =>
    apiClient.post<Announcement & { notified: number }>(`/api/v1/courses/${courseId}/announcements`, data),
  update: (id: string, data: { title?: string; body?: string }) => apiClient.patch<Announcement>(`/api/v1/announcements/${id}`, data),
  remove: (id: string) => apiClient.delete(`/api/v1/announcements/${id}`),
};

// ── reviews ──
export type MyReview = {
  id: string;
  rating: number;
  comment: string | null;
  approved: boolean;
  created_at: string | null;
  updated_at: string | null;
};

export type ReviewSummary = {
  average: number;
  count: number;
  distribution: { stars: number; count: number }[];
  can_review: boolean;
  mine: MyReview | null;
  reviews: {
    id: string;
    rating: number;
    comment: string | null;
    user: { id: string; name: string; avatar_url: string | null };
    mine: boolean;
    created_at: string | null;
  }[];
};

export type MyCourseReview = {
  course: { id: string; title: string; slug: string; cover_image_url: string | null };
  rating: { average: number; count: number };
  mine: MyReview | null;
};

export type PublicReviews = Pick<ReviewSummary, "average" | "count" | "distribution"> & {
  page: number;
  has_more: boolean;
  reviews: { id: string; rating: number; comment: string | null; user: { name: string; avatar_url: string | null }; created_at: string | null }[];
};

export const courseReviewsApi = {
  /** anyone: the approved reviews of a published course, 10 per page */
  publicList: (courseId: string, page = 1) => apiClient.get<PublicReviews>(`/api/courses/${courseId}/reviews`, { params: { page } }),
  summary: (courseId: string) => apiClient.get<ReviewSummary>(`/api/v1/courses/${courseId}/reviews/summary`),
  /** write or update MY review (one per course) */
  save: (courseId: string, data: { rating: number; comment: string }) => apiClient.post<MyReview>(`/api/v1/courses/${courseId}/reviews`, data),
  remove: (reviewId: string) => apiClient.delete(`/api/v1/reviews/${reviewId}`),
  myCourses: () => apiClient.get<{ data: MyCourseReview[] }>("/api/v1/my/reviews"),
  /** A17 staff: every review of my courses (old + new) with an overview */
  staff: (q: { course?: string; rating?: string; status?: string; q?: string; page?: number }) =>
    apiClient.get<StaffReviews>("/api/v1/staff/reviews", {
      params: Object.fromEntries(Object.entries(q).filter(([, v]) => v !== undefined && v !== "" && v !== "all")),
    }),
  setApproved: (reviewId: string, approved: boolean) => apiClient.patch(`/api/v1/staff/reviews/${reviewId}`, { approved }),
};

export type StaffReview = {
  id: string;
  rating: number;
  comment: string | null;
  approved: boolean;
  from_old_site: boolean;
  created_at: string | null;
  updated_at: string | null;
  user: { id: string; name: string; email: string | null; avatar_url: string | null };
  course: { id: string; title: string; slug: string };
};
export type StaffReviewCourse = {
  id: string;
  title: string;
  slug: string;
  status: string;
  cover_image_url: string | null;
  average: number;
  count: number;
  all_count: number;
  hidden: number;
  last_review_at: string | null;
};
export type StaffReviews = {
  overview: { average: number; count: number; hidden: number; distribution: { stars: number; count: number }[] };
  courses: StaffReviewCourse[];
  can_moderate: boolean;
  page: number;
  page_size: number;
  total: number;
  data: StaffReview[];
};
