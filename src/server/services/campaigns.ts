/**
 * A18 — Global discount campaigns: "20 % off every course from 1 to 7 December", with an optional homepage
 * slide and pop-up. A campaign can also be an announcement only (0 %).
 *
 * Prices: every course price goes through withLegacyPrice() and every book price through books.priceMinor();
 * both apply the best running campaign from a small in-memory list, refreshed at most once a minute
 * (warmCampaigns() runs at the start of every API request), so the card, the checkout, WaafiPay and the
 * manual EVC order all use the same price. A campaign never raises a price: the lower of the course's own
 * sale price and the campaign price wins.
 */
import { Prisma } from "@prisma/client";
import { prisma, newId, now } from "@/lib/db";
import { Err } from "@/lib/api/errors";
import { can, type AuthUser } from "@/lib/auth/request";
import { assertUuid } from "@/lib/uuid";

type Active = { id: string; percentOff: number; discountType: string; discountAmount: Prisma.Decimal | null; appliesTo: string; courseIds: string[]; startsAt: Date; endsAt: Date };
export const DISCOUNT_TYPES = ["percent", "amount_off", "fixed_price"] as const;
let cache: { at: number; list: Active[] } = { at: 0, list: [] };

/** refresh the running campaigns (at most once a minute; never throws) */
export async function warmCampaigns(force = false) {
  // A45: 15 s (was a minute) so a campaign switched off stops discounting on every server quickly
  if (!force && Date.now() - cache.at < 15_000) return;
  try {
    const t = now();
    const rows = await prisma.campaign.findMany({
      where: {
        deletedAt: null,
        isActive: true,
        endsAt: { gt: t },
        startsAt: { lt: new Date(t.getTime() + 120_000) },
        OR: [{ discountType: "percent", percentOff: { gt: 0 } }, { discountType: { in: ["amount_off", "fixed_price"] }, discountAmount: { gt: 0 } }],
      },
      select: { id: true, percentOff: true, discountType: true, discountAmount: true, appliesTo: true, courseIds: true, startsAt: true, endsAt: true },
    });
    cache = { at: Date.now(), list: rows };
  } catch (e) {
    // table missing (SQL not applied yet) or a DB hiccup: no campaign discount, prices stay as they are
    cache = { at: Date.now(), list: [] };
    console.error("[campaigns] load failed:", (e as { code?: string })?.code ?? (e as Error)?.message);
  }
}

function covers(c: Active, kind: "course" | "book", id: string, at: number) {
  if (c.startsAt.getTime() > at || c.endsAt.getTime() <= at) return false;
  if (kind === "course" && c.appliesTo === "books") return false;
  if (kind === "book" && c.appliesTo === "courses") return false;
  // a campaign limited to some courses never covers books
  if (c.courseIds.length && (kind === "book" || !c.courseIds.includes(id))) return false;
  return true;
}

/** the best % off running now for this course / book (0 = none) — % campaigns only */
export function campaignPercent(kind: "course" | "book", id: string, at = Date.now()): number {
  let best = 0;
  for (const c of cache.list) if (c.discountType === "percent" && covers(c, kind, id, at)) best = Math.max(best, c.percentOff);
  return best;
}

/**
 * A22: the lowest price (cents) the running campaigns give this course / book: % off, $ off or a fixed
 * price ("every course $10"). A campaign never raises a price; the list price comes back when none applies.
 */
export function campaignPrice(kind: "course" | "book", id: string, listCents: number, at = Date.now()): number {
  let best = listCents;
  if (listCents <= 0) return listCents;
  for (const c of cache.list) {
    if (!covers(c, kind, id, at)) continue;
    const amount = c.discountAmount != null ? Math.round(Number(c.discountAmount) * 100) : 0;
    const p =
      c.discountType === "amount_off" ? Math.max(0, listCents - amount) : c.discountType === "fixed_price" ? Math.min(listCents, amount) : applyPercent(listCents, c.percentOff);
    if (p < best) best = p;
  }
  return best;
}

/** cents after the campaign (never below 0, rounded to the cent) */
export function applyPercent(cents: number, percent: number) {
  if (!percent || cents <= 0) return cents;
  return Math.max(0, Math.round((cents * (100 - percent)) / 100));
}

// ───────────────────────── admin ─────────────────────────

type Input = {
  title?: unknown;
  percent_off?: unknown;
  discount_type?: unknown;
  discount_amount?: unknown;
  applies_to?: unknown;
  course_ids?: unknown;
  starts_at?: unknown;
  ends_at?: unknown;
  is_active?: unknown;
  show_slider?: unknown;
  show_popup?: unknown;
  headline?: unknown;
  message?: unknown;
  image_url?: unknown;
  cta_label?: unknown;
  cta_link?: unknown;
  slider_style?: unknown;
  popup_style?: unknown;
};

