/**
 * Group discussion (A2, chat layout A3): one "class room" per course. Members = students with access to
 * the course, the course instructor and admins. Messages are plain text (rendered as text, never as
 * HTML) and may carry one image uploaded through the room (A3: course_discussion_messages.image_url).
 */
import { prisma, newId, now } from "@/lib/db";
import { fanOut } from "@/server/channels";
import { ApiError, Err } from "@/lib/api/errors";
import type { AuthUser } from "@/lib/auth/request";
import { findBestEnrollment, hasCourseAccess } from "@/server/enrollment-status";
import { userPhotoUrl } from "@/server/legacy-uploads";
import { decodeHtmlEntities } from "@/lib/html-entities";
import { assertUuid, isUuid } from "@/lib/uuid";
import { savePublicUpload } from "@/lib/local-storage";
import { notify, siteUrl } from "@/server/notify";
import { activeCounts, activeInCourse } from "@/server/services/presence";
import { channelOn } from "@/server/notification-rules";
import { noticeMail, sendEmailBatch } from "@/server/email";

const MAX_BODY = 2000;
const PAGE = 60;
/** A13: a member counts as "online" while their open chat checked in during the last 30 s (it polls every 8 s) */
const ONLINE_MS = 30_000;
const MAX_IMAGE_BYTES = 4 * 1024 * 1024; // Vercel functions accept ~4.5 MB request bodies; the browser shrinks photos first
const IMAGE_PATH = /^\/uploads\/discussion\/[0-9a-f-]{36}\.(jpg|png|webp|gif)$/;
// A19 voice messages: at most 3 minutes, ~3 MB
const AUDIO_PATH = /^\/uploads\/discussion\/[0-9a-f-]{36}\.(webm|ogg|m4a|mp3)$/;
const MAX_AUDIO_BYTES = 3 * 1024 * 1024;
const MAX_AUDIO_SECONDS = 180;

async function courseForRoom(courseIdOrSlug: string) {
  const course = await prisma.course.findFirst({
    where: { deletedAt: null, ...(isUuid(courseIdOrSlug) ? { id: courseIdOrSlug } : { slug: courseIdOrSlug }) },
    select: { id: true, slug: true, title: true, instructorId: true },
  });
  if (!course) throw Err.notFound("course not found");
  return course;
}

/** Throws 403 unless the user belongs to the course's class. Returns whether they moderate it. */
async function requireMember(user: AuthUser, course: { id: string; instructorId: string }) {
  if (user.role === "admin") return { moderator: true };
  if (course.instructorId === user.user_id) return { moderator: true };
  const e = await findBestEnrollment(user.user_id, course.id);
  if (!e || !hasCourseAccess(e)) throw Err.forbidden();
  return { moderator: false };
}

const AUTHOR = { select: { id: true, name: true, avatarUrl: true, role: { select: { slug: true } } } } as const;
const SELECT = {
  id: true,
  parentId: true,
  body: true,
  imageUrl: true,
  audioUrl: true,
  audioSeconds: true,
  isPinned: true,
  createdAt: true,
  userId: true,
  deletedAt: true,
  user: AUTHOR,
  parent: { select: { id: true, body: true, imageUrl: true, audioUrl: true, deletedAt: true, user: { select: { id: true, name: true } } } },
} as const;

type Row = {
  id: string;
  parentId: string | null;
  body: string;
  imageUrl: string | null;
  audioUrl: string | null;
  audioSeconds: number | null;
  isPinned: boolean;
  createdAt: Date;
  userId: string;
  deletedAt: Date | null;
  user: { id: string; name: string; avatarUrl: string | null; role: { slug: string } };
  parent: { id: string; body: string; imageUrl: string | null; audioUrl?: string | null; deletedAt: Date | null; user: { id: string; name: string } } | null;
};

