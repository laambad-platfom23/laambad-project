/**
 * Coupons for courses and books (Phase 2 test, A11; rules A16).
 *
 * A coupon is a percentage or a fixed amount, with an optional expiry date and usage limit, for
 * "all" items, only "courses" or only "books". The price is always computed here on the server.
 * A use is counted when an order that carries the coupon is settled (paid), once per order, and given
 * back when an admin moves a paid order to cancelled / refunded / pending.
 *
 * F6 (Decision 10): a pending order that carries the coupon and is younger than 15 minutes RESERVES a use.
 * The limit is checked against uses + reservations, under a lock on the coupon row (`holdIn`), in the same
 * transaction that writes the order; a failed or older pending order frees its use. The count at settle is
 * conditional; when the money was taken over a full limit the order still settles, the count goes one over
 * and an audit row (`coupons/<id>/over-limit`) tells the admin.
 * C5: unknown, expired, not-yet-started and full coupons all get one message (COUPON_CANNOT_BE_USED).
 * Admins manage coupons on /dashboard/coupons and can put a coupon on a pending order.
 *
 * A16 rules (all optional): only these courses / never these courses, uses per learner, a start date,
 * a minimum price, not on courses already on sale, only for learners with these e-mails.
 */
import { prisma, newId, now, type Db } from "@/lib/db";
import { Err } from "@/lib/api/errors";
import { fromMinor, toMinor, toMinorOrNull } from "@/server/money";
import { assertUuid, isUuid } from "@/lib/uuid";
import { decodeHtmlEntities } from "@/lib/html-entities";
import { rateLimit } from "@/server/rate-limit";

export type CouponTarget = "course" | "book";
export const COUPON_SCOPES = ["all", "courses", "books"] as const;
type Scope = (typeof COUPON_SCOPES)[number];

type CouponRow = NonNullable<Awaited<ReturnType<typeof prisma.coupon.findFirst>>>;

/** Order statuses that mean "paid" (course payments migrated from WooCommerce use all three). */
// F7: refund_requested is still paid (a use) until an admin decides
const PAID = ["paid", "success", "completed", "refund_requested"];

/** Migrated WooCommerce coupons are "percent", "fixed_cart" or "fixed_product"; new ones "percent" | "fixed". */
const isFixed = (c: Pick<CouponRow, "discountType" | "discountAmount">) => c.discountType !== "percent" && c.discountAmount != null;

const dollars = (minor: number) => `$${(minor / 100).toFixed(2)}`;

/** F6 / Decision 10: how long a pending order that carries a coupon keeps its use reserved. */
export const RESERVATION_MS = 15 * 60_000;

/** C5: the one answer for an unknown, expired, not-yet-started or full coupon (it does not tell which). */
export const COUPON_CANNOT_BE_USED = "this coupon cannot be used";

/** Pending orders that carry the coupon and are younger than RESERVATION_MS, except `exclude` (orders being re-priced). */
async function reserved(db: Db, couponId: string, exclude: string[]) {
  const since = new Date(now().getTime() - RESERVATION_MS);
  const notThese = exclude.length ? { id: { notIn: exclude } } : {};
  const [courses, books] = await Promise.all([
    db.payment.count({ where: { couponId, status: "pending", deletedAt: null, createdAt: { gte: since }, ...notThese } }),
    db.bookOrder.count({ where: { couponId, status: "pending", createdAt: { gte: since }, ...notThese } }),
  ]);
  return courses + books;
}

/** Uses taken plus uses reserved by young pending orders. */
async function usedOrReserved(db: Db, couponId: string, usageCount: bigint, exclude: string[]) {
  return Number(usageCount) + (await reserved(db, couponId, exclude));
}

/**
 * F6: take the coupon uses of orders about to be written, inside the transaction that writes them. Locks the
 * coupons' rows (in id order, so two checkouts wait instead of deadlocking) and refuses with 400
 * "coupon: this coupon cannot be used" when uses + reservations + the new orders go over a limit. A coupon
 * listed twice (a cart) takes two uses. `exclude`: orders already written that are being re-priced.
 * A caller that also changes an existing order row updates it first (row lock, then coupon lock, as settle does).
 */
