/**
 * A38 — streak badges with gifts. An admin names the levels (e.g. 7 days = "7-Day Warrior", 30 days =
 * "30-Day Champion"), picks an icon and, if wanted, a gift: a personal % off coupon, a free course, or a message
 * (e.g. "Collect your Laambad T-shirt at the office"). A learner earns a badge when their longest run of
 * consecutive learning days reaches it — checked on every new learning day and when the badges are opened.
 * Earned badges are kept (also if the level is later changed or switched off), with what the gift was.
 * Tables: streak_badges, user_badges (prisma/app-sql/A38-affiliate-payouts-badges.sql).
 */
import { randomBytes } from "node:crypto";
import { Prisma } from "@prisma/client";
import { prisma, newId, now } from "@/lib/db";
import { Err } from "@/lib/api/errors";
import type { AuthUser } from "@/lib/auth/request";
import { assertUuid, isUuid } from "@/lib/uuid";
import { decodeHtmlEntities } from "@/lib/html-entities";
import { notify } from "@/server/notify";
import { streak } from "./learning";
import { activateEnrollment } from "./payments";

export const BADGE_ICONS = ["flame", "zap", "star", "gem", "sparkles", "crown", "shield", "award", "trophy", "rocket", "medal", "heart"] as const;
const GIFT_TYPES = ["none", "coupon", "course", "text"] as const;

type BadgeRow = Awaited<ReturnType<typeof prisma.streakBadge.findMany>>[number];

async function courseTitles(ids: (string | null)[]) {
  const list = ids.filter((x): x is string => !!x);
  if (!list.length) return new Map<string, string>();
  const rows = await prisma.course.findMany({ where: { id: { in: list } }, select: { id: true, title: true, slug: true } });
  return new Map(rows.map((c) => [c.id, decodeHtmlEntities(c.title)]));
}

function giftLabel(b: BadgeRow, courseTitle?: string) {
  if (b.giftType === "coupon" && b.giftPercent) return `${b.giftPercent}% off any course or book`;
  if (b.giftType === "course" && b.giftCourseId) return courseTitle ? `Free course: ${courseTitle}` : "A free course";
  if (b.giftType === "text" && b.giftText) return b.giftText;
  return null;
}

function view(b: BadgeRow, titles: Map<string, string>, earned?: { earnedAt: Date; giftDetail: string | null; giftType: string | null }) {
  return {
    id: b.id,
    title: b.title,
    days: b.days,
    description: b.description,
    icon: b.icon,
    gift_type: b.giftType,
    gift_percent: b.giftPercent,
    gift_course_id: b.giftCourseId,
    gift_text: b.giftText,
    gift_label: giftLabel(b, b.giftCourseId ? titles.get(b.giftCourseId) : undefined),
    is_active: b.isActive,
    ...(earned
      ? { earned: true, earned_at: earned.earnedAt.toISOString(), gift_type_given: earned.giftType, gift_detail: earned.giftDetail }
      : { earned: false }),
  };
}

// ───────────────────────── admin ─────────────────────────

type Input = { title?: unknown; days?: unknown; description?: unknown; icon?: unknown; gift_type?: unknown; gift_percent?: unknown; gift_course_id?: unknown; gift_text?: unknown; is_active?: unknown };

function clean(input: Input) {
  const title = String(input.title ?? "").trim().slice(0, 80);
  if (!title) throw Err.invalidInput("give the badge a name (e.g. 7-Day Warrior)");
  const days = Math.round(Number(input.days));
  if (!Number.isFinite(days) || days < 1 || days > 3650) throw Err.invalidInput("the number of days must be from 1 to 3650");
  const icon = (BADGE_ICONS as readonly string[]).includes(String(input.icon)) ? String(input.icon) : "flame";
  const giftType = (GIFT_TYPES as readonly string[]).includes(String(input.gift_type)) ? String(input.gift_type) : "none";
  let giftPercent: number | null = null;
  let giftCourseId: string | null = null;
  let giftText: string | null = null;
  if (giftType === "coupon") {
    giftPercent = Math.round(Number(input.gift_percent));
    if (!Number.isFinite(giftPercent) || giftPercent < 1 || giftPercent > 100) throw Err.invalidInput("the coupon must be 1–100 % off");
  } else if (giftType === "course") {
    giftCourseId = String(input.gift_course_id ?? "");
    if (!isUuid(giftCourseId)) throw Err.invalidInput("choose the free course");
  } else if (giftType === "text") {
    giftText = String(input.gift_text ?? "").trim().slice(0, 500);
    if (!giftText) throw Err.invalidInput("write the gift (e.g. Collect your Laambad T-shirt at the office)");
  }
  return {
    title,
    days,
    description: String(input.description ?? "").trim().slice(0, 300) || null,
    icon,
    giftType,
    giftPercent,
    giftCourseId,
    giftText,
    isActive: input.is_active === undefined ? true : !!input.is_active,
  };
}