function view(m: Row, me: AuthUser, moderator: boolean, instructorId: string) {
  const deleted = !!m.deletedAt;
  const role = m.user.role.slug;
  return {
    id: m.id,
    body: deleted ? "" : m.body,
    image_url: deleted ? null : m.imageUrl,
    audio_url: deleted ? null : m.audioUrl,
    audio_seconds: deleted ? null : m.audioSeconds,
    deleted,
    is_pinned: !deleted && m.isPinned,
    created_at: m.createdAt.toISOString(),
    mine: m.userId === me.user_id,
    author: {
      id: m.user.id,
      name: m.user.name,
      avatar_url: userPhotoUrl(m.user.id, m.user.avatarUrl),
      badge: m.user.id === instructorId ? "Instructor" : role === "admin" ? "Admin" : null,
    },
    reply_to: m.parent
      ? {
          id: m.parent.id,
          author_name: m.parent.user.name,
          mine: m.parent.user.id === me.user_id,
          body: m.parent.deletedAt ? "" : m.parent.body.slice(0, 160),
          has_image: !m.parent.deletedAt && !!m.parent.imageUrl,
          has_audio: !m.parent.deletedAt && !!m.parent.audioUrl,
          deleted: !!m.parent.deletedAt,
        }
      : null,
    can_delete: !deleted && (moderator || m.userId === me.user_id),
  };
}

// ───────────── A13: presence ("online") and "seen" ─────────────

/** The member's chat is open: they are online now, and every message up to `readUpTo` has been seen. */
async function touchPresence(courseId: string, userId: string, readUpTo: Date | null) {
  await prisma.$executeRaw`
    INSERT INTO discussion_presence (course_id, user_id, last_seen_at, last_read_at)
    VALUES (${courseId}::uuid, ${userId}::uuid, now(), ${readUpTo}::timestamptz)
    ON CONFLICT (course_id, user_id) DO UPDATE
      SET last_seen_at = now(),
          last_read_at = GREATEST(discussion_presence.last_read_at, EXCLUDED.last_read_at)`;
}

type Person = { id: string; name: string; avatar_url: string | null; badge: "Instructor" | "Admin" | null; me: boolean };

async function people(ids: string[], me: AuthUser, instructorId: string): Promise<Map<string, Person>> {
  if (!ids.length) return new Map();
  const users = await prisma.user.findMany({
    where: { id: { in: ids } },
    select: { id: true, name: true, avatarUrl: true, role: { select: { slug: true } } },
  });
  return new Map(
    users.map((u) => [
      u.id,
      {
        id: u.id,
        name: u.name,
        avatar_url: userPhotoUrl(u.id, u.avatarUrl),
        badge: u.id === instructorId ? "Instructor" : u.role.slug === "admin" ? "Admin" : null,
        me: u.id === me.user_id,
      },
    ])
  );
}

/**
 * The room as a chat: oldest → newest.
 *  - default: the newest 60 messages;
 *  - before=<ISO time>: the 60 messages before that time (scrolling up);
 *  - around=<message id>: the messages around one message (jump to a search result / quoted message).
 */