export async function holdIn(tx: Db, couponIds: (string | null | undefined)[], opts: { exclude?: string[] } = {}) {
  const wanted = new Map<string, number>();
  for (const id of couponIds) if (id) wanted.set(id, (wanted.get(id) ?? 0) + 1);
  if (!wanted.size) return;
  const rows = await tx.$queryRaw<{ id: string; usage_count: bigint; usage_limit: bigint | null }[]>`
    SELECT id::text AS id, usage_count, usage_limit FROM coupons
    WHERE id = ANY(${[...wanted.keys()]}::uuid[]) ORDER BY id FOR UPDATE`;
  const exclude = (opts.exclude ?? []).filter(isUuid);
  for (const r of rows) {
    if (r.usage_limit == null) continue;
    const used = await usedOrReserved(tx, r.id, r.usage_count, exclude);
    if (used + (wanted.get(r.id) ?? 0) > Number(r.usage_limit)) throw Err.invalidInput(`coupon: ${COUPON_CANNOT_BE_USED}`);
  }
}

export async function findByCode(code: string | null | undefined) {
  const s = String(code ?? "").trim();
  if (!s || s.length > 191) return null;
  // codes were typed in any case on the old site: match case-insensitively
  return prisma.coupon.findFirst({ where: { code: { equals: s, mode: "insensitive" }, deletedAt: null } });
}

export type CouponResult =
  | {
      valid: true;
      coupon_id: string;
      code: string;
      discount_type: string;
      discount_percent: number;
      amount_minor: number;
      original_amount_minor: number;
      saved_minor: number;
    }
  | { valid: false; amount_minor: number; original_amount_minor: number; saved_minor: 0; message: string };

/** A course price with a lower sale price set ("not on courses already on sale"). */
export function courseOnSale(p: { isFree: boolean; price: Parameters<typeof toMinor>[0]; discountPrice: Parameters<typeof toMinor>[0] | null }) {
  return !p.isFree && p.discountPrice != null && toMinor(p.discountPrice) < toMinor(p.price);
}

/** What is being bought, and by whom (the A16 rules need it). */
export type CouponContext = {
  /** the course being bought: "only these / never these courses" */
  courseId?: string | null;
  /** the course already has a sale price: "not on sale items" */
  onSale?: boolean;
  /** the book being bought */
  bookId?: string | null;
  /** the learner: uses per learner, e-mail list */
  userId?: string | null;
  /** an order being re-priced (an admin gives it a coupon): not an earlier use */
  excludeOrderId?: string | null;
};

/**
 * Earlier uses of a coupon by one learner: paid orders, plus orders still waiting for payment for ANOTHER
 * item (a second try for the same item is not a second use). Courses and books together.
 */
async function usesBy(couponId: string, userId: string, ctx: CouponContext) {
  const notThis = ctx.excludeOrderId && isUuid(ctx.excludeOrderId) ? { id: { not: ctx.excludeOrderId } } : {};
  const [courses, books] = await Promise.all([
    prisma.payment.count({
      where: {
        couponId,
        userId,
        deletedAt: null,
        ...notThis,
        OR: [{ status: { in: PAID } }, { status: "pending", ...(ctx.courseId ? { courseId: { not: ctx.courseId } } : {}) }],
      },
    }),
    prisma.bookOrder.count({
      where: {
        couponId,
        userId,
        ...notThis,
        OR: [{ status: { in: PAID } }, { status: "pending", ...(ctx.bookId ? { bookId: { not: ctx.bookId } } : {}) }],
      },
    }),
  ]);
  return courses + books;
}