/** A20: the designs an admin can pick for the home page slide and the pop-up */
export const SLIDER_STYLES = ["gradient", "light", "image", "strip"] as const;
export const POPUP_STYLES = ["classic", "split", "dark", "coupon"] as const;
const pick = <T extends readonly string[]>(list: T, v: unknown, fallback: T[number]): T[number] =>
  (list as readonly string[]).includes(String(v)) ? (String(v) as T[number]) : fallback;

function clean(input: Input, current?: { startsAt: Date; endsAt: Date }) {
  const title = String(input.title ?? "").trim();
  if (!title) throw Err.invalidInput("give the campaign a name");
  const percent = Number(input.percent_off ?? 0);
  if (!Number.isInteger(percent) || percent < 0 || percent > 90) throw Err.invalidInput("the discount must be a whole number from 0 to 90 %");
  const discountType = (DISCOUNT_TYPES as readonly string[]).includes(String(input.discount_type)) ? String(input.discount_type) : "percent";
  const amountCents = Math.round(Number(input.discount_amount ?? 0) * 100);
  if (discountType !== "percent" && (!Number.isFinite(amountCents) || amountCents <= 0 || amountCents > 10_000_00)) {
    throw Err.invalidInput(discountType === "fixed_price" ? "write the price every item costs (e.g. 10)" : "write how many dollars to take off (e.g. 5)");
  }
  const appliesTo = ["all", "courses", "books"].includes(String(input.applies_to)) ? String(input.applies_to) : "all";
  const courseIds = Array.isArray(input.course_ids) ? [...new Set(input.course_ids.map(String))] : [];
  for (const c of courseIds) assertUuid(c, "a course was not found");
  const startsAt = input.starts_at ? new Date(String(input.starts_at)) : current?.startsAt;
  const endsAt = input.ends_at ? new Date(String(input.ends_at)) : current?.endsAt;
  if (!startsAt || Number.isNaN(startsAt.getTime())) throw Err.invalidInput("choose when the campaign starts");
  if (!endsAt || Number.isNaN(endsAt.getTime())) throw Err.invalidInput("choose when the campaign ends");
  if (endsAt <= startsAt) throw Err.invalidInput("the campaign must end after it starts");
  const link = String(input.cta_link ?? "").trim();
  if (link && !(link.startsWith("/") && !link.startsWith("//")) && !/^https:\/\//i.test(link)) throw Err.invalidInput("the button link must start with / or https://");
  const image = String(input.image_url ?? "").trim();
  if (image && !/^https:\/\//i.test(image) && !image.startsWith("/")) throw Err.invalidInput("the image must be an uploaded image");
  return {
    title: title.slice(0, 160),
    percentOff: discountType === "percent" ? percent : 0,
    discountType,
    discountAmount: discountType === "percent" ? null : new Prisma.Decimal(amountCents).div(100),
    appliesTo,
    courseIds: appliesTo === "books" ? [] : courseIds,
    startsAt,
    endsAt,
    isActive: input.is_active === undefined ? true : !!input.is_active,
    showSlider: input.show_slider === undefined ? true : !!input.show_slider,
    showPopup: !!input.show_popup,
    headline: String(input.headline ?? "").trim().slice(0, 200) || null,
    message: String(input.message ?? "").trim().slice(0, 2000) || null,
    imageUrl: image.slice(0, 1024) || null,
    ctaLabel: String(input.cta_label ?? "").trim().slice(0, 60) || null,
    ctaLink: link.slice(0, 500) || null,
    sliderStyle: pick(SLIDER_STYLES, input.slider_style, "gradient"),
    popupStyle: pick(POPUP_STYLES, input.popup_style, "classic"),
  };
}

type Row = Awaited<ReturnType<typeof prisma.campaign.findMany>>[number];
function view(c: Row) {
  const t = Date.now();
  const state = !c.isActive ? "off" : c.endsAt.getTime() <= t ? "ended" : c.startsAt.getTime() > t ? "scheduled" : "running";
  return {
    id: c.id,
    title: c.title,
    percent_off: c.percentOff,
    discount_type: c.discountType,
    discount_amount: c.discountAmount != null ? Number(c.discountAmount) : null,
    applies_to: c.appliesTo,
    course_ids: c.courseIds,
    starts_at: c.startsAt.toISOString(),
    ends_at: c.endsAt.toISOString(),
    is_active: c.isActive,
    show_slider: c.showSlider,
    show_popup: c.showPopup,
    headline: c.headline,
    message: c.message,
    image_url: c.imageUrl,
    cta_label: c.ctaLabel,
    cta_link: c.ctaLink,
    slider_style: c.sliderStyle,
    popup_style: c.popupStyle,
    state,
  };
}

const requireAdmin = (u: AuthUser) => {
  if (!can(u, "discounts")) throw Err.forbidden(); // A82: admin, editor, staff
};

export async function list(user: AuthUser) {
  requireAdmin(user);
  const rows = await prisma.campaign.findMany({ where: { deletedAt: null }, orderBy: [{ startsAt: "desc" }] });
  return { data: rows.map(view) };
}

export async function create(user: AuthUser, input: Input) {
  requireAdmin(user);
  const data = clean(input);
  const t = now();
  const row = await prisma.campaign.create({ data: { id: newId(), ...data, createdBy: user.user_id, createdAt: t, updatedAt: t } });
  await warmCampaigns(true);
  return view(row);
}

export async function update(user: AuthUser, id: string, input: Input) {
  requireAdmin(user);
  assertUuid(id, "campaign not found");
  const cur = await prisma.campaign.findFirst({ where: { id, deletedAt: null } });
  if (!cur) throw Err.notFound("campaign not found");
  const data = clean({ ...view(cur), ...input }, cur);
  const row = await prisma.campaign.update({ where: { id }, data: { ...data, updatedAt: now() } });
  await warmCampaigns(true);
  return view(row);
}

export async function remove(user: AuthUser, id: string) {
  requireAdmin(user);
  assertUuid(id, "campaign not found");
  await prisma.campaign.updateMany({ where: { id, deletedAt: null }, data: { deletedAt: now(), isActive: false } });
  await warmCampaigns(true);
  return { ok: true };
}

/** public: the running campaigns for the homepage slider / pop-up */
export async function publicActive() {
  const t = now();
  const rows = await prisma.campaign.findMany({
    where: { deletedAt: null, isActive: true, startsAt: { lte: t }, endsAt: { gt: t }, OR: [{ showSlider: true }, { showPopup: true }] },
    orderBy: [{ percentOff: "desc" }, { startsAt: "desc" }],
    take: 8,
  });
  return {
    data: rows.map((c) => ({
      id: c.id,
      title: c.title,
      percent_off: c.percentOff,
      discount_type: c.discountType,
      discount_amount: c.discountAmount != null ? Number(c.discountAmount) : null,
      applies_to: c.appliesTo,
      ends_at: c.endsAt.toISOString(),
      show_slider: c.showSlider,
      show_popup: c.showPopup,
      headline: c.headline || c.title,
      message: c.message,
      image_url: c.imageUrl,
      cta_label: c.ctaLabel || (c.appliesTo === "books" ? "See the books" : "Browse courses"),
      cta_link: c.ctaLink || (c.appliesTo === "books" ? "/books" : "/courses"),
      slider_style: c.sliderStyle,
      popup_style: c.popupStyle,
    })),
  };
}

/**
 * A45 — one short code for "the prices shown to visitors": it changes when a campaign, a course sale price, a
 * book, a diploma or an exam prep is saved, and when a campaign or a sale starts or ends by its dates.
 */
let versionCache: { at: number; v: string } | null = null;
export async function priceVersion() {
  if (versionCache && Date.now() - versionCache.at < 5_000) return { v: versionCache.v };
  try {
    const rows = await prisma.$queryRaw<{ v: string }[]>`
      SELECT md5(concat_ws('|',
        (SELECT max(updated_at)::text FROM campaigns),
        (SELECT string_agg(id::text, ',' ORDER BY id) FROM campaigns
          WHERE deleted_at IS NULL AND is_active AND starts_at <= now() AND ends_at > now()),
        (SELECT max(updated_at)::text FROM course_pricing),
        (SELECT count(*)::text FROM course_pricing WHERE is_active AND deleted_at IS NULL AND discount_price IS NOT NULL
          AND (start_date IS NULL OR start_date <= now()) AND (end_date IS NULL OR end_date > now())),
        (SELECT max(updated_at)::text FROM books),
        (SELECT max(updated_at)::text FROM bundles),
        (SELECT max(updated_at)::text FROM exam_preps)
      )) AS v`;
    versionCache = { at: Date.now(), v: rows[0]?.v ?? "0" };
  } catch {
    versionCache = { at: Date.now(), v: versionCache?.v ?? "0" };
  }
  return { v: versionCache.v };
}