export async function listMessages(
  user: AuthUser,
  courseIdOrSlug: string,
  opts: { before?: string | null; around?: string | null } = {}
) {
  const course = await courseForRoom(courseIdOrSlug);
  const { moderator } = await requireMember(user, course);

  let rows: Row[];
  let hasMoreBefore: boolean;
  if (opts.around) {
    const target = await prisma.courseDiscussionMessage.findFirst({
      where: { id: assertUuid(opts.around, "message not found"), courseId: course.id },
      select: { createdAt: true },
    });
    if (!target) throw Err.notFound("message not found");
    const [older, newer] = await Promise.all([
      prisma.courseDiscussionMessage.findMany({
        where: { courseId: course.id, createdAt: { lte: target.createdAt } },
        orderBy: { createdAt: "desc" },
        take: PAGE / 2 + 1,
        select: SELECT,
      }),
      prisma.courseDiscussionMessage.findMany({
        where: { courseId: course.id, createdAt: { gt: target.createdAt } },
        orderBy: { createdAt: "asc" },
        take: PAGE / 2,
        select: SELECT,
      }),
    ]);
    hasMoreBefore = older.length > PAGE / 2;
    rows = [...older.slice(0, PAGE / 2).reverse(), ...newer];
  } else {
    const before = opts.before ? new Date(opts.before) : null;
    const desc = await prisma.courseDiscussionMessage.findMany({
      where: { courseId: course.id, ...(before && !Number.isNaN(before.getTime()) ? { createdAt: { lt: before } } : {}) },
      orderBy: { createdAt: "desc" },
      take: PAGE + 1,
      select: SELECT,
    });
    hasMoreBefore = desc.length > PAGE;
    rows = desc.slice(0, PAGE).reverse();
  }

  // A13: the chat checking for new messages = the member is here and has seen everything up to the newest one
  const latestCall = !opts.around && !opts.before;
  if (latestCall) await touchPresence(course.id, user.user_id, rows.length ? rows[rows.length - 1].createdAt : null);

  const [members, pinned, presence] = await Promise.all([
    prisma.enrollment.findMany({
      where: { courseId: course.id, deletedAt: null, status: { in: ["active", "completed"] } },
      select: { userId: true },
      distinct: ["userId"],
    }),
    prisma.courseDiscussionMessage.findMany({
      where: { courseId: course.id, isPinned: true, deletedAt: null },
      orderBy: { createdAt: "desc" },
      take: 5,
      select: SELECT,
    }),
    prisma.discussionPresence.findMany({
      where: { courseId: course.id },
      select: { userId: true, lastSeenAt: true, lastReadAt: true },
    }),
  ]);

  // online now: members with the chat open, and (A15) members active anywhere on Laambad — newest first
  const since = Date.now() - ONLINE_MS;
  const inChat = presence.filter((x) => x.lastSeenAt.getTime() >= since);
  const placeOf = new Map<string, string>(inChat.map((x) => [x.userId, "chat"]));
  const seenAt = new Map<string, number>(inChat.map((x) => [x.userId, x.lastSeenAt.getTime()]));
  for (const a of await activeInCourse(course.id, course.instructorId)) {
    if (!placeOf.has(a.user_id)) placeOf.set(a.user_id, a.place ?? "dashboard");
    seenAt.set(a.user_id, Math.max(seenAt.get(a.user_id) ?? 0, new Date(a.last_seen_at).getTime()));
  }
  const online = [...placeOf.keys()]
    .map((userId) => ({ userId, place: placeOf.get(userId)!, at: seenAt.get(userId) ?? 0 }))
    // the chat first, then the most recent
    .sort((a, b) => Number(b.place === "chat") - Number(a.place === "chat") || b.at - a.at);
  // seen: a member (not the author) whose chat has shown everything up to the message's time
  const seenBy = (m: { userId: string; createdAt: Date }) =>
    presence.filter((x) => x.userId !== m.userId && x.lastReadAt && x.lastReadAt.getTime() >= m.createdAt.getTime());
  const lastMine = [...rows].reverse().find((m) => m.userId === user.user_id && !m.deletedAt) ?? null;
  const lastMineSeen = lastMine ? seenBy(lastMine).sort((a, b) => (a.lastReadAt?.getTime() ?? 0) - (b.lastReadAt?.getTime() ?? 0)) : [];
  const who = await people(
    [...new Set([...online.slice(0, 50).map((x) => x.userId), ...lastMineSeen.slice(0, 30).map((x) => x.userId)])],
    user,
    course.instructorId
  );

  return {
    course: { id: course.id, slug: course.slug, title: decodeHtmlEntities(course.title) },
    member_count: members.length,
    is_moderator: moderator,
    online: {
      count: online.length,
      people: online
        .slice(0, 50)
        .map((x) => {
          const person = who.get(x.userId);
          return person ? { ...person, place: x.place } : null;
        })
        .filter((x): x is Person & { place: string } => !!x),
    },
    seen_by: lastMine
      ? {
          message_id: lastMine.id,
          count: lastMineSeen.length,
          people: lastMineSeen
            .slice(0, 30)
            .map((x) => who.get(x.userId))
            .filter((x): x is Person => !!x),
        }
      : null,
    pinned: pinned.map((m) => view(m, user, moderator, course.instructorId)),
    data: rows.map((m) => ({
      ...view(m, user, moderator, course.instructorId),
      // my messages: how many members have seen it
      ...(m.userId === user.user_id && !m.deletedAt ? { seen_count: seenBy(m).length } : {}),
    })),
    has_more_before: hasMoreBefore,
  };
}

/** Search the room's messages (newest first). */
export async function searchMessages(user: AuthUser, courseIdOrSlug: string, q: string) {
  const course = await courseForRoom(courseIdOrSlug);
  const { moderator } = await requireMember(user, course);
  const term = q.trim().slice(0, 100);
  if (term.length < 2) return { q: term, data: [] };
  const rows = await prisma.courseDiscussionMessage.findMany({
    where: {
      courseId: course.id,
      deletedAt: null,
      OR: [{ body: { contains: term, mode: "insensitive" } }, { user: { name: { contains: term, mode: "insensitive" } } }],
    },
    orderBy: { createdAt: "desc" },
    take: 50,
    select: SELECT,
  });
  return { q: term, data: rows.map((m) => view(m, user, moderator, course.instructorId)) };
}