/** The price of one item after a coupon, or why the coupon does not apply. */
export async function evaluate(
  code: string | null | undefined,
  target: CouponTarget,
  originalMinor: number,
  ctx: CouponContext = {}
): Promise<CouponResult> {
  const no = (message: string): CouponResult => ({ valid: false, amount_minor: originalMinor, original_amount_minor: originalMinor, saved_minor: 0, message });
  const c = await findByCode(code);
  // C5: one answer for unknown, expired, not-yet-started and full (uses + reservations, F6) coupons. Not-yet-started
  // is the owner's extension of the spec's list (19 Dec): a start date would tell a stranger the code exists.
  if (!c || !c.isActive) return no(COUPON_CANNOT_BE_USED);
  const t = now();
  if (c.startsAt && c.startsAt > t) return no(COUPON_CANNOT_BE_USED);
  if (c.expiresAt && c.expiresAt < t) return no(COUPON_CANNOT_BE_USED);
  const exclude = ctx.excludeOrderId && isUuid(ctx.excludeOrderId) ? [ctx.excludeOrderId] : [];
  if (c.usageLimit != null && (await usedOrReserved(prisma, c.id, c.usageCount, exclude)) >= Number(c.usageLimit)) {
    return no(COUPON_CANNOT_BE_USED);
  }
  const scope = (c.appliesTo || "all") as Scope;
  if (scope === "courses" && target !== "course") return no("this coupon is for courses only");
  if (scope === "books" && target !== "book") return no("this coupon is for books only");
  if (target === "course") {
    const only = c.includedCourseIds ?? [];
    const never = c.excludedCourseIds ?? [];
    // a coupon for chosen courses never works when the course is unknown
    if (only.length && (!ctx.courseId || !only.includes(ctx.courseId))) return no("this coupon is not for this course");
    if (ctx.courseId && never.includes(ctx.courseId)) return no("this coupon is not for this course");
    if (c.excludeSaleItems && ctx.onSale) return no("this coupon does not work on courses that are already on sale");
  }
  if (c.minAmount != null && originalMinor < toMinor(c.minAmount)) {
    return no(`this coupon is for items of ${dollars(toMinor(c.minAmount))} or more`);
  }
  const emails = (c.allowedEmails ?? []).map((e) => e.trim().toLowerCase()).filter(Boolean);
  if (emails.length || c.usageLimitPerUser != null) {
    if (!ctx.userId) return no("sign in to use this coupon");
    if (emails.length) {
      const u = await prisma.user.findFirst({ where: { id: ctx.userId }, select: { email: true } });
      const mine = (u?.email ?? "").trim().toLowerCase();
      if (!mine || !emails.includes(mine)) return no("this coupon is not for your account");
    }
    if (c.usageLimitPerUser != null && (await usesBy(c.id, ctx.userId, ctx)) >= c.usageLimitPerUser) {
      return no(c.usageLimitPerUser === 1 ? "you have already used this coupon" : `you have already used this coupon ${c.usageLimitPerUser} times`);
    }
  }
  const pct = isFixed(c) ? 0 : Number(c.discountPercent ?? 0);
  const saved = Math.max(0, Math.min(originalMinor, isFixed(c) ? toMinor(c.discountAmount) : Math.floor((originalMinor * pct) / 100)));
  return {
    valid: true,
    coupon_id: c.id,
    code: c.code,
    discount_type: isFixed(c) ? "fixed" : "percent",
    discount_percent: pct,
    amount_minor: Math.max(0, originalMinor - saved),
    original_amount_minor: originalMinor,
    saved_minor: saved,
  };
}

/** C5: coupon previews per user per hour (course and book previews and cart quotes with a code share the count), with the C1 limiter. */
export const PREVIEWS_PER_HOUR = 20;

/** C5: count one coupon preview for the user; the 21st in an hour → 429. */
export async function limitPreview(userId: string) {
  await rateLimit(`coupon-preview:${userId}`, PREVIEWS_PER_HOUR, 3_600_000);
}

/** Public shape of a preview (what the checkout shows); never exposes the coupon id. */
export function previewView(r: CouponResult, currency: string) {
  if (!r.valid) return { valid: false, currency, amount_minor: r.amount_minor, original_amount_minor: r.original_amount_minor, saved_minor: 0, message: r.message };
  return {
    valid: true,
    code: r.code,
    discount_type: r.discount_type,
    discount_percent: r.discount_percent,
    currency,
    amount_minor: r.amount_minor,
    original_amount_minor: r.original_amount_minor,
    saved_minor: r.saved_minor,
  };
}

