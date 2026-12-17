/**
 * A80 — Mentorship classes.
 *  - A program has its own page (/mentorship/<slug>) that is reached only by its link (not in menus, search
 *    or the sitemap) and a "Register" pop-up.
 *  - Each program owns a hidden course (status "private"): the team adds live sessions, lessons, quizzes and
 *    reads its reports like any course, but it never shows in the catalog.
 *  - Registration: approval "review" → an admin accepts / declines each one; "auto" → the class opens at once.
 *    Accepting = a free enrollment in the hidden course (the usual "enrolled" message is sent).
 * A83 — the class runs a sequence of existing courses week by week (services/mentorship-class.ts); instructors
 *    create and run their own classes; a pending learner who pays the first course is added at once.
 */
import { prisma, newId, now } from "@/lib/db";
import { ApiError, Err } from "@/lib/api/errors";
import { type AuthUser } from "@/lib/auth/request";
import { isUuid } from "@/lib/uuid";
import { toSlug } from "@/server/serialize";
import { findBestEnrollment, hasCourseAccess } from "@/server/enrollment-status";
import { notifyEnrolled } from "@/server/notify";
import { userPhotoUrl } from "@/server/legacy-uploads";
import { decodeHtmlEntities } from "@/lib/html-entities";
import { normalizeWhatsappNumber } from "@/server/services/whatsapp";
import { publicExtras } from "@/server/services/mentorship-class";

export type ProgramInput = {
  title?: string;
  slug?: string;
  tagline?: string | null;
  description?: string | null;
  covers?: string | null;
  duration?: string | null;
  delivery?: string | null;
  schedule?: string | null;
  starts_on?: string | null;
  seats?: number | string | null;
  cover_url?: string | null;
  approval?: "review" | "auto";
  is_open?: boolean;
  mentor_id?: string | null;
  /** A83 */
  months?: number | string | null;
  ends_on?: string | null;
  /** program length in weeks (wins over months) */
  weeks?: number | string | null;
};

/**
 * Who does what in a mentorship class (a program of its own):
 *   admin       creates and manages classes (page, dates, open / close, learning path, reminders), records
 *               payments made outside the site (amount → the course opens), and everything staff does;
 *   staff       runs the learners: accepts / declines registrations, adds learners, and activates a course of
 *               the path for a learner who paid by hand (no amounts: money stays with the admin);
 *   instructor  sees, read-only, the classes they are assigned to as mentor.
 */
export const canManageClasses = (u: AuthUser) => u.role === "admin";
export const canManageLearners = (u: AuthUser) => u.role === "admin" || u.role === "staff";
export function canSeeClass(u: AuthUser, p: { course: { instructorId: string } }) {
  return canManageLearners(u) || (u.role === "instructor" && p.course.instructorId === u.user_id);
}

/** a program the user may manage, run the learners of, or only see (404 when missing, 403 when not allowed) */
export async function managedProgram(u: AuthUser, id: string, access: "manage" | "learners" | "view" = "manage") {
  if (!isUuid(id)) throw Err.notFound("program not found");
  const p = await loadProgram({ id });
  if (!p) throw Err.notFound("program not found");
  const ok = access === "view" ? canSeeClass(u, p) : access === "learners" ? canManageLearners(u) : canManageClasses(u);
  if (!ok) throw Err.forbidden();
  return p;
}

function text(v: unknown, max: number, what: string): string | null {
  const s = String(v ?? "").trim();
  if (!s) return null;
  if (s.length > max) throw Err.invalidInput(`${what} is too long (max ${max} characters)`);
  return s;
}

