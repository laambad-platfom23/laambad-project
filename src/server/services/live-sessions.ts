/**
 * A5 — Live sessions (Google Meet): the course instructor (or an admin) schedules a session; with a
 * connected Google account the Meet link is created automatically in their Google Calendar.
 * Only members of the course (students with access, the instructor, admins) see the Meet link.
 */
import { prisma, newId, now } from "@/lib/db";
import { fanOut } from "@/server/channels";
import { ApiError, Err } from "@/lib/api/errors";
import { isContentAdmin, type AuthUser } from "@/lib/auth/request";
import { findBestEnrollment, hasCourseAccess } from "@/server/enrollment-status";
import { assertUuid, isUuid } from "@/lib/uuid";
import { decodeHtmlEntities } from "@/lib/html-entities";
import { normalizeMeetUrl } from "@/lib/meet-url";
import { channelOn } from "@/server/notification-rules";
import { userPhotoUrl } from "@/server/legacy-uploads";
import * as google from "@/server/google";

async function courseOf(courseId: string) {
  assertUuid(courseId, "course not found");
  const c = await prisma.course.findFirst({ where: { id: courseId, deletedAt: null }, select: { id: true, title: true, slug: true, instructorId: true } });
  if (!c) throw Err.notFound("course not found");
  return c;
}
const isStaff = (user: AuthUser, c: { instructorId: string }) => isContentAdmin(user) || c.instructorId === user.user_id;

async function requireMember(user: AuthUser, c: { id: string; instructorId: string }) {
  if (isStaff(user, c)) return true;
  const e = await findBestEnrollment(user.user_id, c.id);
  if (!e || !hasCourseAccess(e)) throw Err.forbidden();
  return false;
}

type Row = NonNullable<Awaited<ReturnType<typeof prisma.liveSession.findFirst>>>;
function view(s: Row, staff: boolean, course?: { title: string; slug: string }) {
  const end = new Date(s.startsAt.getTime() + s.durationMin * 60_000);
  const t = Date.now();
  // open from 15 minutes before the start until the end — or until the instructor pressed "End session"
  const joinable = s.status === "scheduled" && !s.endedAt && t >= s.startsAt.getTime() - 15 * 60_000 && t <= end.getTime();
  return {
    id: s.id,
    course_id: s.courseId,
    ...(course ? { course_title: decodeHtmlEntities(course.title), course_slug: course.slug } : {}),
    title: s.title,
    description: s.description,
    starts_at: s.startsAt.toISOString(),
    ends_at: end.toISOString(),
    duration_min: s.durationMin,
    status: s.status,
    is_live: joinable,
    // A19: "live now" from the start time (the session turns active on its own), "ended" after the end / End session
    phase: s.status === "cancelled" ? "cancelled" : s.endedAt || t > end.getTime() ? "ended" : t >= s.startsAt.getTime() ? "live" : "upcoming",
    is_past: t > end.getTime() || !!s.endedAt,
    series_id: s.seriesId ?? null,
    started_at: s.startedAt?.toISOString() ?? null,
    ended_at: s.endedAt?.toISOString() ?? null,
    // students get the link from 15 minutes before the start until the end; staff always
    meet_url: staff || joinable ? s.meetUrl : null,
    has_link: !!s.meetUrl,
    google_event: !!s.googleEventId,
  };
}

export async function listForCourse(user: AuthUser, courseId: string) {
  const c = await courseOf(courseId);
  const staff = await requireMember(user, c);
  const rows = await prisma.liveSession.findMany({
    where: { courseId: c.id, status: { not: "cancelled" }, startsAt: { gte: new Date(Date.now() - 30 * 86_400_000) } },
    orderBy: { startsAt: "asc" },
    take: 100,
  });
  return { is_staff: staff, data: rows.map((r) => view(r, staff)) };
}

/** Upcoming sessions of every course the user belongs to (student dashboard / instructor). */
export async function myUpcoming(user: AuthUser) {
  const since = new Date(Date.now() - 3 * 3_600_000);
  let courseIds: string[];
  if (isContentAdmin(user)) courseIds = [];
  else if (user.role === "instructor")
    courseIds = (await prisma.course.findMany({ where: { instructorId: user.user_id, deletedAt: null }, select: { id: true } })).map((c) => c.id);
  else {
    const rows = await prisma.enrollment.findMany({
      where: { userId: user.user_id, deletedAt: null },
      select: { courseId: true, status: true, paymentStatus: true, completedAt: true },
    });
    courseIds = [...new Set(rows.filter((r) => hasCourseAccess(r)).map((r) => r.courseId))];
  }
  const rows = await prisma.liveSession.findMany({
    where: { status: "scheduled", startsAt: { gte: since }, ...(isContentAdmin(user) ? {} : { courseId: { in: courseIds } }) },
    orderBy: { startsAt: "asc" },
    take: 50,
    include: { course: { select: { title: true, slug: true, instructorId: true } } },
  });
  return rows
    .map((r) => view(r, isStaff(user, r.course), r.course))
    .filter((s) => !s.is_past);
}