/** The order a use is counted for (the over-limit audit row names it; null: an admin enrolment without a payment row). */
export type UseOf = { kind: "course" | "book"; id: string | null };

/**
 * One more use, inside the transaction that marks the order paid (F3 settle, or a free / balance / admin
 * order written after `holdIn`), exactly once per order. F6: the count goes up only while under the limit.
 * Over a full limit the money was already taken, so the order still counts (the count goes one over) and an
 * audit row tells the admin. A failure is not swallowed: it rolls the transaction back.
 */
export async function countUseIn(couponId: string | null | undefined, tx: Db, order: UseOf) {
  if (!couponId) return;
  const t = now();
  const counted = await tx.$executeRaw`
    UPDATE coupons SET usage_count = usage_count + 1, updated_at = ${t}
    WHERE id = ${couponId}::uuid AND (usage_limit IS NULL OR usage_count < usage_limit)`;
  if (counted) return;
  const c = await tx.coupon.update({ where: { id: couponId }, data: { usageCount: { increment: 1 }, updatedAt: t } });
  console.warn(`[coupons] ${c.code} used over its limit (${c.usageCount}/${c.usageLimit}) by ${order.kind} order ${order.id}`);
  await tx.auditLog.create({
    data: {
      id: newId(),
      createdAt: t,
      method: "SETTLE",
      path: `coupons/${c.id}/over-limit`,
      statusCode: BigInt(200),
      metadata: {
        action: "coupon_over_limit",
        coupon_id: c.id,
        code: c.code,
        usage_limit: Number(c.usageLimit),
        usage_count: Number(c.usageCount),
        order: { kind: order.kind, id: order.id },
      },
    },
  });
}

/** One use back: a paid order carrying the coupon was cancelled, refunded or set back to pending. */
export async function releaseUse(couponId: string | null | undefined) {
  await releaseUseIn(couponId, prisma).catch(() => undefined);
}

/** `releaseUse` inside a transaction (F3: a status change of a paid order); a failure rolls it back. */
export async function releaseUseIn(couponId: string | null | undefined, tx: Db) {
  if (!couponId) return;
  await tx.coupon.updateMany({ where: { id: couponId, usageCount: { gt: 0 } }, data: { usageCount: { decrement: 1 }, updatedAt: now() } });
}

// ── Admin ──

/** Course titles for the "only / never these courses" lists of some coupons (one query). */
async function courseTitles(rows: CouponRow[]) {
  const ids = [...new Set(rows.flatMap((c) => [...(c.includedCourseIds ?? []), ...(c.excludedCourseIds ?? [])]))];
  if (!ids.length) return new Map<string, string>();
  const found = await prisma.course.findMany({ where: { id: { in: ids } }, select: { id: true, title: true } });
  return new Map(found.map((c) => [c.id, decodeHtmlEntities(c.title)]));
}

function view(c: CouponRow, titles: Map<string, string>) {
  const t = now();
  const expired = !!(c.expiresAt && c.expiresAt < t);
  const used = Number(c.usageCount);
  const limit = c.usageLimit == null ? null : Number(c.usageLimit);
  const courses = (ids: string[] | null | undefined) => (ids ?? []).map((id) => ({ id, title: titles.get(id) ?? "Deleted course" }));
  return {
    id: c.id,
    code: c.code,
    discount_type: isFixed(c) ? ("fixed" as const) : ("percent" as const),
    discount_percent: isFixed(c) ? null : Number(c.discountPercent ?? 0),
    /** fixed coupons, in cents */
    discount_amount: isFixed(c) ? toMinorOrNull(c.discountAmount) : null,
    applies_to: (c.appliesTo || "all") as Scope,
    expires_at: c.expiresAt?.toISOString() ?? null,
    usage_limit: limit,
    usage_count: used,
    is_active: c.isActive,
    expired,
    used_up: limit != null && used >= limit,
    created_at: c.createdAt?.toISOString() ?? null,
    // A16
    included_courses: courses(c.includedCourseIds),
    excluded_courses: courses(c.excludedCourseIds),
    usage_limit_per_user: c.usageLimitPerUser ?? null,
    starts_at: c.startsAt?.toISOString() ?? null,
    not_started: !!(c.startsAt && c.startsAt > t),
    /** cents */
    min_amount: c.minAmount == null ? null : toMinor(c.minAmount),
    exclude_sale_items: c.excludeSaleItems,
    allowed_emails: c.allowedEmails ?? [],
  };
}