function cover(v: unknown): string | null {
  const s = String(v ?? "").trim();
  if (!s) return null;
  if (s.length > 1024) throw Err.invalidInput("the picture address is too long");
  if (/^https:\/\//i.test(s) || (/^\/[^/]/.test(s) && !s.includes(".."))) return s;
  if (/^http:\/\/(localhost|127\.0\.0\.1)(:\d+)?\//i.test(s)) return s;
  throw Err.invalidInput("the picture must be an uploaded image or an https link");
}

function day(v: unknown): Date | null {
  const s = String(v ?? "").trim();
  if (!s) return null;
  if (!/^\d{4}-\d{2}-\d{2}$/.test(s)) throw Err.invalidInput("the start date is not valid");
  const d = new Date(`${s}T00:00:00Z`);
  if (Number.isNaN(d.getTime())) throw Err.invalidInput("the start date is not valid");
  return d;
}

function seats(v: unknown): number | null {
  if (v === null || v === undefined || String(v).trim() === "") return null;
  const n = Math.floor(Number(v));
  if (!Number.isFinite(n) || n < 1 || n > 100000) throw Err.invalidInput("seats must be a number from 1");
  return n;
}

async function uniqueSlug(base: string, table: "course" | "program", exceptId?: string) {
  let slug = toSlug(base).slice(0, 200).replace(/-+$/g, "") || `mentorship-${newId().slice(0, 8)}`;
  const taken = async (s: string) =>
    table === "course"
      ? !!(await prisma.course.findFirst({ where: { slug: s }, select: { id: true } }))
      : !!(await prisma.mentorshipProgram.findFirst({ where: { slug: s, ...(exceptId ? { id: { not: exceptId } } : {}) }, select: { id: true } }));
  if (await taken(slug)) slug = `${slug}-${newId().slice(0, 6)}`;
  return slug;
}

async function mentorFor(user: AuthUser, mentorId: string | null | undefined) {
  if (!mentorId) return user.user_id;
  if (!isUuid(mentorId)) throw Err.invalidInput("choose a mentor from the list");
  const m = await prisma.user.findFirst({
    where: { id: mentorId, deletedAt: null, role: { slug: { in: ["admin", "instructor"] } } },
    select: { id: true },
  });
  if (!m) throw Err.invalidInput("the mentor must be an instructor or an admin");
  return m.id;
}

function fields(input: ProgramInput) {
  return {
    tagline: text(input.tagline, 320, "the short line"),
    description: text(input.description, 20000, "the description"),
    covers: text(input.covers, 20000, "what it covers"),
    duration: text(input.duration, 160, "the duration"),
    delivery: text(input.delivery, 20000, "how it is delivered"),
    schedule: text(input.schedule, 255, "the schedule"),
    startsOn: day(input.starts_on),
    seats: seats(input.seats),
    coverUrl: cover(input.cover_url),
    approval: input.approval === "auto" ? "auto" : "review",
    isOpen: input.is_open === undefined ? true : !!input.is_open,
    months: months(input.months),
    weeks: weeks(input.weeks),
    endsOn: day(input.ends_on),
  };
}

function months(v: unknown): number | null {
  if (v === null || v === undefined || String(v).trim() === "") return null;
  const n = Math.floor(Number(v));
  if (!Number.isFinite(n) || n < 1 || n > 60) throw Err.invalidInput("the length must be 1–60 months");
  return n;
}

function weeks(v: unknown): number | null {
  if (v === null || v === undefined || String(v).trim() === "") return null;
  const n = Math.floor(Number(v));
  if (!Number.isFinite(n) || n < 1 || n > 260) throw Err.invalidInput("the length must be 1–260 weeks");
  return n;
}

type ProgramRow = NonNullable<Awaited<ReturnType<typeof loadProgram>>>;

function loadProgram(where: { id: string } | { slug: string }) {
  return prisma.mentorshipProgram.findFirst({
    where: { ...where, deletedAt: null },
    include: {
      course: {
        select: {
          id: true,
          slug: true,
          title: true,
          status: true,
          instructorId: true,
          instructor: { select: { id: true, name: true, avatarUrl: true } },
        },
      },
    },
  });
}

async function counts(programIds: string[]) {
  const rows = programIds.length
    ? await prisma.mentorshipRegistration.groupBy({ by: ["programId", "status"], where: { programId: { in: programIds } }, _count: { _all: true } })
    : [];
  const out = new Map<string, { pending: number; accepted: number; declined: number }>();
  for (const id of programIds) out.set(id, { pending: 0, accepted: 0, declined: 0 });
  for (const r of rows) {
    const c = out.get(r.programId)!;
    if (r.status === "pending" || r.status === "accepted" || r.status === "declined") c[r.status] += r._count._all;
  }
  return out;
}

function lines(s: string | null) {
  return (s ?? "")
    .split(/\r?\n/)
    .map((l) => l.replace(/^\s*[-•*\d.)]+\s*/, "").trim())
    .filter(Boolean);
}

function serialize(p: ProgramRow, c: { pending: number; accepted: number; declined: number }) {
  return {
    id: p.id,
    slug: p.slug,
    title: p.title,
    tagline: p.tagline,
    description: p.description,
    covers: p.covers,
    duration: p.duration,
    delivery: p.delivery,
    schedule: p.schedule,
    starts_on: p.startsOn ? p.startsOn.toISOString().slice(0, 10) : null,
    seats: p.seats,
    cover_url: p.coverUrl,
    approval: p.approval as "review" | "auto",
    is_open: p.isOpen,
    months: p.months,
    weeks: p.weeks,
    ends_on: p.endsOn ? p.endsOn.toISOString().slice(0, 10) : null,
    created_at: p.createdAt,
    course: { id: p.course.id, slug: p.course.slug, title: p.course.title, status: p.course.status },
    mentor: {
      id: p.course.instructor.id,
      name: decodeHtmlEntities(p.course.instructor.name),
      avatar_url: userPhotoUrl(p.course.instructor.id, p.course.instructor.avatarUrl),
    },
    registrations: c,
    seats_left: p.seats == null ? null : Math.max(0, p.seats - c.accepted),
  };
}

// ── admin ──

export async function adminList(user: AuthUser) {
  if (!canManageLearners(user) && user.role !== "instructor") throw Err.forbidden();
  const rows = await prisma.mentorshipProgram.findMany({
    where: { deletedAt: null, ...(canManageLearners(user) ? {} : { course: { instructorId: user.user_id } }) },
    orderBy: { createdAt: "desc" },
    include: {
      course: {
        select: { id: true, slug: true, title: true, status: true, instructorId: true, instructor: { select: { id: true, name: true, avatarUrl: true } } },
      },
    },
  });
  const c = await counts(rows.map((r) => r.id));
  return { data: rows.map((r) => serialize(r, c.get(r.id)!)) };
}

/** a new program + its hidden course (status "private", the mentor is the course's instructor) */
export async function create(user: AuthUser, input: ProgramInput) {
  if (!canManageClasses(user)) throw Err.forbidden();
  const title = text(input.title, 255, "the program name");
  if (!title) throw Err.invalidInput("the program name is required");
  const f = fields(input);
  const instructorId = await mentorFor(user, input.mentor_id);
  const courseSlug = await uniqueSlug(`mentorship-${title}`, "course");
  const slug = await uniqueSlug(String(input.slug || title), "program");
  const t = now();
  const courseId = newId();
  const id = newId();
  await prisma.$transaction(async (tx) => {
    await tx.course.create({
      data: {
        id: courseId,
        title,
        slug: courseSlug,
        description: f.description,
        excerpt: f.tagline,
        coverUrl: f.coverUrl,
        instructorId,
        // hidden: never in the catalog, search, home page or sitemap; registered learners open it as usual
        status: "private",
        priceType: "free",
        createdAt: t,
        updatedAt: t,
      },
    });
    await tx.mentorshipProgram.create({ data: { id, courseId, slug, title, ...f, createdBy: user.user_id, createdAt: t, updatedAt: t } });
  });
  const p = await loadProgram({ id });
  return serialize(p!, { pending: 0, accepted: 0, declined: 0 });
}

export async function update(user: AuthUser, id: string, input: ProgramInput) {
  const p = await managedProgram(user, id);
  const title = input.title === undefined ? p.title : text(input.title, 255, "the program name");
  if (!title) throw Err.invalidInput("the program name is required");
  const f = fields({
    approval: p.approval as "review" | "auto",
    is_open: p.isOpen,
    months: p.months,
    weeks: p.weeks,
    ends_on: p.endsOn ? p.endsOn.toISOString().slice(0, 10) : null,
    starts_on: p.startsOn ? p.startsOn.toISOString().slice(0, 10) : null,
    ...input,
  });
  const slug = input.slug && toSlug(input.slug) !== p.slug ? await uniqueSlug(input.slug, "program", id) : p.slug;
  const instructorId = input.mentor_id === undefined ? p.course.instructorId : await mentorFor(user, input.mentor_id);
  const t = now();
  await prisma.$transaction([
    prisma.mentorshipProgram.update({ where: { id }, data: { title, slug, ...f, updatedAt: t } }),
    // the hidden course keeps the program's name, picture and mentor (it stays "private")
    prisma.course.update({
      where: { id: p.courseId },
      data: { title, excerpt: f.tagline, coverUrl: f.coverUrl ?? undefined, instructorId, updatedAt: t },
    }),
  ]);
  const c = await counts([id]);
  return serialize((await loadProgram({ id }))!, c.get(id)!);
}

/** removes the program page (the hidden course and its learners stay; an admin can still open it) */
export async function remove(user: AuthUser, id: string) {
  await managedProgram(user, id);
  await prisma.mentorshipProgram.update({ where: { id }, data: { deletedAt: now(), isOpen: false } });
  return { ok: true };
}

export async function registrations(user: AuthUser, programId: string) {
  await managedProgram(user, programId, "view");
  const rows = await prisma.mentorshipRegistration.findMany({
    where: { programId },
    orderBy: [{ createdAt: "desc" }],
    include: { user: { select: { id: true, name: true, email: true, phone: true, avatarUrl: true } } },
  });
  return {
    data: rows.map((r) => ({
      id: r.id,
      status: r.status,
      phone: r.phone || r.user.phone || null,
      phone_verified: r.phoneVerified,
      source: r.source ?? "page",
      access_until: r.accessUntil ? r.accessUntil.toISOString().slice(0, 10) : null,
      motivation: r.motivation,
      created_at: r.createdAt,
      reviewed_at: r.reviewedAt,
      user: { id: r.user.id, name: decodeHtmlEntities(r.user.name), email: r.user.email, avatar_url: userPhotoUrl(r.user.id, r.user.avatarUrl) },
    })),
  };
}

/** a free enrollment in the program's hidden course (or the one the learner already has) */
export async function enroll(userId: string, courseId: string) {
  const existing = await findBestEnrollment(userId, courseId);
  if (existing && hasCourseAccess(existing)) return false;
  const t = now();
  if (existing) {
    await prisma.enrollment.update({
      where: { id: existing.id },
      data: { status: "active", paymentStatus: "not_required", sourceStatus: "mentorship", deletedAt: null, updatedAt: t },
    });
  } else {
    await prisma.enrollment.create({
      data: { id: newId(), userId, courseId, status: "active", paymentStatus: "not_required", sourceStatus: "mentorship", enrolledAt: t, createdAt: t, updatedAt: t },
    });
  }
  notifyEnrolled(userId, courseId);
  return true;
}

export async function decide(user: AuthUser, registrationId: string, action: string) {
  if (!isUuid(registrationId)) throw Err.notFound("registration not found");
  if (action !== "accept" && action !== "decline") throw Err.invalidInput("action must be accept or decline");
  const r = await prisma.mentorshipRegistration.findUnique({
    where: { id: registrationId },
    include: { program: { include: { course: { select: { instructorId: true } } } } },
  });
  if (!r || r.program.deletedAt) throw Err.notFound("registration not found");
  if (!canManageLearners(user)) throw Err.forbidden();
  const t = now();
  if (action === "accept") {
    if (r.status !== "accepted" && r.program.seats != null) {
      const taken = await prisma.mentorshipRegistration.count({ where: { programId: r.programId, status: "accepted" } });
      if (taken >= r.program.seats) throw new ApiError(409, "program_full", "All seats are taken — add seats to the program first");
    }
    await enroll(r.userId, r.program.courseId);
  } else if (r.status === "accepted") {
    // declining someone already accepted closes the class for them (progress is kept)
    await prisma.enrollment.updateMany({
      where: { userId: r.userId, courseId: r.program.courseId, sourceStatus: "mentorship", deletedAt: null },
      data: { status: "cancelled", updatedAt: t },
    });
  }
  await prisma.mentorshipRegistration.update({
    where: { id: r.id },
    data: { status: action === "accept" ? "accepted" : "declined", reviewedBy: user.user_id, reviewedAt: t, updatedAt: t },
  });
  return { ok: true, status: action === "accept" ? "accepted" : "declined" };
}

// ── public page + registration ──

export async function publicGet(viewer: AuthUser | null, slug: string) {
  const p = await loadProgram({ slug: decodeURIComponent(slug).slice(0, 220) });
  if (!p) throw Err.notFound("program not found");
  // A83: the learning path, and the visitor's registration kept in step (a pending learner who paid is in)
  const extras = await publicExtras(p, viewer?.user_id ?? null);
  const c = (await counts([p.id])).get(p.id)!;
  const lessons = await prisma.lesson.count({ where: { deletedAt: null, section: { courseId: p.courseId, deletedAt: null } } });
  const nextLive = await prisma.liveSession.findFirst({
    where: { courseId: p.courseId, status: "scheduled", startsAt: { gte: new Date() } },
    orderBy: { startsAt: "asc" },
    select: { startsAt: true, title: true },
  });
  let mine: { status: string; can_open: boolean } | null = null;
  if (viewer) {
    const r = await prisma.mentorshipRegistration.findUnique({ where: { programId_userId: { programId: p.id, userId: viewer.user_id } } });
    const e = await findBestEnrollment(viewer.user_id, p.courseId);
    const open = !!e && hasCourseAccess(e);
    if (r || open) mine = { status: open ? "accepted" : r!.status, can_open: open };
  }
  const s = serialize(p, c);
  return {
    data: {
      slug: s.slug,
      title: s.title,
      tagline: s.tagline,
      description: s.description,
      covers: lines(p.covers),
      duration: s.duration,
      delivery: s.delivery,
      schedule: s.schedule,
      starts_on: s.starts_on,
      seats: s.seats,
      seats_left: s.seats_left,
      cover_url: s.cover_url,
      approval: s.approval,
      is_open: s.is_open,
      mentor: s.mentor,
      lessons,
      learners: c.accepted,
      next_live: nextLive ? { starts_at: nextLive.startsAt, title: nextLive.title } : null,
      course_slug: p.course.slug,
      mine,
      ...extras,
    },
  };
}

export async function register(user: AuthUser, slug: string, input: { phone?: string; motivation?: string }) {
  const p = await loadProgram({ slug: decodeURIComponent(slug).slice(0, 220) });
  if (!p) throw Err.notFound("program not found");
  const phone = text(input.phone, 40, "the phone number");
  if (phone && !/^[+\d][\d\s-]{5,}$/.test(phone)) throw Err.invalidInput("the phone number is not valid");
  const motivation = text(input.motivation, 2000, "your message");
  // A83: the number was proved with a WhatsApp code (sign-up, sign-in by phone, or the check in the pop-up)
  const phoneVerified = await numberVerified(user.user_id, phone);
  if (phone) {
    // the profile keeps a phone number for the team (only when it has none)
    await prisma.user.updateMany({ where: { id: user.user_id, OR: [{ phone: null }, { phone: "" }] }, data: { phone, updatedAt: now() } });
  }
  const existing = await prisma.mentorshipRegistration.findUnique({ where: { programId_userId: { programId: p.id, userId: user.user_id } } });
  if (existing?.status === "accepted") return { status: "accepted", course_slug: p.course.slug };
  if (existing?.status === "pending") {
    await prisma.mentorshipRegistration.update({
      where: { id: existing.id },
      data: { phone: phone ?? existing.phone, motivation: motivation ?? existing.motivation, phoneVerified: phoneVerified || existing.phoneVerified, updatedAt: now() },
    });
    return { status: "pending", course_slug: p.course.slug };
  }
  if (existing?.status === "declined") throw new ApiError(409, "registration_declined", "Your registration for this program was not accepted. Contact Laambad for help.");
  if (!p.isOpen) throw new ApiError(409, "registration_closed", "Registration for this program is closed");
  const auto = p.approval === "auto";
  if (auto && p.seats != null) {
    const taken = await prisma.mentorshipRegistration.count({ where: { programId: p.id, status: "accepted" } });
    if (taken >= p.seats) throw new ApiError(409, "program_full", "All seats are taken");
  }
  const t = now();
  try {
    await prisma.mentorshipRegistration.create({
      data: {
        id: newId(),
        programId: p.id,
        userId: user.user_id,
        phone,
        motivation,
        phoneVerified,
        source: "page",
        status: auto ? "accepted" : "pending",
        reviewedAt: auto ? t : null,
        createdAt: t,
        updatedAt: t,
      },
    });
  } catch {
    // two taps at once: the first one counts
    return { status: auto ? "accepted" : "pending", course_slug: p.course.slug };
  }
  if (auto) await enroll(user.user_id, p.courseId);
  return { status: auto ? "accepted" : "pending", course_slug: p.course.slug };
}

/**
 * A83: is this number the account's WhatsApp number proved with a code? (false when the A48 columns are missing)
 * C3c: only while it is still the account's current number: an old proof of a number the account moved away
 * from (and another account may have confirmed since) does not count.
 */
async function numberVerified(userId: string, phone: string | null) {
  const n = normalizeWhatsappNumber(phone);
  if (!n) return false;
  try {
    const r = (await prisma.$queryRaw`SELECT whatsapp_phone, whatsapp_verified_phone FROM users WHERE id = ${userId}::uuid`) as {
      whatsapp_phone: string | null;
      whatsapp_verified_phone: string | null;
    }[];
    return r[0]?.whatsapp_phone === n && r[0]?.whatsapp_verified_phone === n;
  } catch {
    return false;
  }
}