function imageKind(b: Uint8Array): { ext: "jpg" | "png" | "gif" | "webp"; type: string } | null {
  if (b[0] === 0xff && b[1] === 0xd8 && b[2] === 0xff) return { ext: "jpg", type: "image/jpeg" };
  if (b[0] === 0x89 && b[1] === 0x50 && b[2] === 0x4e && b[3] === 0x47) return { ext: "png", type: "image/png" };
  if (b[0] === 0x47 && b[1] === 0x49 && b[2] === 0x46 && b[3] === 0x38) return { ext: "gif", type: "image/gif" };
  if (b[0] === 0x52 && b[1] === 0x49 && b[2] === 0x46 && b[3] === 0x46 && b[8] === 0x57 && b[9] === 0x45 && b[10] === 0x42 && b[11] === 0x50) {
    return { ext: "webp", type: "image/webp" };
  }
  return null;
}

/** A19: the audio type from the file's bytes (WebM/Opus from Chrome & Android, MP4/AAC from iPhone, Ogg, MP3). */
function audioKind(b: Uint8Array): { ext: "webm" | "ogg" | "m4a" | "mp3"; type: string } | null {
  if (b[0] === 0x1a && b[1] === 0x45 && b[2] === 0xdf && b[3] === 0xa3) return { ext: "webm", type: "audio/webm" };
  if (b[0] === 0x4f && b[1] === 0x67 && b[2] === 0x67 && b[3] === 0x53) return { ext: "ogg", type: "audio/ogg" };
  if (b[4] === 0x66 && b[5] === 0x74 && b[6] === 0x79 && b[7] === 0x70) return { ext: "m4a", type: "audio/mp4" };
  if ((b[0] === 0x49 && b[1] === 0x44 && b[2] === 0x33) || (b[0] === 0xff && (b[1] & 0xe0) === 0xe0)) return { ext: "mp3", type: "audio/mpeg" };
  return null;
}

/** A19: upload one voice message for the room (members only), max 3 MB. */
export async function uploadAudio(user: AuthUser, courseIdOrSlug: string, file: File) {
  const course = await courseForRoom(courseIdOrSlug);
  await requireMember(user, course);
  if (file.size > MAX_AUDIO_BYTES) throw Err.invalidInput("voice message too long (max 3 minutes)");
  if (file.size < 200) throw Err.invalidInput("the recording is empty");
  const buf = new Uint8Array(await file.arrayBuffer());
  const kind = audioKind(buf);
  if (!kind) throw Err.invalidInput("unsupported audio format");
  const saved = await savePublicUpload("discussion", Buffer.from(buf), { ext: kind.ext, mime: kind.type });
  return { url: saved.url };
}

/** Accept only voice messages uploaded through uploadAudio (our storage, our folder, our naming). */
function cleanAudioUrl(raw: unknown): string | null {
  const s = String(raw ?? "").trim();
  if (!s) return null;
  let u: URL;
  try {
    u = new URL(s);
  } catch {
    throw Err.invalidInput("invalid voice message");
  }
  const app = (process.env.NEXT_PUBLIC_APP_URL || process.env.APP_URL || "http://localhost:3000").replace(/\/$/, "");
  const okHost =
    (u.protocol === "https:" && u.hostname.endsWith(".public.blob.vercel-storage.com")) ||
    (() => {
      try {
        return new URL(app).host === u.host;
      } catch {
        return false;
      }
    })();
  if (!okHost || !AUDIO_PATH.test(u.pathname)) throw Err.invalidInput("invalid voice message");
  return `${u.origin}${u.pathname}`;
}

/** Upload one image for the room (members only). The type is taken from the file's bytes, not its name. */
export async function uploadImage(user: AuthUser, courseIdOrSlug: string, file: File) {
  const course = await courseForRoom(courseIdOrSlug);
  await requireMember(user, course);
  if (file.size > MAX_IMAGE_BYTES) throw Err.invalidInput("image too large (max 4 MB)");
  const buf = new Uint8Array(await file.arrayBuffer());
  const kind = imageKind(buf);
  if (!kind) throw Err.invalidInput("only JPG, PNG, WebP or GIF images");
  const saved = await savePublicUpload("discussion", Buffer.from(buf), { ext: kind.ext, mime: kind.type });
  return { url: saved.url };
}