export async function adminList(opts: { q?: string | null; status?: string | null; page: number; pageSize: number }) {
  const q = String(opts.q ?? "").trim().slice(0, 100);
  const t = now();
  const where = {
    deletedAt: null,
    ...(q ? { code: { contains: q, mode: "insensitive" as const } } : {}),
    ...(opts.status === "active"
      ? { isActive: true, OR: [{ expiresAt: null }, { expiresAt: { gte: t } }] }
      : opts.status === "inactive"
        ? { OR: [{ isActive: false }, { expiresAt: { lt: t } }] }
        : {}),
  };
  const [total, rows] = await Promise.all([
    prisma.coupon.count({ where }),
    prisma.coupon.findMany({
      where,
      orderBy: [{ createdAt: { sort: "desc", nulls: "last" } }, { code: "asc" }],
      skip: (opts.page - 1) * opts.pageSize,
      take: opts.pageSize,
    }),
  ]);
  const titles = await courseTitles(rows);
  return { data: rows.map((c) => view(c, titles)), total, page: opts.page };
}

type CouponInput = {
  code?: unknown;
  discount_type?: unknown;
  /** percent: 1–100; fixed: cents */
  value?: unknown;
  applies_to?: unknown;
  expires_at?: unknown;
  usage_limit?: unknown;
  is_active?: unknown;
  // A16
  included_course_ids?: unknown;
  excluded_course_ids?: unknown;
  usage_limit_per_user?: unknown;
  starts_at?: unknown;
  /** cents */
  min_amount?: unknown;
  exclude_sale_items?: unknown;
  /** a list, or one text with commas / new lines */
  allowed_emails?: unknown;
};

const EMAIL = /^[^\s@,;<>"']+@[^\s@,;<>"']+\.[^\s@,;<>"']+$/;

function cleanDate(raw: unknown, endOfDay: boolean, what: string): Date | null {
  const s = String(raw ?? "").trim();
  if (!s) return null;
  const d = new Date(/^\d{4}-\d{2}-\d{2}$/.test(s) ? `${s}T${endOfDay ? "23:59:59" : "00:00:00"}Z` : s);
  if (Number.isNaN(d.getTime())) throw Err.invalidInput(`invalid ${what}`);
  return d;
}

function cleanCourseIds(raw: unknown, what: string): string[] {
  if (raw == null || raw === "") return [];
  if (!Array.isArray(raw)) throw Err.invalidInput(`invalid ${what}`);
  const ids = [...new Set(raw.map((x) => String(x ?? "").trim().toLowerCase()).filter(Boolean))];
  if (ids.length > 300) throw Err.invalidInput(`choose at most 300 ${what}`);
  if (ids.some((id) => !isUuid(id))) throw Err.invalidInput(`invalid ${what}`);
  return ids;
}

function cleanEmails(raw: unknown): string[] {
  const parts = Array.isArray(raw) ? raw.map((x) => String(x ?? "")) : String(raw ?? "").split(/[\s,;]+/);
  const emails = [...new Set(parts.map((e) => e.trim().toLowerCase()).filter(Boolean))];
  if (emails.length > 200) throw Err.invalidInput("at most 200 e-mail addresses");
  const bad = emails.find((e) => e.length > 191 || !EMAIL.test(e));
  if (bad) throw Err.invalidInput(`not an e-mail address: ${bad.slice(0, 60)}`);
  return emails;
}

