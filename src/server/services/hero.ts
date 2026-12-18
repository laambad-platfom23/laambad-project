/**
 * A81 — the home page header (hero) slides. The admin builds them in Site CMS → "Home header": each slide is
 *   - image         a picture (optional link and caption)
 *   - discount      a running offer: a campaign, or a course on sale ("auto" = the biggest one right now)
 *   - registration  a mentorship class (open, or closed with the day it starts) or a course
 *   - leaderboard   the week's / month's top learners (the winner first)
 * The list is kept as JSON in the site setting "hero_slides". Without it the 5 header pictures are used (A68).
 * A slide whose data is gone (an offer ended, a program deleted) is left out instead of showing empty.
 */
import { prisma } from "@/lib/db";
import { Err } from "@/lib/api/errors";
import { SITE_IMAGE_DEFAULTS, type SiteImageKey } from "@/lib/laambad-contact";
import { offBadge, offText } from "@/lib/campaign-label";
import * as courses from "@/server/services/courses";
import * as campaigns from "@/server/services/campaigns";
import * as leaderboard from "@/server/services/leaderboard";
import { decodeHtmlEntities } from "@/lib/html-entities";

export const HERO_SLIDES_KEY = "hero_slides";
export const HERO_TYPES = ["image", "discount", "registration", "leaderboard"] as const;
export type HeroType = (typeof HERO_TYPES)[number];

export type HeroSlideConfig = {
  id: string;
  type: HeroType;
  /** image: the picture; other types: a picture shown instead of the automatic one */
  image?: string;
  /** image: where a click goes */
  link?: string;
  title?: string;
  text?: string;
  /** discount: "" (auto) | campaign:<id> | course:<slug>; registration: mentorship:<slug> | course:<slug> */
  ref?: string;
  period?: "week" | "month";
  hidden?: boolean;
};

export type HeroSlide =
  | { id: string; type: "image"; src: string; link: string | null; title: string | null; text: string | null }
  | {
      id: string;
      type: "discount";
      badge: string;
      badge_word: "off" | "only";
      title: string;
      text: string | null;
      image: string | null;
      link: string;
      cta: string;
      ends_at: string | null;
      old_price: number | null;
      new_price: number | null;
      currency: string | null;
    }
  | {
      id: string;
      type: "registration";
      kind: "mentorship" | "course";
      title: string;
      text: string | null;
      image: string | null;
      link: string;
      cta: string;
      starts_on: string | null;
      duration: string | null;
      seats_left: number | null;
      mentor: string | null;
      /** false: registration closed or the seats are full (the slide stays, marked Closed) */
      open: boolean;
      /** a closed class that starts later: the day it starts */
      opens_on: string | null;
    }
  | {
      id: string;
      type: "leaderboard";
      period: "week" | "month";
      title: string;
      text: string | null;
      top: { rank: number; name: string; avatar_url: string | null; points: number }[];
    };

const MAX_SLIDES = 8;
const SLIDE_KEYS: SiteImageKey[] = ["hero_slide_1", "hero_slide_2", "hero_slide_3", "hero_slide_4", "hero_slide_5"];

function clip(v: unknown, max: number): string | undefined {
  const s = String(v ?? "").trim();
  return s ? s.slice(0, max) : undefined;
}

