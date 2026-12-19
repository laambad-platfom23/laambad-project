/**
 * A21 — System management pages (admin only): Security & audit log, sign-in history, open sessions,
 * Notification center (e-mails sent, in-app notifications, WhatsApp contacts) and Backup & recovery.
 */
import { Prisma } from "@prisma/client";
import { prisma } from "@/lib/db";
import { ApiError, Err } from "@/lib/api/errors";
import { endSessions } from "@/server/sessions";
import { requireAdminOr, type AuthUser } from "@/lib/auth/request";

const requireAdmin = (u: AuthUser) => {
  if (u.role !== "admin") throw Err.forbidden();
};
const day = (v: string | null | undefined, end = false) => {
  if (!v || !/^\d{4}-\d{2}-\d{2}$/.test(v)) return null;
  const d = new Date(`${v}T00:00:00+03:00`);
  return end ? new Date(d.getTime() + 86_400_000) : d;
};
const pageOf = (p: unknown, size = 50) => {
  const page = Math.max(1, Math.floor(Number(p)) || 1);
  return { page, take: size, skip: (page - 1) * size };
};

async function userNames(ids: (string | null)[]) {
  const list = [...new Set(ids.filter(Boolean) as string[])];
  if (!list.length) return new Map<string, { name: string; email: string }>();
  const rows = await prisma.user.findMany({ where: { id: { in: list } }, select: { id: true, name: true, email: true } });
  return new Map(rows.map((r) => [r.id, { name: r.name, email: r.email }]));
}