function clean(input: CouponInput, partial: boolean) {
  const out: {
    code?: string;
    discountType?: string;
    discountPercent?: ReturnType<typeof fromMinor> | number | null;
    discountAmount?: ReturnType<typeof fromMinor> | null;
    appliesTo?: string;
    expiresAt?: Date | null;
    usageLimit?: bigint | null;
    isActive?: boolean;
    includedCourseIds?: string[];
    excludedCourseIds?: string[];
    usageLimitPerUser?: number | null;
    startsAt?: Date | null;
    minAmount?: ReturnType<typeof fromMinor> | null;
    excludeSaleItems?: boolean;
    allowedEmails?: string[];
  } = {};
  if (input.code !== undefined || !partial) {
    const code = String(input.code ?? "").trim();
    if (!code) throw Err.invalidInput("enter a coupon code");
    if (code.length > 60 || /\s/.test(code)) throw Err.invalidInput("the code must be one word, up to 60 characters");
    out.code = code;
  }
  if (input.discount_type !== undefined || input.value !== undefined || !partial) {
    const type = String(input.discount_type ?? "percent") === "fixed" ? "fixed" : "percent";
    const value = Number(input.value);
    if (type === "percent") {
      if (!Number.isFinite(value) || value <= 0 || value > 100) throw Err.invalidInput("a percentage must be 1–100");
      out.discountType = "percent";
      out.discountPercent = Math.round(value * 100) / 100;
      out.discountAmount = null;
    } else {
      const cents = Math.round(value);
      if (!Number.isFinite(cents) || cents <= 0 || cents > 100_000_00) throw Err.invalidInput("enter the amount off");
      out.discountType = "fixed";
      out.discountAmount = fromMinor(cents);
      out.discountPercent = null;
    }
  }
  if (input.applies_to !== undefined) {
    const s = String(input.applies_to);
    if (!(COUPON_SCOPES as readonly string[]).includes(s)) throw Err.invalidInput("invalid 'applies to'");
    out.appliesTo = s;
  }
  if (input.expires_at !== undefined) out.expiresAt = cleanDate(input.expires_at, true, "expiry date");
  if (input.starts_at !== undefined) out.startsAt = cleanDate(input.starts_at, false, "start date");
  if (input.usage_limit !== undefined) {
    const s = String(input.usage_limit ?? "").trim();
    if (!s) out.usageLimit = null;
    else {
      const n = Math.floor(Number(s));
      if (!Number.isFinite(n) || n < 1 || n > 1_000_000) throw Err.invalidInput("the usage limit must be a positive number");
      out.usageLimit = BigInt(n);
    }
  }
  if (input.usage_limit_per_user !== undefined) {
    const s = String(input.usage_limit_per_user ?? "").trim();
    if (!s) out.usageLimitPerUser = null;
    else {
      const n = Math.floor(Number(s));
      if (!Number.isFinite(n) || n < 1 || n > 1000) throw Err.invalidInput("uses per learner must be 1–1000");
      out.usageLimitPerUser = n;
    }
  }
  if (input.min_amount !== undefined) {
    const s = String(input.min_amount ?? "").trim();
    if (!s || Number(s) === 0) out.minAmount = null;
    else {
      const cents = Math.round(Number(s));
      if (!Number.isFinite(cents) || cents < 0 || cents > 100_000_00) throw Err.invalidInput("invalid minimum price");
      out.minAmount = fromMinor(cents);
    }
  }
  if (input.included_course_ids !== undefined) out.includedCourseIds = cleanCourseIds(input.included_course_ids, "courses");
  if (input.excluded_course_ids !== undefined) out.excludedCourseIds = cleanCourseIds(input.excluded_course_ids, "excluded courses");
  if (input.exclude_sale_items !== undefined) out.excludeSaleItems = !!input.exclude_sale_items;
  if (input.allowed_emails !== undefined) out.allowedEmails = cleanEmails(input.allowed_emails);
  if (input.is_active !== undefined) out.isActive = !!input.is_active;
  return out;
}