/** Accept only images that were uploaded through uploadImage (our storage, our folder, our naming). */
function cleanImageUrl(raw: unknown): string | null {
  const s = String(raw ?? "").trim();
  if (!s) return null;
  let u: URL;
  try {
    u = new URL(s);
  } catch {
    throw Err.invalidInput("invalid image");
  }
  const app = (process.env.NEXT_PUBLIC_APP_URL || process.env.APP_URL || "http://localhost:3000").replace(/\/$/, "");
  const okHost =
    (u.protocol === "https:" && u.hostname.endsWith(".public.blob.vercel-storage.com")) ||
    (() => {
      try {
        return new URL(app).host === u.host;
      } catch {
        return false;
      }
    })();
  if (!okHost || !IMAGE_PATH.test(u.pathname)) throw Err.invalidInput("invalid image");
  return `${u.origin}${u.pathname}`;
}

export async function postMessage(
  user: AuthUser,
  courseIdOrSlug: string,
  input: { body?: string; parent_id?: string | null; image_url?: string | null; audio_url?: string | null; audio_seconds?: number | null }
) {
  const course = await courseForRoom(courseIdOrSlug);
  const { moderator } = await requireMember(user, course);
  const audioUrl = cleanAudioUrl(input.audio_url);
  const secs = Math.round(Number(input.audio_seconds));
  const audioSeconds = audioUrl && Number.isFinite(secs) && secs > 0 ? Math.min(MAX_AUDIO_SECONDS, secs) : null;
  const body = String(input.body ?? "")
    .replace(/\r\n/g, "\n")
    .replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/g, "")
    .trim();
  const imageUrl = cleanImageUrl(input.image_url);
  if (!body && !imageUrl && !audioUrl) throw Err.invalidInput("message is empty");
  if (body.length > MAX_BODY) throw Err.invalidInput(`message is too long (max ${MAX_BODY} characters)`);

  let parentId: string | null = null;
  if (input.parent_id) {
    assertUuid(String(input.parent_id), "message not found");
    const parent = await prisma.courseDiscussionMessage.findFirst({
      where: { id: String(input.parent_id), courseId: course.id, deletedAt: null },
      select: { id: true },
    });
    if (!parent) throw Err.notFound("message not found");
    parentId = parent.id; // chat style: the reply quotes exactly this message
  }

  // simple flood guard: 10 messages per minute per user per course
  const t = now();
  const recent = await prisma.courseDiscussionMessage.count({
    where: { courseId: course.id, userId: user.user_id, createdAt: { gte: new Date(t.getTime() - 60_000) } },
  });
  if (recent >= 10) throw new ApiError(429, "too_many_requests", "You are sending messages too fast. Wait a moment.");

  const row = await prisma.courseDiscussionMessage.create({
    data: { id: newId(), courseId: course.id, userId: user.user_id, parentId, body, imageUrl, audioUrl, audioSeconds, createdAt: t, updatedAt: t },
    select: SELECT,
  });
  const link = `/dashboard/discussions/${encodeURIComponent(course.slug)}`;
  const className = decodeHtmlEntities(course.title);
  const preview = body ? (body.length > 200 ? `${body.slice(0, 197)}…` : body) : audioUrl ? "🎤 Voice message" : "📷 Photo";
  if (row.parent && row.parent.user.id !== user.user_id) {
    const away = !(await inChatNow(course.id, row.parent.user.id));
    notify({
      userId: row.parent.user.id,
      kind: "discussion_reply",
      ref: row.id,
      title: `${row.user.name} replied to you in ${className}`,
      body: preview,
      link,
      // Phase 2: an e-mail too, when they are not looking at the chat right now
      ...(away
        ? {
            email: {
              subject: `${row.user.name} replied to you in ${className}`,
              lines: [`${row.user.name} replied to your message in the class discussion of ${className}:`, `“${preview}”`],
              cta: "Open the class",
            },
          }
        : {}),
    });
  }
  // Phase 2: the instructor writes → the class hears about it (at most once per half hour of the instructor's messages)
  if (moderator && course.instructorId === user.user_id) {
    const earlier = await prisma.courseDiscussionMessage.count({
      where: { courseId: course.id, userId: user.user_id, id: { not: row.id }, createdAt: { gte: new Date(t.getTime() - 30 * 60_000) } },
    });
    if (!earlier) await tellClass(course, row.user.name, preview, link, row.parent?.user.id ?? null);
  }
  return view(row, user, moderator, course.instructorId);
}

