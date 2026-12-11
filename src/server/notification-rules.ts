/**
 * A18 — Notification management: an admin turns each kind of notification on or off, separately for the
 * in-app bell and for e-mail (table notification_rules; a missing row = on). Rules are cached for 60 s.
 * Every place that writes notifications asks `channelOn(kind, channel)` first.
 */
import { prisma, now, newId } from "@/lib/db";
import { fanOut } from "@/server/channels";

export type Audience = "students" | "instructors" | "admins" | "new_users";

/** every kind the platform sends, who gets it, and whether it can also go by e-mail */
export const NOTIFICATION_KINDS: { kind: string; label: string; audience: Audience; email: boolean }[] = [
  { kind: "welcome", label: "Welcome message after signing up", audience: "new_users", email: false },
  { kind: "enrolled", label: "Enrolled in a course", audience: "students", email: true },
  { kind: "payment_rejected", label: "Payment not approved", audience: "students", email: true },
  { kind: "order_status", label: "Order status changed (refund, cancel…)", audience: "students", email: true },
  { kind: "book", label: "Book bought", audience: "students", email: true },
  { kind: "bundle", label: "Diploma bought", audience: "students", email: true },
  { kind: "certificate", label: "Certificate ready", audience: "students", email: true },
  { kind: "quiz_passed", label: "Quiz passed", audience: "students", email: true },
  { kind: "assignment_graded", label: "Assignment graded", audience: "students", email: true },
  { kind: "announcement", label: "Course announcement", audience: "students", email: true },
  { kind: "live_session", label: "Live session scheduled / moved / cancelled", audience: "students", email: true },
  { kind: "discussion_reply", label: "Reply in the class discussion", audience: "students", email: true },
  { kind: "discussion_instructor", label: "Instructor wrote in the class discussion", audience: "students", email: true },
  { kind: "reminder", label: "Learning reminder (not studied for a while)", audience: "students", email: true },
  { kind: "qa_answered", label: "My lesson question was answered", audience: "students", email: true },
  { kind: "lesson_comment_reply", label: "Reply to my lesson comment", audience: "students", email: false },
  { kind: "badge_earned", label: "Streak badge earned (with its gift)", audience: "students", email: true },
  { kind: "affiliate_balance", label: "Affiliate balance can be withdrawn / reminder", audience: "students", email: true },
  { kind: "weekly_progress", label: "Weekly progress: plan, streak, leaderboard, quizzes (motivation)", audience: "students", email: true },
  { kind: "monthly_progress", label: "Monthly progress summary (motivation)", audience: "students", email: true },
  { kind: "mentorship", label: "Mentorship class: live class, payment due, next course, class ending", audience: "students", email: true },
  { kind: "assessment_due", label: "Quiz / assignment still not submitted (day 7, 14, 21)", audience: "students", email: false },
  { kind: "affiliate_commission", label: "Affiliate earned a commission", audience: "students", email: false },
  { kind: "assignment_submitted", label: "A student submitted an assignment", audience: "instructors", email: true },
  { kind: "instructor_weekly", label: "Weekly: assignments to grade, questions to answer, new feedback", audience: "instructors", email: true },
  { kind: "instructor_activity", label: "3-month activity rule: warning / account switched off", audience: "instructors", email: true },
  { kind: "qa_question", label: "A student asked a lesson question", audience: "instructors", email: true },
  { kind: "instructor_accepted", label: "Instructor application accepted", audience: "instructors", email: false },
  { kind: "course_approved", label: "Course approved", audience: "instructors", email: true },
  { kind: "course_changes", label: "Course sent back with changes", audience: "instructors", email: true },
  { kind: "book_approved", label: "Book approved", audience: "instructors", email: true },
  { kind: "book_changes", label: "Book sent back with changes", audience: "instructors", email: true },
  { kind: "book_review", label: "New review of my book", audience: "instructors", email: true },
  { kind: "withdrawal", label: "Withdrawal paid / not approved", audience: "instructors", email: true },
  { kind: "course_review", label: "Course submitted for review", audience: "admins", email: false },
  { kind: "instructor_application", label: "New instructor application", audience: "admins", email: false },
  { kind: "instructor_deactivated", label: "An instructor was switched off by the 3-month rule", audience: "admins", email: true },
];

/** A25: kinds that can also go by WhatsApp (reminders, announcements and updates) */
export const WHATSAPP_KINDS = new Set([
  "reminder",
  "announcement",
  "live_session",
  "broadcast",
  "enrolled",
  "certificate",
  "assignment_graded",
  "order_status",
  "payment_rejected",
  "book",
  "bundle",
  "qa_answered",
  "qa_question",
  // A44
  "weekly_progress",
  "monthly_progress",
  "instructor_weekly",
  "instructor_activity",
  // A49: events with their own approved WhatsApp template
  "assessment_due",
  "affiliate_commission",
  "instructor_accepted",
  "course_approved",
  "withdrawal",
]);

type Rule = { inApp: boolean; email: boolean; whatsapp: boolean; push: boolean };
let cache: { at: number; rules: Map<string, Rule> } | null = null;