const adminOnly = (user: AuthUser) => {
  if (user.role !== "admin") throw Err.forbidden();
};

/** GET admin/badges — every level with how many learners have it */
export async function adminList(user: AuthUser) {
  adminOnly(user);
  const [rows, counts] = await Promise.all([
    prisma.streakBadge.findMany({ orderBy: { days: "asc" } }),
    prisma.userBadge.groupBy({ by: ["badgeId"], _count: { _all: true } }),
  ]);
  const titles = await courseTitles(rows.map((r) => r.giftCourseId));
  const n = new Map(counts.map((c) => [c.badgeId, c._count._all]));
  return { icons: BADGE_ICONS, data: rows.map((r) => ({ ...view(r, titles), holders: n.get(r.id) ?? 0 })) };
}

export async function create(user: AuthUser, input: Input) {
  adminOnly(user);
  const data = clean(input);
  try {
    await prisma.streakBadge.create({ data: { id: newId(), ...data, createdAt: now(), updatedAt: now() } });
  } catch (e) {
    if (e instanceof Prisma.PrismaClientKnownRequestError && e.code === "P2002") throw Err.invalidInput(`there is already a badge for ${data.days} days`);
    throw e;
  }
  return adminList(user);
}

export async function update(user: AuthUser, id: string, input: Input) {
  adminOnly(user);
  assertUuid(id, "badge not found");
  const data = clean(input);
  try {
    const r = await prisma.streakBadge.updateMany({ where: { id }, data: { ...data, updatedAt: now() } });
    if (!r.count) throw Err.notFound("badge not found");
  } catch (e) {
    if (e instanceof Prisma.PrismaClientKnownRequestError && e.code === "P2002") throw Err.invalidInput(`there is already a badge for ${data.days} days`);
    throw e;
  }
  return adminList(user);
}

/** a level nobody has earned is deleted; one that was earned is switched off (the learners keep it) */
export async function remove(user: AuthUser, id: string) {
  adminOnly(user);
  assertUuid(id, "badge not found");
  const held = await prisma.userBadge.count({ where: { badgeId: id } });
  if (held) await prisma.streakBadge.updateMany({ where: { id }, data: { isActive: false, updatedAt: now() } });
  else await prisma.streakBadge.deleteMany({ where: { id } });
  return adminList(user);
}

// ───────────────────────── earning ─────────────────────────

/** the gift of a badge for this learner (never throws: a failed gift must not lose the badge) */
async function giveGift(userId: string, b: BadgeRow): Promise<{ type: string | null; detail: string | null }> {
  try {
    if (b.giftType === "coupon" && b.giftPercent) {
      const u = await prisma.user.findFirst({ where: { id: userId }, select: { email: true } });
      const code = `STREAK${b.days}-${randomBytes(3).toString("hex").toUpperCase()}`;
      await prisma.coupon.create({
        data: {
          id: newId(),
          code,
          discountType: "percent",
          discountPercent: b.giftPercent,
          appliesTo: "all",
          usageLimit: BigInt(1),
          usageCount: BigInt(0),
          usageLimitPerUser: 1,
          allowedEmails: u?.email ? [u.email.toLowerCase()] : [],
          isActive: true,
          expiresAt: new Date(Date.now() + 90 * 86_400_000),
          createdAt: now(),
          updatedAt: now(),
        },
      });
      return { type: "coupon", detail: `${code} — ${b.giftPercent}% off one course or book (90 days)` };
    }
    if (b.giftType === "course" && b.giftCourseId) {
      const c = await prisma.course.findFirst({ where: { id: b.giftCourseId, deletedAt: null }, select: { title: true } });
      if (!c) return { type: null, detail: null };
      await activateEnrollment(userId, b.giftCourseId, now());
      return { type: "course", detail: `Free course: ${decodeHtmlEntities(c.title)}` };
    }
    if (b.giftType === "text" && b.giftText) return { type: "text", detail: b.giftText };
  } catch (e) {
    console.error("[badges] gift failed:", (e as Error).message);
  }
  return { type: null, detail: null };
}