type Input = { title?: string; description?: string | null; starts_at?: string; duration_min?: number; meet_url?: string | null; repeat_weeks?: number };

function clean(input: Input, partial: boolean) {
  const out: { title?: string; description?: string | null; startsAt?: Date; durationMin?: number; meetUrl?: string | null } = {};
  if (input.title !== undefined || !partial) {
    const t = String(input.title ?? "").trim().slice(0, 255);
    if (!t) throw Err.invalidInput("title is required");
    out.title = t;
  }
  if (input.description !== undefined) out.description = input.description ? String(input.description).slice(0, 5000) : null;
  if (input.starts_at !== undefined || !partial) {
    const d = new Date(String(input.starts_at ?? ""));
    if (Number.isNaN(d.getTime())) throw Err.invalidInput("invalid start time");
    if (!partial && d.getTime() < Date.now() - 5 * 60_000) throw Err.invalidInput("the start time is in the past");
    out.startsAt = d;
  }
  if (input.duration_min !== undefined || !partial) {
    const m = Math.round(Number(input.duration_min ?? 60));
    if (!Number.isFinite(m) || m < 10 || m > 480) throw Err.invalidInput("duration must be 10–480 minutes");
    out.durationMin = m;
  }
  if (input.meet_url !== undefined) {
    const raw = String(input.meet_url ?? "").trim();
    const u = normalizeMeetUrl(raw);
    if (raw && !u) throw Err.invalidInput("paste a Google Meet link (https://meet.google.com/…)");
    out.meetUrl = u;
  }
  return out;
}

async function googleToken(userId: string) {
  const g = await prisma.googleConnection.findUnique({ where: { userId } });
  if (!g || !google.isGoogleConfigured()) return null;
  return google.accessToken(g.refreshTokenEnc);
}

export async function create(user: AuthUser, courseId: string, input: Input) {
  const weeks = Math.max(1, Math.min(12, Math.round(Number(input.repeat_weeks ?? 1)) || 1));
  if (weeks === 1) return createOne(user, courseId, input, null);
  // A19: a weekly series — one session per week at the same time, each with its own Meet link
  const first = new Date(String(input.starts_at ?? ""));
  if (Number.isNaN(first.getTime())) throw Err.invalidInput("invalid start time");
  const seriesId = newId();
  const created = [];
  for (let i = 0; i < weeks; i++) {
    const startsAt = new Date(first.getTime() + i * 7 * 86_400_000);
    created.push(await createOne(user, courseId, { ...input, starts_at: startsAt.toISOString() }, seriesId, i > 0));
  }
  return { ...created[0], series: { id: seriesId, count: created.length } };
}

async function createOne(user: AuthUser, courseId: string, input: Input, seriesId: string | null, quiet = false) {
  const c = await courseOf(courseId);
  if (!isStaff(user, c)) throw Err.forbidden();
  const data = clean(input, false);
  let meetUrl = data.meetUrl ?? null;
  let eventId: string | null = null;
  // the Meet link is created in the course instructor's Google Calendar (an admin scheduling uses their own)
  const token = await googleToken(user.user_id);
  if (token) {
    const ev = await google.createMeetEvent(token, { title: `${data.title} — ${decodeHtmlEntities(c.title)}`, description: data.description, startsAt: data.startsAt!, durationMin: data.durationMin! });
    meetUrl = ev.meetUrl ?? meetUrl;
    eventId = ev.eventId;
  }
  if (!meetUrl) {
    throw new ApiError(409, "google_not_connected", "Connect your Google account (or paste a Meet link) to create the session.");
  }
  const t = now();
  const row = await prisma.liveSession.create({
    data: {
      id: newId(),
      courseId: c.id,
      instructorId: user.user_id,
      title: data.title!,
      description: data.description ?? null,
      startsAt: data.startsAt!,
      durationMin: data.durationMin!,
      meetUrl,
      googleEventId: eventId,
      seriesId,
      createdAt: t,
      updatedAt: t,
    },
  });
  // a series is announced once (its first session)
  if (!quiet) await announce(c, row, "scheduled");
  return view(row, true);
}