/** a site address ("/courses/x") or an https link; anything else is dropped */
function safeLink(v: unknown): string | undefined {
  const s = clip(v, 600);
  if (!s) return undefined;
  if (/^\/(?!\/)/.test(s) || /^https:\/\//i.test(s)) return s;
  if (/^http:\/\/(localhost|127\.0\.0\.1)(:\d+)?\//i.test(s)) return s;
  return undefined;
}

/** Checks the JSON the admin saves (unknown fields and types are dropped; bad links are refused). */
export function cleanConfig(raw: string): string {
  if (!raw.trim()) return "";
  let list: unknown;
  try {
    list = JSON.parse(raw);
  } catch {
    throw Err.invalidInput("the header slides could not be read");
  }
  if (!Array.isArray(list)) throw Err.invalidInput("the header slides could not be read");
  if (list.length > MAX_SLIDES) throw Err.invalidInput(`at most ${MAX_SLIDES} header slides`);
  const out: HeroSlideConfig[] = [];
  for (const [n, item] of list.entries()) {
    const it = (item ?? {}) as Record<string, unknown>;
    const type = HERO_TYPES.includes(it.type as HeroType) ? (it.type as HeroType) : null;
    if (!type) throw Err.invalidInput(`slide ${n + 1}: choose what it shows`);
    const image = it.image ? safeLink(it.image) : undefined;
    if (it.image && !image) throw Err.invalidInput(`slide ${n + 1}: the picture must be uploaded or an https link`);
    const link = it.link ? safeLink(it.link) : undefined;
    if (it.link && !link) throw Err.invalidInput(`slide ${n + 1}: the link must start with / or https://`);
    if (type === "image" && !image) throw Err.invalidInput(`slide ${n + 1}: upload a picture`);
    const ref = clip(it.ref, 240);
    if (type === "registration" && !ref) throw Err.invalidInput(`slide ${n + 1}: choose the class`);
    out.push({
      id: clip(it.id, 40) || `s${n + 1}`,
      type,
      ...(image ? { image } : {}),
      ...(link && type === "image" ? { link } : {}),
      ...(clip(it.title, 120) ? { title: clip(it.title, 120) } : {}),
      ...(clip(it.text, 240) ? { text: clip(it.text, 240) } : {}),
      ...(ref && (type === "discount" || type === "registration") ? { ref } : {}),
      ...(type === "leaderboard" ? { period: it.period === "week" ? "week" : "month" } : {}),
      ...(it.hidden === true ? { hidden: true } : {}),
    });
  }
  return out.length ? JSON.stringify(out) : "";
}

function parse(raw: string | undefined): HeroSlideConfig[] | null {
  if (!raw?.trim()) return null;
  try {
    const list = JSON.parse(raw);
    return Array.isArray(list) ? (list as HeroSlideConfig[]) : null;
  } catch {
    return null;
  }
}

type CourseOut = {
  slug: string;
  title: string;
  excerpt?: string;
  cover_image_url?: string;
  instructor_name?: string;
  active_pricing?: { is_free?: boolean; price: number; effective_amount?: number | null; currency?: string } | null;
};

async function courseBySlug(slug: string): Promise<CourseOut | null> {
  const row = await prisma.course.findFirst({
    where: { slug, status: "published", deletedAt: null },
    include: { instructor: { select: { id: true, name: true, avatarUrl: true } }, category: true },
  });
  if (!row) return null;
  const [c] = (await courses.mapCourseList([row])) as unknown as CourseOut[];
  return c ?? null;
}

function courseOff(c: CourseOut) {
  const p = c.active_pricing;
  if (!p || p.is_free || !(p.price > 0)) return 0;
  const eff = p.effective_amount ?? p.price;
  return eff < p.price ? Math.round(((p.price - eff) / p.price) * 100) : 0;
}

function courseDiscount(cfg: HeroSlideConfig, c: CourseOut): HeroSlide | null {
  const pct = courseOff(c);
  if (!pct) return null;
  const p = c.active_pricing!;
  return {
    id: cfg.id,
    type: "discount",
    badge: `${pct}%`,
    badge_word: "off",
    title: cfg.title || c.title,
    text: cfg.text || c.excerpt || (c.instructor_name ? `With ${c.instructor_name}` : null),
    image: cfg.image || c.cover_image_url || null,
    link: `/courses/${c.slug}`,
    cta: "Get the offer",
    ends_at: null,
    old_price: p.price,
    new_price: p.effective_amount ?? p.price,
    currency: p.currency || "USD",
  };
}

async function discountSlide(cfg: HeroSlideConfig): Promise<HeroSlide | null> {
  const ref = cfg.ref ?? "";
  const running = (await campaigns.publicActive()).data;
  const fromCampaign = (c: (typeof running)[number]): HeroSlide | null => {
    const badge = offBadge(c)?.replace(/^−/, "");
    if (!badge) return null;
    return {
      id: cfg.id,
      type: "discount",
      badge,
      badge_word: c.discount_type === "fixed_price" ? "only" : "off",
      title: cfg.title || c.headline || c.title,
      text: cfg.text || c.message || offText(c),
      image: cfg.image || c.image_url || null,
      link: c.cta_link,
      cta: c.cta_label,
      ends_at: c.ends_at,
      old_price: null,
      new_price: null,
      currency: null,
    };
  };
  if (ref.startsWith("campaign:")) {
    const c = running.find((r) => r.id === ref.slice(9));
    return c ? fromCampaign(c) : null;
  }
  if (ref.startsWith("course:")) {
    const c = await courseBySlug(ref.slice(7));
    return c ? courseDiscount(cfg, c) : null;
  }
  // auto: the biggest running campaign, else the course with the biggest sale right now
  for (const c of running) {
    const s = fromCampaign(c);
    if (s) return s;
  }
  const onSale = (await courses.publicOnSale(1)).data as unknown as CourseOut[];
  return onSale[0] ? courseDiscount(cfg, onSale[0]) : null;
}

async function registrationSlide(cfg: HeroSlideConfig): Promise<HeroSlide | null> {
  const ref = cfg.ref ?? "";
  if (ref.startsWith("mentorship:")) {
    const p = await prisma.mentorshipProgram.findFirst({
      where: { slug: ref.slice(11), deletedAt: null },
      include: { course: { select: { instructor: { select: { name: true } } } } },
    });
    if (!p) return null;
    // a closed or full class stays in the header, marked Closed (with the day it starts when that is later)
    const [c] = await toHomeClasses([p]);
    const open = c.status === "open";
    return {
      id: cfg.id,
      type: "registration",
      kind: "mentorship",
      title: cfg.title || c.title,
      text: cfg.text || p.tagline || null,
      image: cfg.image || p.coverUrl || null,
      link: `/mentorship/${encodeURIComponent(p.slug)}${open ? "?register=1" : ""}`,
      cta: open ? "Register now" : "View the class",
      starts_on: c.starts_on,
      duration: c.duration,
      seats_left: open ? c.seats_left : null,
      mentor: c.mentor,
      open,
      opens_on: c.opens_on,
    };
  }
  if (ref.startsWith("course:")) {
    const c = await courseBySlug(ref.slice(7));
    if (!c) return null;
    return {
      id: cfg.id,
      type: "registration",
      kind: "course",
      title: cfg.title || c.title,
      text: cfg.text || c.excerpt || null,
      image: cfg.image || c.cover_image_url || null,
      link: `/courses/${c.slug}`,
      cta: "Enroll now",
      starts_on: null,
      duration: null,
      seats_left: null,
      mentor: c.instructor_name ?? null,
      open: true,
      opens_on: null,
    };
  }
  return null;
}

async function leaderboardSlide(cfg: HeroSlideConfig): Promise<HeroSlide | null> {
  const period = cfg.period === "week" ? "week" : "month";
  const lb = await leaderboard.publicLeaderboard(period);
  const top = lb.top.slice(0, 3).map((r) => ({ rank: r.rank, name: r.name, avatar_url: r.avatar_url ?? null, points: r.points }));
  if (!top.length) return null;
  return {
    id: cfg.id,
    type: "leaderboard",
    period,
    title: cfg.title || (period === "week" ? "This week's top learner" : "This month's top learner"),
    text: cfg.text || "Learn every day, earn points and see your name here.",
    top,
  };
}

async function resolve(cfg: HeroSlideConfig): Promise<HeroSlide | null> {
  if (cfg.hidden) return null;
  try {
    if (cfg.type === "image") {
      return cfg.image ? { id: cfg.id, type: "image", src: cfg.image, link: cfg.link || null, title: cfg.title || null, text: cfg.text || null } : null;
    }
    if (cfg.type === "discount") return await discountSlide(cfg);
    if (cfg.type === "registration") return await registrationSlide(cfg);
    if (cfg.type === "leaderboard") return await leaderboardSlide(cfg);
  } catch (e) {
    console.error("[hero] slide", cfg.id, cfg.type, e instanceof Error ? e.message : e);
  }
  return null;
}

// ───────────────────────── home page "Mentorship classes" section ─────────────────────────

export type HomeClass = {
  slug: string;
  title: string;
  tagline: string | null;
  cover_url: string | null;
  mentor: string | null;
  starts_on: string | null;
  ends_on: string | null;
  duration: string | null;
  seats_left: number | null;
  /** open: registration is open and a seat is left; closed: otherwise */
  status: "open" | "closed";
  /** a closed class that starts later: the day it starts */
  opens_on: string | null;
};

const isoDay = (d: Date | null) => (d ? d.toISOString().slice(0, 10) : null);

type ClassRow = {
  id: string;
  slug: string;
  title: string;
  tagline: string | null;
  coverUrl: string | null;
  startsOn: Date | null;
  endsOn: Date | null;
  duration: string | null;
  weeks: number | null;
  months: number | null;
  seats: number | null;
  isOpen: boolean;
  course: { instructor: { name: string | null } | null } | null;
};

/** programs → cards: Open while registration is open and a seat is left, else Closed (with the day it starts) */
async function toHomeClasses(programs: ClassRow[]): Promise<HomeClass[]> {
  const withSeats = programs.filter((p) => p.seats != null).map((p) => p.id);
  const taken = new Map(
    withSeats.length
      ? (
          await prisma.mentorshipRegistration.groupBy({
            by: ["programId"],
            where: { programId: { in: withSeats }, status: "accepted" },
            _count: { _all: true },
          })
        ).map((r) => [r.programId, r._count._all])
      : []
  );
  const today = new Date().toISOString().slice(0, 10);
  return programs.map((p) => {
    const seatsLeft = p.seats != null ? Math.max(0, p.seats - (taken.get(p.id) ?? 0)) : null;
    const open = p.isOpen && seatsLeft !== 0;
    const starts = isoDay(p.startsOn);
    return {
      slug: p.slug,
      title: decodeHtmlEntities(p.title),
      tagline: p.tagline,
      cover_url: p.coverUrl,
      mentor: p.course?.instructor?.name ? decodeHtmlEntities(p.course.instructor.name) : null,
      starts_on: starts,
      ends_on: isoDay(p.endsOn),
      duration: p.duration || (p.weeks ? `${p.weeks} weeks` : p.months ? `${p.months} months` : null),
      seats_left: seatsLeft,
      status: open ? ("open" as const) : ("closed" as const),
      opens_on: !open && starts && starts > today ? starts : null,
    };
  });
}

/**
 * The mentorship classes the admin put in the home header (a "registration" slide that is not hidden), so the
 * home page can list them with Open / Closed. Every class is listed on /mentorship (publicClassList).
 */
export async function publicHomeClasses(): Promise<{ data: HomeClass[] }> {
  const row = await prisma.siteSetting.findUnique({ where: { key: HERO_SLIDES_KEY } });
  const slugs = [
    ...new Set(
      (parse(row?.value ?? undefined) ?? [])
        .filter((c) => c.type === "registration" && !c.hidden && c.ref?.startsWith("mentorship:"))
        .map((c) => c.ref!.slice(11))
        .filter(Boolean)
    ),
  ];
  if (!slugs.length) return { data: [] };
  const programs = await prisma.mentorshipProgram.findMany({
    where: { slug: { in: slugs }, deletedAt: null },
    include: { course: { select: { instructor: { select: { name: true } } } } },
  });
  const bySlug = new Map(programs.map((p) => [p.slug, p]));
  const ordered = slugs.map((slug) => bySlug.get(slug)).filter((p): p is NonNullable<typeof p> => !!p);
  return { data: await toHomeClasses(ordered) };
}

/** GET public/mentorship — every mentorship class (not deleted) for the /mentorship page: open ones first, then by start day */
export async function publicClassList(): Promise<{ data: HomeClass[] }> {
  const programs = await prisma.mentorshipProgram.findMany({
    where: { deletedAt: null },
    include: { course: { select: { instructor: { select: { name: true } } } } },
    orderBy: [{ startsOn: { sort: "asc", nulls: "last" } }, { createdAt: "desc" }],
  });
  const rows = await toHomeClasses(programs);
  return { data: [...rows.filter((c) => c.status === "open"), ...rows.filter((c) => c.status !== "open")] };
}

let cache: { at: number; value: { data: HeroSlide[] } } | null = null;

/** The slides for the home page (cached 30 s; the admin's "Save changes" clears it). */
export async function publicHero() {
  if (cache && Date.now() - cache.at < 30_000) return cache.value;
  const rows = await prisma.siteSetting.findMany({ where: { key: { in: [HERO_SLIDES_KEY, ...SLIDE_KEYS] } } });
  const get = (k: string) => rows.find((r) => r.key === k)?.value?.trim() || "";
  const config = parse(get(HERO_SLIDES_KEY));
  let data: HeroSlide[];
  if (config && config.length) {
    data = (await Promise.all(config.slice(0, MAX_SLIDES).map(resolve))).filter((s): s is HeroSlide => !!s);
  } else {
    data = [];
  }
  // nothing set (or nothing left to show): the header pictures as before
  if (!data.length) {
    data = SLIDE_KEYS.map((k) => get(k) || SITE_IMAGE_DEFAULTS[k])
      .filter(Boolean)
      .map((src, n) => ({ id: `p${n + 1}`, type: "image" as const, src, link: null, title: null, text: null }));
  }
  const value = { data: data.map((s) => ("title" in s && s.title ? { ...s, title: decodeHtmlEntities(s.title) } : s)) as HeroSlide[] };
  cache = { at: Date.now(), value };
  return value;
}

export function clearHeroCache() {
  cache = null;
}