/** award every active badge the learner's longest streak reached and they do not have yet */
export async function awardFor(userId: string) {
  const s = await streak(userId);
  const best = Math.max(s.current_streak, s.longest_streak);
  if (best < 1) return [];
  const [levels, have] = await Promise.all([
    prisma.streakBadge.findMany({ where: { isActive: true, days: { lte: best } }, orderBy: { days: "asc" } }),
    prisma.userBadge.findMany({ where: { userId }, select: { badgeId: true } }),
  ]);
  const owned = new Set(have.map((h) => h.badgeId));
  const earned: string[] = [];
  for (const b of levels) {
    if (owned.has(b.id)) continue;
    const id = newId();
    try {
      // claim first (unique user + badge): two requests at once cannot give the gift twice
      await prisma.userBadge.create({ data: { id, userId, badgeId: b.id, earnedAt: now(), streakDays: best } });
    } catch {
      continue;
    }
    const gift = await giveGift(userId, b);
    if (gift.type) await prisma.userBadge.update({ where: { id }, data: { giftType: gift.type, giftDetail: gift.detail?.slice(0, 500) ?? null } });
    earned.push(b.title);
    notify({
      userId,
      kind: "badge_earned",
      ref: `badge:${b.id}`,
      title: `🏅 New badge: ${b.title}`,
      body: gift.detail ? `${b.days} days of learning in a row! Your gift: ${gift.detail}` : `${b.days} days of learning in a row — keep going!`,
      link: "/dashboard/streak#badges",
      email: {
        subject: `You earned the ${b.title} badge`,
        lines: [`${b.days} days of learning in a row — well done!`, ...(gift.detail ? [`Your gift: ${gift.detail}`] : [])],
        cta: "See my badges",
      },
    });
  }
  return earned;
}

/** GET me/badges — every active level, earned or locked, plus the learner's streak */
export async function mine(user: AuthUser) {
  await awardFor(user.user_id).catch((e) => console.error("[badges] award failed:", (e as Error).message));
  const [levels, mineRows, s] = await Promise.all([
    prisma.streakBadge.findMany({ orderBy: { days: "asc" } }),
    prisma.userBadge.findMany({ where: { userId: user.user_id } }),
    streak(user.user_id),
  ]);
  const got = new Map(mineRows.map((r) => [r.badgeId, r]));
  const titles = await courseTitles(levels.map((l) => l.giftCourseId));
  // switched-off levels are shown only to those who earned them
  const shown = levels.filter((l) => l.isActive || got.has(l.id));
  const best = Math.max(s.current_streak, s.longest_streak);
  const next = shown.find((l) => !got.has(l.id) && l.isActive);
  return {
    current_streak: s.current_streak,
    longest_streak: s.longest_streak,
    earned_count: mineRows.length,
    next: next ? { title: next.title, days: next.days, left: Math.max(0, next.days - best) } : null,
    data: shown.map((l) => view(l, titles, got.get(l.id))),
  };
}

/** the best badge of each learner (for the leaderboard) */
export async function topBadges(userIds: string[]) {
  if (!userIds.length) return new Map<string, { title: string; icon: string; days: number }>();
  const rows = await prisma.$queryRaw<{ user_id: string; title: string; icon: string; days: number }[]>`
    SELECT DISTINCT ON (ub.user_id) ub.user_id::text, b.title, b.icon, b.days
    FROM user_badges ub JOIN streak_badges b ON b.id = ub.badge_id
    WHERE ub.user_id = ANY(${userIds}::uuid[])
    ORDER BY ub.user_id, b.days DESC`;
  return new Map(rows.map((r) => [r.user_id, { title: r.title, icon: r.icon, days: r.days }]));
}

/**
 * A45 — GET public/badges: the badge levels for everyone (the explanation on the home page and the public
 * leaderboard): name, icon, days in a row, what it gives, and how many learners have it. No codes, no names.
 */
export async function publicLevels() {
  const [levels, counts] = await Promise.all([
    prisma.streakBadge.findMany({ where: { isActive: true }, orderBy: { days: "asc" } }),
    prisma.userBadge.groupBy({ by: ["badgeId"], _count: { _all: true } }),
  ]);
  const titles = await courseTitles(levels.map((l) => l.giftCourseId));
  const n = new Map(counts.map((c) => [c.badgeId, c._count._all]));
  return {
    data: levels.map((l) => ({
      title: l.title,
      days: l.days,
      icon: l.icon,
      description: l.description,
      gift: giftLabel(l, l.giftCourseId ? titles.get(l.giftCourseId) : undefined),
      holders: n.get(l.id) ?? 0,
    })),
  };
}