export async function loadRules(force = false) {
  if (!force && cache && Date.now() - cache.at < 60_000) return cache.rules;
  try {
    const rows = await prisma.notificationRule.findMany();
    cache = { at: Date.now(), rules: new Map(rows.map((r) => [r.kind, { inApp: r.inApp, email: r.email, whatsapp: r.whatsapp, push: r.push }])) };
  } catch (e) {
    // the table is missing (SQL not applied yet) or the DB hiccuped: everything stays on
    console.error("[notify] rules unavailable:", (e as { code?: string })?.code ?? (e as Error)?.message);
    cache = { at: Date.now(), rules: new Map() };
  }
  return cache.rules;
}

/** is this kind of notification on for this channel? (unknown kinds: on) */
export async function channelOn(kind: string, channel: "in_app" | "email" | "whatsapp" | "push") {
  const r = (await loadRules()).get(kind);
  if (!r) return true;
  return channel === "in_app" ? r.inApp : channel === "email" ? r.email : channel === "whatsapp" ? r.whatsapp : r.push;
}

export async function listRules() {
  const rules = await loadRules(true);
  return NOTIFICATION_KINDS.map((k) => {
    const r = rules.get(k.kind);
    return {
      ...k,
      in_app: r ? r.inApp : true,
      email_on: k.email ? (r ? r.email : true) : false,
      whatsapp: WHATSAPP_KINDS.has(k.kind),
      whatsapp_on: WHATSAPP_KINDS.has(k.kind) ? (r ? r.whatsapp : true) : false,
      push_on: r ? r.push : true,
    };
  });
}

export async function saveRule(kind: string, input: { in_app?: boolean; email?: boolean; whatsapp?: boolean; push?: boolean }, by: string) {
  const known = NOTIFICATION_KINDS.find((k) => k.kind === kind);
  if (!known) return null;
  const cur = (await loadRules(true)).get(kind) ?? { inApp: true, email: true, whatsapp: true, push: true };
  const inApp = input.in_app === undefined ? cur.inApp : !!input.in_app;
  const email = input.email === undefined ? cur.email : !!input.email;
  const whatsapp = input.whatsapp === undefined ? cur.whatsapp : !!input.whatsapp;
  const push = input.push === undefined ? cur.push : !!input.push;
  await prisma.notificationRule.upsert({
    where: { kind },
    create: { kind, inApp, email, whatsapp, push, updatedBy: by },
    update: { inApp, email, whatsapp, push, updatedAt: now(), updatedBy: by },
  });
  cache = null;
  return {
    kind,
    in_app: inApp,
    email_on: known.email ? email : false,
    whatsapp_on: WHATSAPP_KINDS.has(kind) ? whatsapp : false,
    push_on: push,
  };
}

/**
 * A18 broadcast: an admin sends one in-app message to everyone in an audience (+ push / WhatsApp). A38: e-mail
 * only when the admin asks for it ("Also send by e-mail") — e-mail to thousands can use up the e-mail plan.
 */
export async function broadcast(
  by: string,
  input: { audience?: unknown; course_id?: unknown; title?: unknown; body?: unknown; link?: unknown; email?: unknown }
): Promise<{ sent: number } | { error: string }> {
  const audience = String(input.audience ?? "");
  const title = String(input.title ?? "").trim().slice(0, 200);
  const body = String(input.body ?? "").trim().slice(0, 2000);
  const linkRaw = String(input.link ?? "").trim();
  const link = linkRaw && linkRaw.startsWith("/") && !linkRaw.startsWith("//") ? linkRaw.slice(0, 500) : null;
  if (!title) return { error: "write a title" };
  if (!body) return { error: "write the message" };
  let ids: string[] = [];
  if (audience === "students" || audience === "instructors" || audience === "everyone") {
    const roles = audience === "students" ? ["user"] : audience === "instructors" ? ["instructor"] : ["user", "instructor"];
    ids = (
      await prisma.user.findMany({ where: { deletedAt: null, isActive: true, role: { slug: { in: roles } } }, select: { id: true } })
    ).map((u) => u.id);
  } else if (audience === "course") {
    const courseId = String(input.course_id ?? "");
    if (!/^[0-9a-f-]{36}$/i.test(courseId)) return { error: "choose a course" };
    const rows = await prisma.enrollment.findMany({
      where: {
        courseId,
        deletedAt: null,
        status: { in: ["active", "completed"] },
        paymentStatus: { in: ["paid", "not_required", "free"] },
      },
      select: { userId: true },
    });
    ids = [...new Set(rows.map((r) => r.userId))];
  } else return { error: "choose who gets the message" };
  const t = now();
  for (let i = 0; i < ids.length; i += 1000) {
    await prisma.notification.createMany({
      data: ids.slice(i, i + 1000).map((userId) => ({
        id: newId(),
        userId,
        type: "broadcast",
        title: `📣 ${title}`.slice(0, 512),
        body,
        meta: { ...(link ? { link } : {}), by },
        createdAt: t,
        updatedAt: t,
      })),
    });
  }
  // A38: e-mail too when the admin ticked "Also send by e-mail" (at most EMAIL_FANOUT_MAX people)
  fanOut(ids, { kind: "broadcast", ref: `broadcast:${t.getTime()}`, title, body, link: link ?? undefined, email: input.email === true });
  try {
    await prisma.auditLog.create({
      data: { id: newId(), createdAt: t, userId: by, roleSlug: "admin", method: "POST", path: "admin/notifications/broadcast", statusCode: BigInt(200), metadata: { audience, title, recipients: ids.length } },
    });
  } catch {
    /* best effort */
  }
  return { sent: ids.length };
}