/** what an audit path means, in words (the most common admin actions) */
function describe(method: string, path: string) {
  const p = path.replace(/^v1\//, "");
  const rules: [RegExp, string][] = [
    // the user-admin routes are /api/users/... (I1: audited since they are not under v1)
    [/^(admin\/)?users\/[^/]+\/role/, "Changed a user's role"],
    [/^(admin\/)?users\/[^/]+\/(active|status)/, "Enabled / disabled a user"],
    [/^(admin\/)?users\/[^/]+\/password/, "Set a user's password"],
    [/^(admin\/)?users\/[^/]+$/, method === "DELETE" ? "Deleted a user" : "Changed a user"],
    [/^courses\/[^/]+\/pricing/, "Changed a course price"],
    [/^courses\/[^/]+\/(publish|unpublish|status)/, "Changed a course status"],
    [/^courses\/[^/]+$/, method === "DELETE" ? "Deleted a course" : "Edited a course"],
    [/^courses$/, "Created a course"],
    [/^(admin\/)?payments\/[^/]+|^admin\/orders/, "Changed an order / payment"],
    [/^admin\/enrollments/, "Enrolled a student by hand"],
    [/^admin\/coupons|^coupons/, "Changed a coupon"],
    [/^admin\/campaigns/, "Changed a campaign"],
    [/^admin\/earnings|^admin\/withdrawals/, "Commission / withdrawal"],
    [/^admin\/wallet/, "Corrected a balance"],
    [/^admin\/sessions/, "Signed a device out"],
    [/^admin\/reports/, "Opened a report"],
    [/^admin\/instructor-applications/, "Reviewed an instructor application"],
    [/^admin\/site|^site/, "Edited the website (CMS)"],
    [/^admin\/faqs/, "Edited the FAQ"],
    [/^admin\/notification/, "Notification settings / broadcast"],
    [/^staff\/exam-prep/, "Exam prep"],
    [/^(books|admin\/books|staff\/books)/, "Books"],
    [/^sections|^lessons|^curriculum|^quizzes|^assignments/, "Course content"],
    [/^live-sessions/, "Live session"],
  ];
  for (const [re, label] of rules) if (re.test(p)) return label;
  return `${method} ${p.split("/").slice(0, 2).join("/")}`;
}

/** GET admin/audit-logs?page&from&to&q&role&failed=1 */
export async function auditLogs(user: AuthUser, q: URLSearchParams) {
  requireAdmin(user);
  const { page, take, skip } = pageOf(q.get("page"));
  const where: Prisma.AuditLogWhereInput = {};
  const from = day(q.get("from"));
  const to = day(q.get("to"), true);
  if (from || to) where.createdAt = { ...(from ? { gte: from } : {}), ...(to ? { lt: to } : {}) };
  const role = q.get("role");
  if (role === "admin" || role === "instructor") where.roleSlug = role;
  if (q.get("failed") === "1") where.statusCode = { gte: 400 };
  const term = (q.get("q") ?? "").trim().slice(0, 100);
  if (term) {
    const users = await prisma.user.findMany({
      where: { OR: [{ name: { contains: term, mode: "insensitive" } }, { email: { contains: term, mode: "insensitive" } }] },
      select: { id: true },
      take: 50,
    });
    where.OR = [{ path: { contains: term, mode: "insensitive" } }, { userId: { in: users.map((u) => u.id) } }];
  }
  const [total, rows] = await Promise.all([prisma.auditLog.count({ where }), prisma.auditLog.findMany({ where, orderBy: { createdAt: "desc" }, skip, take })]);
  const names = await userNames(rows.map((r) => r.userId));
  return {
    total,
    page,
    page_size: take,
    data: rows.map((r) => ({
      id: r.id,
      created_at: r.createdAt?.toISOString() ?? null,
      user_name: r.userId ? names.get(r.userId)?.name ?? "—" : "—",
      user_email: r.userId ? names.get(r.userId)?.email ?? "" : "",
      role: r.roleSlug,
      action: describe(r.method, r.path),
      // I1: a user-admin event says what changed, with the old and new values
      change: userAdminChange(r.metadata),
      method: r.method,
      path: r.path,
      status: Number(r.statusCode),
      ip: r.clientIp,
      device: r.userAgent ? deviceLabel(r.userAgent) : null,
    })),
  };
}

function userAdminChange(metadata: Prisma.JsonValue | null) {
  const m = metadata && typeof metadata === "object" && !Array.isArray(metadata) ? metadata : null;
  if (!m || typeof m.action !== "string" || typeof m.target !== "string") return null;
  return { action: m.action, target: m.target, old: m.old ?? null, new: m.new ?? null };
}

function deviceLabel(ua: string) {
  const os = /android/i.test(ua) ? "Android" : /iphone|ipad/i.test(ua) ? "iOS" : /windows/i.test(ua) ? "Windows" : /mac os/i.test(ua) ? "macOS" : /linux/i.test(ua) ? "Linux" : "Other";
  const br = /edg\//i.test(ua) ? "Edge" : /chrome|crios/i.test(ua) ? "Chrome" : /firefox|fxios/i.test(ua) ? "Firefox" : /safari/i.test(ua) ? "Safari" : "Browser";
  return `${br} · ${os}`;
}

/** GET admin/logins?page&from&to&failed=1&q — sign-in history */
export async function logins(user: AuthUser, q: URLSearchParams) {
  requireAdmin(user);
  const { page, take, skip } = pageOf(q.get("page"));
  const where: Prisma.LoginEventWhereInput = {};
  const from = day(q.get("from"));
  const to = day(q.get("to"), true);
  if (from || to) where.createdAt = { ...(from ? { gte: from } : {}), ...(to ? { lt: to } : {}) };
  if (q.get("failed") === "1") where.success = false;
  const term = (q.get("q") ?? "").trim().slice(0, 100);
  if (term) where.email = { contains: term.toLowerCase() };
  const since = new Date(Date.now() - 86_400_000);
  const [total, rows, failed24] = await Promise.all([
    prisma.loginEvent.count({ where }),
    prisma.loginEvent.findMany({ where, orderBy: { createdAt: "desc" }, skip, take }),
    prisma.loginEvent.count({ where: { success: false, createdAt: { gte: since } } }),
  ]);
  const names = await userNames(rows.map((r) => r.userId));
  return {
    total,
    page,
    page_size: take,
    failed_last_24h: failed24,
    data: rows.map((r) => ({
      id: r.id,
      created_at: r.createdAt.toISOString(),
      user_name: r.userId ? names.get(r.userId)?.name ?? "—" : "—",
      email: r.email ?? (r.userId ? names.get(r.userId)?.email ?? "" : ""),
      method: r.method,
      success: r.success,
      ip: r.ip,
      device: r.userAgent ? deviceLabel(r.userAgent) : null,
    })),
  };
}

/** GET admin/sessions — signed-in sessions still valid (refresh token not expired) */
export async function openSessions(user: AuthUser, q: URLSearchParams) {
  requireAdmin(user);
  const { page, take, skip } = pageOf(q.get("page"));
  const t = new Date();
  const where = { expiresAt: { gt: t } };
  const [total, rows, users, onlineNow] = await Promise.all([
    prisma.session.count({ where }),
    prisma.session.findMany({ where, orderBy: { updatedAt: "desc" }, skip, take, include: { user: { select: { name: true, email: true } } } }),
    prisma.session.groupBy({ by: ["userId"], where }).then((r) => r.length),
    prisma.visitSession.count({ where: { lastSeenAt: { gte: new Date(t.getTime() - 5 * 60_000) } } }),
  ]);
  return {
    total,
    page,
    page_size: take,
    users_signed_in: users,
    online_now: onlineNow,
    data: rows.map((r) => ({
      id: r.id,
      user_name: r.user.name,
      email: r.user.email,
      ip: r.ip,
      device: r.userAgent ? deviceLabel(r.userAgent) : null,
      last_active_at: (r.updatedAt ?? r.createdAt)?.toISOString() ?? null,
      expires_at: r.expiresAt.toISOString(),
    })),
  };
}

/** DELETE admin/sessions/:id — sign this device out (its refresh token stops working) */
export async function endSession(user: AuthUser, id: string) {
  requireAdmin(user);
  if (!/^[0-9a-f-]{36}$/i.test(id)) throw Err.notFound("session not found");
  // B1: ended, not deleted, so the device's next refresh is refused without counting as reuse
  await endSessions(prisma, { id });
  return { ok: true };
}

/** GET admin/notification-center — e-mails sent, in-app notifications, WhatsApp contacts */
export async function notificationCenter(user: AuthUser, q: URLSearchParams) {
  requireAdminOr(user, "engage"); // A82: staff / editors send messages and see what went out
  const { page, take, skip } = pageOf(q.get("page"));
  const since30 = new Date(Date.now() - 30 * 86_400_000);
  const term = (q.get("q") ?? "").trim().slice(0, 100);
  const failedOnly = q.get("failed") === "1";
  const where: Prisma.SentEmailWhereInput = {
    ...(term ? { OR: [{ toEmail: { contains: term, mode: "insensitive" } }, { subject: { contains: term, mode: "insensitive" } }] } : {}),
    ...(failedOnly ? { ok: false } : {}),
  };
  const [total, rows, emails30, emailsFailed30, inApp30, inAppUnread, byType, wa] = await Promise.all([
    prisma.sentEmail.count({ where }),
    prisma.sentEmail.findMany({ where, orderBy: { createdAt: "desc" }, skip, take }),
    prisma.sentEmail.count({ where: { createdAt: { gte: since30 } } }),
    prisma.sentEmail.count({ where: { createdAt: { gte: since30 }, ok: false } }),
    prisma.notification.count({ where: { createdAt: { gte: since30 } } }),
    prisma.notification.count({ where: { createdAt: { gte: since30 }, readAt: null } }),
    prisma.notification.groupBy({ by: ["type"], where: { createdAt: { gte: since30 } }, _count: { _all: true }, orderBy: { _count: { type: "desc" } }, take: 12 }),
    prisma.$queryRaw<{ n: number }[]>`SELECT count(*)::int AS n FROM users WHERE deleted_at IS NULL AND is_active AND whatsapp_off_at IS NULL AND (whatsapp_phone IS NOT NULL OR phone IS NOT NULL)`.catch(() => [{ n: 0 }]),
  ]);
  return {
    summary: {
      emails_30d: emails30,
      emails_failed_30d: emailsFailed30,
      in_app_30d: inApp30,
      in_app_unread_30d: inAppUnread,
      whatsapp_contacts: Number(wa[0]?.n ?? 0),
      whatsapp_sending: false,
    },
    in_app_by_type: byType.map((b) => ({ type: b.type, count: b._count._all })),
    emails: { total, page, page_size: take, data: rows.map((r) => ({ id: r.id, to: r.toEmail, subject: r.subject, ok: r.ok, created_at: r.createdAt.toISOString() })) },
  };
}

const BACKUP_REPO = () => process.env.GITHUB_BACKUP_REPO?.trim() || "laambad-platfom23/laambad-project";
const BACKUP_WORKFLOW = "nightly-backup.yml";

/**
 * A23: POST admin/backups/run {reason} — "Back up now", e.g. before fixing data by hand. Starts the same
 * GitHub Actions backup (dump + restore test + encrypted copy) through the GitHub API. Needs GITHUB_BACKUP_TOKEN
 * (a fine-grained token for the repository with Actions: read and write). At most one request every 10 minutes.
 */
export async function requestBackup(user: AuthUser, input: { reason?: unknown }) {
  requireAdmin(user);
  const reason = String(input.reason ?? "").trim().slice(0, 300);
  if (reason.length < 3) throw Err.invalidInput("write why you take this backup (e.g. before fixing payments)");
  const token = process.env.GITHUB_BACKUP_TOKEN?.trim();
  if (!token) {
    throw new ApiError(503, "backup_not_configured", "Manual backup is not switched on yet: add GITHUB_BACKUP_TOKEN in Vercel (see docs/BACKUPS.md).");
  }
  const recent = await prisma.backupRun.findFirst({
    where: { OR: [{ status: "running" }, { trigger: "manual" }], startedAt: { gte: new Date(Date.now() - 10 * 60_000) } },
    select: { id: true },
  });
  if (recent) throw Err.conflict("backup_running", "A backup started less than 10 minutes ago — wait for it to finish.");
  const me = await prisma.user.findFirst({ where: { id: user.user_id }, select: { email: true } });
  const res = await fetch(`https://api.github.com/repos/${BACKUP_REPO()}/actions/workflows/${BACKUP_WORKFLOW}/dispatches`, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${token}`,
      Accept: "application/vnd.github+json",
      "X-GitHub-Api-Version": "2022-11-28",
      "Content-Type": "application/json",
      "User-Agent": "laambad-backups",
    },
    body: JSON.stringify({ ref: "main", inputs: { reason, requested_by: me?.email ?? user.user_id } }),
    cache: "no-store",
  });
  if (res.status !== 204) {
    const msg = (await res.text().catch(() => "")).slice(0, 200);
    console.error(`[backup] dispatch failed ${res.status}: ${msg}`);
    throw new ApiError(502, "backup_start_failed", res.status === 404 ? "The backup job was not found on GitHub (is .github/workflows/nightly-backup.yml pushed?)." : "GitHub did not start the backup — try again.");
  }
  return { ok: true, message: "Backup started — it appears below in a minute and takes about 5–10 minutes." };
}

/** GET admin/backups — the nightly backup runs (written by the GitHub Actions job) */
export async function backups(user: AuthUser) {
  requireAdmin(user);
  const rows = await prisma.backupRun.findMany({ orderBy: { startedAt: "desc" }, take: 30 });
  const lastOk = rows.find((r) => r.status === "ok");
  return {
    manual_available: !!process.env.GITHUB_BACKUP_TOKEN?.trim(),
    configured: rows.length > 0,
    last_ok_at: lastOk?.finishedAt?.toISOString() ?? null,
    hours_since_last_ok: lastOk?.finishedAt ? Math.round((Date.now() - lastOk.finishedAt.getTime()) / 3_600_000) : null,
    data: rows.map((r) => ({
      id: r.id,
      started_at: r.startedAt.toISOString(),
      finished_at: r.finishedAt?.toISOString() ?? null,
      status: r.status,
      size_bytes: r.sizeBytes == null ? null : Number(r.sizeBytes),
      tables: r.tables,
      restore_ok: r.restoreOk,
      restore_note: r.restoreNote,
      artifact: r.artifact,
      run_url: r.runUrl,
      trigger: r.trigger,
      note: r.note,
      requested_by: r.requestedBy,
    })),
  };
}