// ───────────────────────── A19: attendance and report ─────────────────────────

/**
 * POST live-sessions/:id/join — the "Join" button: records the attendance of a student (first / last join,
 * how many times), or marks the real start when the course staff opens it; then gives the Meet link.
 */
export async function join(user: AuthUser, id: string) {
  assertUuid(id, "session not found");
  const s = await prisma.liveSession.findFirst({ where: { id }, include: { course: { select: { id: true, title: true, slug: true, instructorId: true } } } });
  if (!s || s.status === "cancelled") throw Err.notFound("session not found");
  const staff = await requireMember(user, s.course);
  const v = view(s, staff);
  const t = now();
  if (staff) {
    if (!s.startedAt && t.getTime() >= s.startsAt.getTime() - 30 * 60_000 && !s.endedAt) {
      await prisma.liveSession.update({ where: { id }, data: { startedAt: t, updatedAt: t } });
    }
    return { meet_url: s.meetUrl };
  }
  if (!v.is_live) throw new ApiError(409, "not_open", v.is_past ? "This session has ended." : "The session opens 15 minutes before it starts.");
  await prisma.liveSessionAttendance.upsert({
    where: { sessionId_userId: { sessionId: id, userId: user.user_id } },
    create: { sessionId: id, userId: user.user_id, firstJoinedAt: t, lastJoinedAt: t, joins: 1 },
    update: { lastJoinedAt: t, joins: { increment: 1 } },
  });
  return { meet_url: s.meetUrl };
}

/** POST live-sessions/:id/end — the instructor ends the session now (students can no longer join). */
export async function end(user: AuthUser, id: string) {
  assertUuid(id, "session not found");
  const s = await prisma.liveSession.findFirst({ where: { id }, include: { course: { select: { id: true, instructorId: true } } } });
  if (!s || s.status === "cancelled") throw Err.notFound("session not found");
  if (!isStaff(user, s.course)) throw Err.forbidden();
  const t = now();
  const row = await prisma.liveSession.update({
    where: { id },
    data: { endedAt: s.endedAt ?? t, startedAt: s.startedAt ?? (s.startsAt < t ? s.startsAt : t), updatedAt: t },
  });
  return view(row, true);
}

/** GET live-sessions/:id/report — who joined, how many of the class, how long it really ran (staff only). */
export async function report(user: AuthUser, id: string) {
  assertUuid(id, "session not found");
  const s = await prisma.liveSession.findFirst({ where: { id }, include: { course: { select: { id: true, title: true, slug: true, instructorId: true } } } });
  if (!s) throw Err.notFound("session not found");
  if (!isStaff(user, s.course)) throw Err.forbidden();
  const [attendance, enrolled] = await Promise.all([
    prisma.liveSessionAttendance.findMany({ where: { sessionId: id }, orderBy: { firstJoinedAt: "asc" } }),
    prisma.enrollment.findMany({
      where: { courseId: s.courseId, deletedAt: null },
      select: { userId: true, status: true, paymentStatus: true, completedAt: true },
    }),
  ]);
  const classIds = [...new Set(enrolled.filter((e) => hasCourseAccess(e)).map((e) => e.userId))];
  const people = attendance.length
    ? await prisma.user.findMany({ where: { id: { in: attendance.map((a) => a.userId) } }, select: { id: true, name: true, email: true, avatarUrl: true } })
    : [];
  const byId = new Map(people.map((p) => [p.id, p]));
  const plannedEnd = new Date(s.startsAt.getTime() + s.durationMin * 60_000);
  const realStart = s.startedAt ?? (attendance[0]?.firstJoinedAt ?? null);
  const realEnd = s.endedAt ?? (Date.now() > plannedEnd.getTime() ? plannedEnd : null);
  return {
    session: view(s, true, s.course),
    class_size: classIds.length,
    attended: attendance.length,
    attendance_rate: classIds.length ? Math.round((attendance.length / classIds.length) * 100) : 0,
    planned_minutes: s.durationMin,
    actual_minutes: realStart && realEnd ? Math.max(0, Math.round((realEnd.getTime() - realStart.getTime()) / 60_000)) : null,
    started_at: realStart?.toISOString() ?? null,
    ended_at: realEnd?.toISOString() ?? null,
    attendees: attendance.map((a) => {
      const p = byId.get(a.userId);
      return {
        name: p?.name ?? "—",
        email: p?.email ?? null,
        avatar_url: p ? userPhotoUrl(p.id, p.avatarUrl) : null,
        first_joined_at: a.firstJoinedAt.toISOString(),
        last_joined_at: a.lastJoinedAt.toISOString(),
        joins: a.joins,
        late_minutes: Math.max(0, Math.round((a.firstJoinedAt.getTime() - s.startsAt.getTime()) / 60_000)),
      };
    }),
  };
}

