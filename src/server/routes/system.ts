/**
 * Admin system tools (audit, logins, sessions, backups, storage), uploads, files and the daily cron.
 * Called in order by server/router.ts: returns the answer of the first route that matches, or undefined.
 */
import { Err } from "@/lib/api/errors";
import { json, paginated } from "@/lib/api/response";
import { requireAuth, requireRole } from "@/lib/auth/request";
import * as uploads from "@/server/services/uploads";
import * as auditLogs from "@/server/services/audit-logs";
import * as files from "@/server/services/files";
import * as traffic from "@/server/services/traffic";
import * as systemAdmin from "@/server/services/system-admin";
import * as reminders from "@/server/services/reminders";
import * as resources from "@/server/services/resources";
import * as earnings from "@/server/services/earnings";
import * as channels from "@/server/channels";
import { handleTwilioStatus } from "@/server/message-delivery";
import { runAssessmentDue } from "@/server/services/assessment-due";
import * as affiliates from "@/server/services/affiliates";
import * as storageStatus from "@/server/services/storage-status";
import * as activity from "@/server/services/activity-digests";
import * as coursesSvc from "@/server/services/courses";
import { runMentorshipReminders } from "@/server/services/mentorship-class";
import { closeExpiredQuizAttempts } from "@/server/services/quiz-taking";
import { pruneRateLimits } from "@/server/rate-limit";
import { runUnconfirmedPaymentsJob } from "@/server/services/unconfirmed-payments";
import { type RouteContext, readJson, pageParams } from "./context";

