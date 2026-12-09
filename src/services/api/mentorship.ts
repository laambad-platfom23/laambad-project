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
};

export type MentorshipRegistration = {
  id: string;
  status: RegistrationStatus;
  phone: string | null;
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