/** GET staff/live-report?course= — every past session of my courses with its attendance (admins: all). */
export async function staffReport(user: AuthUser, opts: { course?: string | null }) {
  if (!isContentAdmin(user) && user.role !== "instructor") throw Err.forbidden();
  const courseFilter = opts.course && /^[0-9a-f-]{36}$/i.test(opts.course) ? opts.course : null;
  const sessions = await prisma.liveSession.findMany({
    where: {
      status: { not: "cancelled" },
      startsAt: { lte: new Date() },
      course: { deletedAt: null, ...(isContentAdmin(user) ? {} : { instructorId: user.user_id }) },
      ...(courseFilter ? { courseId: courseFilter } : {}),
    },
    orderBy: { startsAt: "desc" },
    take: 60,
    include: { course: { select: { id: true, title: true, slug: true, instructorId: true } } },
  });
  const ids = sessions.map((s) => s.id);
  const counts = ids.length
    ? await prisma.liveSessionAttendance.groupBy({ by: ["sessionId"], where: { sessionId: { in: ids } }, _count: { _all: true } })
    : [];
  const byId = new Map(counts.map((c) => [c.sessionId, c._count._all]));
  const courseIds = [...new Set(sessions.map((s) => s.courseId))];
  const enrolled = courseIds.length
    ? await prisma.enrollment.findMany({ where: { courseId: { in: courseIds }, deletedAt: null }, select: { courseId: true, userId: true, status: true, paymentStatus: true, completedAt: true } })
    : [];
  const classSize = new Map<string, Set<string>>();
  for (const e of enrolled) {
    if (!hasCourseAccess(e)) continue;
    if (!classSize.has(e.courseId)) classSize.set(e.courseId, new Set());
    classSize.get(e.courseId)!.add(e.userId);
  }
  const rows = sessions.map((s) => {
    const size = classSize.get(s.courseId)?.size ?? 0;
    const att = byId.get(s.id) ?? 0;
    const realMin = s.startedAt && s.endedAt ? Math.round((s.endedAt.getTime() - s.startedAt.getTime()) / 60_000) : null;
    return { ...view(s, true, s.course), class_size: size, attended: att, attendance_rate: size ? Math.round((att / size) * 100) : 0, actual_minutes: realMin };
  });
  const total = rows.reduce((n, r) => n + r.attended, 0);
  return {
    sessions: rows.length,
    average_attendance: rows.length ? Math.round(rows.reduce((n, r) => n + r.attendance_rate, 0) / rows.length) : 0,
    total_joins: total,
    data: rows,
  };
}

export async function update(user: AuthUser, id: string, input: Input) {
  assertUuid(id, "session not found");
  const s = await prisma.liveSession.findFirst({ where: { id }, include: { course: { select: { id: true, title: true, slug: true, instructorId: true } } } });
  if (!s || s.status === "cancelled") throw Err.notFound("session not found");
  if (!isStaff(user, s.course)) throw Err.forbidden();
  const data = clean(input, true);
  const next = { title: data.title ?? s.title, description: data.description !== undefined ? data.description : s.description, startsAt: data.startsAt ?? s.startsAt, durationMin: data.durationMin ?? s.durationMin };
  if (s.googleEventId) {
    const token = await googleToken(s.instructorId);
    if (token) await google.updateMeetEvent(token, s.googleEventId, { ...next, title: `${next.title} — ${decodeHtmlEntities(s.course.title)}` });
  }
  const row = await prisma.liveSession.update({
    where: { id },
    data: { ...next, ...(data.meetUrl !== undefined ? { meetUrl: data.meetUrl } : {}), updatedAt: now() },
  });
  if (data.startsAt && data.startsAt.getTime() !== s.startsAt.getTime()) await announce(s.course, row, "moved");
  return view(row, true);
}