async function inChatNow(courseId: string, userId: string) {
  const p = await prisma.discussionPresence.findFirst({ where: { courseId, userId }, select: { lastSeenAt: true } });
  return !!p && p.lastSeenAt.getTime() >= Date.now() - ONLINE_MS;
}

/** daily cap of class e-mails per instructor message (the rest of the class gets the in-app notification) */
const CLASS_EMAIL_CAP = 100;

/**
 * The instructor wrote in the class: every student with access gets an in-app notification; the students who
 * take part in the class discussion (they opened it before) and are not in it right now also get an e-mail —
 * at most one such e-mail per student and class per day, sent in one Resend batch request.
 */
async function tellClass(
  course: { id: string; slug: string; title: string; instructorId: string },
  teacher: string,
  preview: string,
  link: string,
  skipUserId: string | null
) {
  const className = decodeHtmlEntities(course.title);
  const enrollments = await prisma.enrollment.findMany({
    where: { courseId: course.id, deletedAt: null },
    select: { userId: true, status: true, paymentStatus: true, completedAt: true },
  });
  const students = [...new Set(enrollments.filter((e) => hasCourseAccess(e)).map((e) => e.userId))].filter(
    (id) => id !== course.instructorId && id !== skipUserId
  );
  if (!students.length) return;
  const t = now();
  const title = `${teacher} wrote in ${className}`;
  if (await channelOn("discussion_instructor", "in_app")) await prisma.notification.createMany({
    data: students.map((uid) => ({
      id: newId(),
      userId: uid,
      type: "discussion_instructor",
      title: title.slice(0, 512),
      body: preview,
      meta: { link },
      createdAt: t,
      updatedAt: t,
    })),
  });
  // A25: browser push to the students (WhatsApp is not used for chat messages)
  fanOut(students, { kind: "discussion_instructor", ref: `${course.id}:${t.getTime()}`, title, body: preview, link });
  // e-mail: the students of this class discussion who are not in it right now (A18: unless turned off)
  if (!(await channelOn("discussion_instructor", "email"))) return;
  const since = new Date(Date.now() - ONLINE_MS);
  const participants = await prisma.discussionPresence.findMany({
    where: { courseId: course.id, userId: { in: students }, lastSeenAt: { lt: since } },
    orderBy: { lastSeenAt: "desc" },
    select: { userId: true },
    take: CLASS_EMAIL_CAP * 2,
  });
  if (!participants.length) return;
  const users = await prisma.user.findMany({
    where: { id: { in: participants.map((x) => x.userId) }, deletedAt: null, isActive: true, emailVerifiedAt: { not: null } },
    select: { id: true, name: true, email: true },
  });
  const day = t.toISOString().slice(0, 10);
  const ref = `class:${course.id}:${day}`.slice(0, 120);
  const mails = [];
  for (const u of users) {
    if (mails.length >= CLASS_EMAIL_CAP || !u.email) break;
    try {
      // one class e-mail per student per day (the unique index refuses a second one)
      await prisma.emailLog.create({ data: { id: newId(), userId: u.id, kind: "discussion_instructor", refKey: ref, createdAt: t } });
    } catch {
      continue;
    }
    const url = `${siteUrl()}${link}`;
    mails.push(
      noticeMail({
        to: u.email,
        name: u.name,
        subject: title,
        title,
        lines: [`Your instructor ${teacher} wrote in the class discussion of ${className}:`, `“${preview}”`],
        cta: { label: "Open the class", url },
      })
    );
  }
  if (!mails.length) return;
  const sent = await sendEmailBatch(mails);
  await prisma.emailLog.updateMany({ where: { kind: "discussion_instructor", refKey: ref, userId: { in: users.map((u) => u.id) } }, data: { ok: sent.ok } });
}