export async function handle(ctx: RouteContext): Promise<Response | undefined> {
  const { req, method, path, v1, url } = ctx;
  // ── A48: Twilio WhatsApp delivery updates (signature-checked inside; failed / undelivered → e-mail fallback) ──
  if (path === "webhooks/twilio-status" && method === "POST") return handleTwilioStatus(req);
  // ── F5: every 10 minutes (GitHub Actions, Decision 6): release stale WaafiPay payment locks, count unconfirmed payments ──
  if (path === "cron/waafi-unconfirmed" && method === "GET") {
    const secret = process.env.CRON_SECRET?.trim();
    if (!secret || req.headers.get("authorization") !== `Bearer ${secret}`) throw Err.unauthorized();
    return json(await runUnconfirmedPaymentsJob());
  }
  // ── A4: daily learning reminders (Vercel Cron sends "Authorization: Bearer <CRON_SECRET>") ──
  if (path === "cron/reminders" && method === "GET") {
    const secret = process.env.CRON_SECRET?.trim();
    if (!secret || req.headers.get("authorization") !== `Bearer ${secret}`) throw Err.unauthorized();
    const dryRun = url.searchParams.get("dry") === "1";
    // A18: keep instructor earnings in step with payments even when nobody opens the earnings pages
    const earningsSync = dryRun ? null : await earnings.syncEarnings(true).catch(() => null);
    // A21: old page views / visits are removed (traffic analytics keeps 180 days of pages)
    const trafficPrune = dryRun ? null : await traffic.prune().catch(() => null);
    // G1: open quiz attempts past their time limit + grace are closed as timed out
    const quizTimeouts = dryRun ? null : await closeExpiredQuizAttempts().catch((e) => ({ error: String((e as Error)?.message ?? e) }));
    // C1: rate-limit windows older than 2 days are removed
    const rateLimitPrune = dryRun ? null : await pruneRateLimits().catch((e) => ({ error: String((e as Error)?.message ?? e) }));
    const started = Date.now();
    const result = { ...(await reminders.runReminders({ dryRun })), earnings_sync: earningsSync, traffic_prune: trafficPrune, rate_limit_prune: rateLimitPrune };
    // A44: instructor 3-month rule, instructor weekly summary, student weekly / monthly progress
    const instructorRule = await activity.runInstructorRule({ dryRun }).catch((e) => ({ error: String((e as Error)?.message ?? e) }));
    const instructorWeekly = await activity.runInstructorWeekly({ dryRun }).catch((e) => ({ error: String((e as Error)?.message ?? e) }));
    const deadline = started + 200_000; // stay inside the 300 s limit; the rest go out on the next run
    const monthly = new Date().getUTCDate() <= 3;
    let studentDigests: unknown = await activity
      .runStudentDigests({ dryRun, period: monthly ? "month" : "week", deadline })
      .catch((e) => ({ error: String((e as Error)?.message ?? e) }));
    if (monthly && (studentDigests as { candidates?: number })?.candidates === 0 && Date.now() < deadline) {
      studentDigests = await activity.runStudentDigests({ dryRun, period: "week", deadline }).catch((e) => ({ error: String((e as Error)?.message ?? e) }));
    }
    // A49: "assessment still not submitted" on day 7 / 14 / 21 (one per student per day)
    const assessmentDue = await runAssessmentDue({ dryRun, deadline }).catch((e) => ({ error: String((e as Error)?.message ?? e) }));
    // A83: mentorship classes — access rules (dates, payments) and the reminders each class turned on
    const mentorshipReminders = await runMentorshipReminders({ dryRun, deadline: started + 240_000 }).catch((e) => ({ error: String((e as Error)?.message ?? e) }));
    // A49: record new affiliate commissions every night too (they announce themselves), not only when a page opens
    const affiliateSync = dryRun ? null : await affiliates.sync().then(() => "ok").catch((e) => ({ error: String((e as Error)?.message ?? e) }));
    // A45: new VdoCipher lessons without minutes get their real length (about 20 s of work per night)
    const lessonMinutes = dryRun
      ? null
      : await coursesSvc.fillVideoDurations({ role: "admin", user_id: "cron" } as Parameters<typeof coursesSvc.fillVideoDurations>[0]).catch((e) => ({ error: String((e as Error)?.message ?? e) }));
    return json({ ...result, instructor_rule: instructorRule, instructor_weekly: instructorWeekly, student_digests: studentDigests, lesson_minutes: lessonMinutes, assessment_due: assessmentDue, affiliate_sync: affiliateSync, mentorship: mentorshipReminders, quiz_timeouts: quizTimeouts });
  }

  // uploads
  if (v1 === "uploads/media" && method === "POST") {
    const user = await requireAuth(req);
    const form = await req.formData();
    const file = form.get("file");
    if (!(file instanceof File)) throw Err.invalidInput("file required");
    const folder = String(form.get("folder") || "assets");
    return json(await uploads.uploadMedia(user, file, folder));
  }

  // admin
  if (v1 === "admin/ping" && method === "GET") {
    const user = await requireAuth(req);
    requireRole(user, "admin");
    return json({ status: "ok" });
  }
  // Which database is this app connected to? (identity only, never the connection string)
  if (v1 === "admin/db-info" && method === "GET") {
    const user = await requireAuth(req);
    requireRole(user, "admin");
    const { prisma } = await import("@/lib/db");
    const rows = await prisma.$queryRaw<
      { db: string; branch: string | null; endpoint: string | null; project: string | null; users: bigint; courses: bigint }[]
    >`SELECT current_database() AS db,
             current_setting('neon.branch_id', true) AS branch,
             current_setting('neon.endpoint_id', true) AS endpoint,
             current_setting('neon.project_id', true) AS project,
             (SELECT count(*) FROM users) AS users,
             (SELECT count(*) FROM courses) AS courses`;
    const r = rows[0];
    return json({
      target: process.env.LAAMBAD_DB_TARGET ?? "env-file",
      database: r.db,
      neon: r.branch ? { project: r.project, branch: r.branch, endpoint: r.endpoint } : null,
      users: Number(r.users),
      courses: Number(r.courses),
    });
  }
  if (v1 === "admin/audit-logs" && method === "GET") {
    const user = await requireAuth(req);
    requireRole(user, "admin");
    const { page, pageSize } = pageParams(url);
    const result = await auditLogs.listAuditLogs(page, pageSize);
    return paginated(result.data, result.total, result.page);
  }

  // A6: files for course resources / assignment briefs (staff) and assignment answers (students)
  if (v1 === "uploads/ticket" && method === "POST") {
    const user = await requireAuth(req);
    return json(await uploads.fileTicket(user, await readJson(req)));
  }
  if (v1 === "uploads/file" && method === "POST") {
    const user = await requireAuth(req);
    return json(await uploads.uploadFileLocally(user, await req.formData()), 201);
  }
  // ── A21: security, sessions, notification center, backups, FAQ (admin) ──
  if (v1 === "admin/audit" && method === "GET") {
    const user = await requireAuth(req);
    return json(await systemAdmin.auditLogs(user, url.searchParams));
  }
  if (v1 === "admin/logins" && method === "GET") {
    const user = await requireAuth(req);
    return json(await systemAdmin.logins(user, url.searchParams));
  }
  if (v1 === "admin/sessions" && method === "GET") {
    const user = await requireAuth(req);
    return json(await systemAdmin.openSessions(user, url.searchParams));
  }
  if (v1.match(/^admin\/sessions\/[^/]+$/) && method === "DELETE") {
    const user = await requireAuth(req);
    return json(await systemAdmin.endSession(user, v1.split("/")[2]));
  }
  if (v1 === "admin/backups/run" && method === "POST") {
    const user = await requireAuth(req);
    return json(await systemAdmin.requestBackup(user, (await readJson<Record<string, unknown>>(req)) ?? {}));
  }
  if (v1 === "admin/backups" && method === "GET") {
    const user = await requireAuth(req);
    return json(await systemAdmin.backups(user));
  }

  // ── A18: AWS / storage status (admin) ──
  if (v1 === "admin/storage" && method === "GET") {
    const user = await requireAuth(req);
    return json(await storageStatus.storageStatus(user));
  }
  // A17: staff → Files: every file / link of my courses (admins: all)
  if (v1 === "staff/files" && method === "GET") {
    const user = await requireAuth(req);
    return json(await resources.staffFiles(user, { course: url.searchParams.get("course"), q: url.searchParams.get("q"), page: Number(url.searchParams.get("page") || 1) }));
  }
  if (v1 === "admin/channels" && method === "GET") {
    const user = await requireAuth(req);
    requireRole(user, "admin");
    return json({ whatsapp: channels.whatsappConfigured(), push: channels.pushConfigured() });
  }

  // files
  if (v1 === "files" && method === "POST") {
    const user = await requireAuth(req);
    const form = await req.formData();
    const file = form.get("file");
    if (!(file instanceof File)) throw Err.invalidInput("file required");
    return json(await files.uploadFile(user, file), 201);
  }
  if (v1.match(/^files\/[^/]+$/) && method === "GET") {
    const user = await requireAuth(req);
    return json(await files.getFile(user, v1.split("/")[1]));
  }
  return undefined;
}