export async function cancel(user: AuthUser, id: string) {
  assertUuid(id, "session not found");
  const s = await prisma.liveSession.findFirst({ where: { id }, include: { course: { select: { id: true, title: true, slug: true, instructorId: true } } } });
  if (!s || s.status === "cancelled") throw Err.notFound("session not found");
  if (!isStaff(user, s.course)) throw Err.forbidden();
  if (s.googleEventId) {
    const token = await googleToken(s.instructorId).catch(() => null);
    if (token) await google.deleteMeetEvent(token, s.googleEventId);
  }
  const row = await prisma.liveSession.update({ where: { id }, data: { status: "cancelled", updatedAt: now() } });
  await announce(s.course, row, "cancelled");
  return { ok: true };
}

/** In-app notice to every student of the course (no mass e-mail: quota). */
async function announce(c: { id: string; title: string; slug: string }, s: Row, what: "scheduled" | "moved" | "cancelled") {
  const students = await prisma.enrollment.findMany({
    where: { courseId: c.id, deletedAt: null, status: { in: ["active", "completed"] } },
    select: { userId: true, status: true, paymentStatus: true, completedAt: true },
    distinct: ["userId"],
  });
  const ids = students.filter((e) => hasCourseAccess(e)).map((e) => e.userId);
  if (!ids.length) return;
  const when = s.startsAt.toLocaleString("en-GB", { timeZone: "Africa/Mogadishu", dateStyle: "medium", timeStyle: "short" });
  const title =
    what === "cancelled" ? `Live session cancelled: ${s.title}` : what === "moved" ? `Live session moved: ${s.title}` : `Live session: ${s.title}`;
  // A25: WhatsApp + browser push; A38: + e-mail (each channel has its own on/off rule)
  fanOut(ids, { kind: "live_session", ref: `${s.id}:${what}:${s.startsAt.getTime()}`, title, body: `${decodeHtmlEntities(c.title)} — ${when} (Mogadishu time)`, link: "/dashboard/live-sessions", email: true });
  if (!(await channelOn("live_session", "in_app"))) return;
  const t = now();
  for (let i = 0; i < ids.length; i += 500) {
    await prisma.notification.createMany({
      data: ids.slice(i, i + 500).map((userId) => ({
        id: newId(),
        userId,
        type: "live_session",
        title: title.slice(0, 512),
        body: `${decodeHtmlEntities(c.title)} — ${when} (Mogadishu time)`,
        meta: { link: `/dashboard/live-sessions`, session_id: s.id },
        createdAt: t,
        updatedAt: t,
      })),
    });
  }
}

// ── Google connection ──
export async function googleStatus(user: AuthUser) {
  const g = await prisma.googleConnection.findUnique({ where: { userId: user.user_id }, select: { googleEmail: true, connectedAt: true } });
  return { configured: google.isGoogleConfigured(), connected: !!g, email: g?.googleEmail ?? null, connected_at: g?.connectedAt.toISOString() ?? null };
}
export function googleConnectUrl(user: AuthUser, nonce: string) {
  if (!isContentAdmin(user) && user.role !== "instructor") throw Err.forbidden();
  return { url: google.authUrl(user.user_id, nonce) };
}
export async function googleCallback(code: string, state: string, nonce: string | null) {
  const userId = google.readState(state, nonce);
  if (!userId || !isUuid(userId)) throw new ApiError(400, "google_state", "This Google sign-in link expired. Please try again.");
  const r = await google.exchangeCode(code);
  if (!google.grantsCalendar(r.scope)) {
    // signed in but the Calendar box was left unticked: nothing could be scheduled with this token
    await google.revokeToken(r.refreshToken);
    throw new ApiError(400, "google_no_calendar", "Google Calendar was not allowed. Connect again and tick the Google Calendar box.");
  }
  const t = now();
  await prisma.googleConnection.upsert({
    where: { userId },
    create: { userId, googleEmail: r.email, refreshTokenEnc: google.encrypt(r.refreshToken), scope: r.scope, connectedAt: t, updatedAt: t },
    update: { googleEmail: r.email, refreshTokenEnc: google.encrypt(r.refreshToken), scope: r.scope, connectedAt: t, updatedAt: t },
  });
}
export async function googleDisconnect(user: AuthUser) {
  const g = await prisma.googleConnection.findUnique({ where: { userId: user.user_id } });
  if (g) {
    await google.revoke(g.refreshTokenEnc);
    await prisma.googleConnection.delete({ where: { userId: user.user_id } });
  }
  return { ok: true };
}