/** Rules that look at the whole coupon (after a partial edit is merged): dates in order, course lists. */
async function checkRules(
  merged: { startsAt: Date | null; expiresAt: Date | null; includedCourseIds: string[]; excludedCourseIds: string[] },
  data: { includedCourseIds?: string[]; excludedCourseIds?: string[] }
) {
  if (merged.startsAt && merged.expiresAt && merged.startsAt > merged.expiresAt) {
    throw Err.invalidInput("the start date must be before the expiry date");
  }
  if (merged.includedCourseIds.some((id) => merged.excludedCourseIds.includes(id))) {
    throw Err.invalidInput("a course cannot be both included and excluded");
  }
  // only courses that exist (a deleted course is dropped from a list that is being saved)
  for (const key of ["includedCourseIds", "excludedCourseIds"] as const) {
    const ids = data[key];
    if (!ids?.length) continue;
    const found = await prisma.course.findMany({ where: { id: { in: ids }, deletedAt: null }, select: { id: true } });
    const ok = new Set(found.map((c) => c.id));
    data[key] = ids.filter((id) => ok.has(id));
  }
}

export async function adminCreate(input: CouponInput) {
  const data = clean(input, false);
  await checkRules(
    {
      startsAt: data.startsAt ?? null,
      expiresAt: data.expiresAt ?? null,
      includedCourseIds: data.includedCourseIds ?? [],
      excludedCourseIds: data.excludedCourseIds ?? [],
    },
    data
  );
  const t = now();
  const existing = await prisma.coupon.findFirst({ where: { code: { equals: data.code!, mode: "insensitive" } } });
  if (existing && !existing.deletedAt) throw Err.conflict("coupon_exists", "a coupon with this code already exists");
  const fields = {
    code: data.code!,
    discountType: data.discountType!,
    discountPercent: data.discountPercent ?? null,
    discountAmount: data.discountAmount ?? null,
    appliesTo: data.appliesTo ?? "all",
    expiresAt: data.expiresAt ?? null,
    usageLimit: data.usageLimit ?? null,
    isActive: data.isActive ?? true,
    includedCourseIds: data.includedCourseIds ?? [],
    excludedCourseIds: data.excludedCourseIds ?? [],
    usageLimitPerUser: data.usageLimitPerUser ?? null,
    startsAt: data.startsAt ?? null,
    minAmount: data.minAmount ?? null,
    excludeSaleItems: data.excludeSaleItems ?? false,
    allowedEmails: data.allowedEmails ?? [],
    updatedAt: t,
  };
  // a deleted coupon keeps its (unique) code: bring it back with the new settings and a fresh count
  const row = existing
    ? await prisma.coupon.update({ where: { id: existing.id }, data: { ...fields, deletedAt: null, usageCount: BigInt(0) } })
    : await prisma.coupon.create({ data: { id: newId(), createdAt: t, ...fields } });
  return view(row, await courseTitles([row]));
}

export async function adminUpdate(id: string, input: CouponInput) {
  assertUuid(id, "coupon not found");
  const c = await prisma.coupon.findFirst({ where: { id, deletedAt: null } });
  if (!c) throw Err.notFound("coupon not found");
  const data = clean(input, true);
  await checkRules(
    {
      startsAt: data.startsAt !== undefined ? data.startsAt : c.startsAt,
      expiresAt: data.expiresAt !== undefined ? data.expiresAt : c.expiresAt,
      includedCourseIds: data.includedCourseIds ?? c.includedCourseIds ?? [],
      excludedCourseIds: data.excludedCourseIds ?? c.excludedCourseIds ?? [],
    },
    data
  );
  if (data.code && data.code.toLowerCase() !== c.code.toLowerCase()) {
    const taken = await prisma.coupon.findFirst({ where: { code: { equals: data.code, mode: "insensitive" }, id: { not: id } } });
    if (taken) throw Err.conflict("coupon_exists", "a coupon with this code already exists");
  }
  const row = await prisma.coupon.update({ where: { id }, data: { ...data, updatedAt: now() } });
  return view(row, await courseTitles([row]));
}

export async function adminDelete(id: string) {
  assertUuid(id, "coupon not found");
  const c = await prisma.coupon.findFirst({ where: { id, deletedAt: null } });
  if (!c) throw Err.notFound("coupon not found");
  // soft delete: orders that used it keep their history
  await prisma.coupon.update({ where: { id }, data: { deletedAt: now(), isActive: false, updatedAt: now() } });
  return { ok: true };
}
