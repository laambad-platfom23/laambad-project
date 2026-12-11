/**
 * A82 — what each staff role may do (shared by the server checks and the dashboard menu).
 *
 *   admin       everything
 *   editor      content team: creates / edits / deletes any course and its lessons, the catalog (categories,
 *               paths, e-books, exam prep, diplomas, certificates, mentorship), live classes, website pictures
 *               (Site CMS, FAQ), discounts and messages. No money, no user accounts, no system settings.
 *   staff       office team: sees every course but only opens / closes it (publish / unpublish), makes
 *               discounts and sends messages (announcements, notification center, WhatsApp). No money,
 *               no course editing.
 *   instructor  their own courses (unchanged)
 *
 * Anything about money (orders, payments, refunds, earnings, withdrawals, affiliates, financial reports) and
 * user accounts stays admin-only: those checks are not touched, so a new role can never reach them by mistake.
 */

export type Cap =
  /** every course is listed in the dashboard (not only the user's own) */
  | "courses.all"
  /** create / edit / delete any course, its sections, lessons, quizzes, assignments and files */
  | "courses.edit"
  /** publish / unpublish (open / close) any course, approve courses sent for review */
  | "courses.status"
  /** categories, learning paths, e-books, exam prep, diplomas, certificate templates, mentorship, providers */
  | "catalog"
  /** live classes of any course */
  | "live"
  /** Site CMS pictures and texts, FAQ */
  | "site"
  /** campaigns and coupons */
  | "discounts"
  /** announcements to every course, the notification center, WhatsApp messages */
  | "engage";

export const STAFF_ROLES = ["admin", "editor", "staff", "instructor"] as const;

const ROLE_CAPS: Record<string, readonly Cap[]> = {
  editor: ["courses.all", "courses.edit", "courses.status", "catalog", "live", "site", "discounts", "engage"],
  staff: ["courses.all", "courses.status", "discounts", "engage"],
};

export function roleCan(role: string | null | undefined, cap: Cap): boolean {
  const r = (role ?? "").trim().toLowerCase();
  if (r === "admin") return true;
  return ROLE_CAPS[r]?.includes(cap) ?? false;
}

/** editor / staff: team accounts without access to money */
export function isTeamRole(role: string | null | undefined): boolean {
  const r = (role ?? "").trim().toLowerCase();
  return r === "editor" || r === "staff";
}

export const ROLE_LABELS: Record<string, string> = {
  admin: "Admin",
  editor: "Editor",
  staff: "Staff",
  instructor: "Instructor",
  user: "Student",
};