/** Soft delete: the author or a moderator. */
export async function deleteMessage(user: AuthUser, messageId: string) {
  assertUuid(messageId, "message not found");
  const m = await prisma.courseDiscussionMessage.findFirst({
    where: { id: messageId, deletedAt: null },
    select: { id: true, userId: true, course: { select: { id: true, instructorId: true } } },
  });
  if (!m) throw Err.notFound("message not found");
  const { moderator } = await requireMember(user, m.course);
  if (!moderator && m.userId !== user.user_id) throw Err.forbidden();
  await prisma.courseDiscussionMessage.update({ where: { id: m.id }, data: { deletedAt: now(), updatedAt: now() } });
  return { ok: true };
}

/** Pin / unpin a message: moderators only. */
export async function pinMessage(user: AuthUser, messageId: string, pinned: boolean) {
  assertUuid(messageId, "message not found");
  const m = await prisma.courseDiscussionMessage.findFirst({
    where: { id: messageId, deletedAt: null },
    select: { id: true, course: { select: { id: true, instructorId: true } } },
  });
  if (!m) throw Err.notFound("message not found");
  const { moderator } = await requireMember(user, m.course);
  if (!moderator) throw Err.forbidden();
  await prisma.courseDiscussionMessage.update({ where: { id: m.id }, data: { isPinned: !!pinned, updatedAt: now() } });
  return { ok: true };
}

/** The classes (courses) the user can open: for the "Group discussion" list page. */
export async function myRooms(user: AuthUser) {
  let courses: { id: string; slug: string; title: string }[];
  if (user.role === "admin" || user.role === "instructor") {
    courses = await prisma.course.findMany({
      where: { deletedAt: null, ...(user.role === "instructor" ? { instructorId: user.user_id } : {}) },
      select: { id: true, slug: true, title: true },
      orderBy: { title: "asc" },
      take: 300,
    });
  } else {
    const rows = await prisma.enrollment.findMany({
      where: { userId: user.user_id, deletedAt: null },
      select: {
        status: true,
        paymentStatus: true,
        completedAt: true,
        course: { select: { id: true, slug: true, title: true, deletedAt: true } },
      },
    });
    const seen = new Map<string, { id: string; slug: string; title: string }>();
    for (const r of rows) {
      if (!r.course || r.course.deletedAt || !hasCourseAccess(r)) continue;
      seen.set(r.course.id, { id: r.course.id, slug: r.course.slug, title: r.course.title });
    }
    courses = [...seen.values()];
  }
  const ids = courses.map((c) => c.id);
  const latest = ids.length
    ? await prisma.courseDiscussionMessage.groupBy({
        by: ["courseId"],
        where: { courseId: { in: ids }, deletedAt: null },
        _max: { createdAt: true },
        _count: { _all: true },
      })
    : [];
  const stat = new Map(latest.map((l) => [l.courseId, l]));
  // A13: who is in each class right now, and the messages of others I have not seen yet
  const [onlineBy, unreadRows] = ids.length
    ? await Promise.all([
        activeCounts(ids),
        prisma.$queryRaw<{ course_id: string; unread: number }[]>`
          SELECT m.course_id::text AS course_id, count(*)::int AS unread
          FROM course_discussion_messages m
          LEFT JOIN discussion_presence p ON p.course_id = m.course_id AND p.user_id = ${user.user_id}::uuid
          WHERE m.course_id = ANY(${ids}::uuid[])
            AND m.deleted_at IS NULL
            AND m.user_id <> ${user.user_id}::uuid
            AND (p.last_read_at IS NULL OR m.created_at > p.last_read_at)
          GROUP BY m.course_id`,
      ])
    : [new Map<string, number>(), []];
  const unreadBy = new Map(unreadRows.map((r) => [r.course_id, Number(r.unread)]));
  return courses
    .map((c) => ({
      course_id: c.id,
      course_slug: c.slug,
      course_title: decodeHtmlEntities(c.title),
      message_count: stat.get(c.id)?._count._all ?? 0,
      last_message_at: stat.get(c.id)?._max.createdAt?.toISOString() ?? null,
      online_count: onlineBy.get(c.id) ?? 0,
      unread_count: unreadBy.get(c.id) ?? 0,
    }))
    .sort((a, b) => (b.last_message_at ?? "").localeCompare(a.last_message_at ?? "") || a.course_title.localeCompare(b.course_title));
}
