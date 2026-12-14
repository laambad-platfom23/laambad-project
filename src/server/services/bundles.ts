/**
 * A5 — Course bundles (diplomas): several courses sold together. Buying a bundle (WaafiPay, or a manual
 * EVC request approved by an admin) opens every course of the bundle for the student.
 * Price = sale_price when set, else price. The two diplomas of the old site were imported as drafts.
 */
import { prisma, newId, now, type Db } from "@/lib/db";
import { ApiError, Err } from "@/lib/api/errors";
import { can, requireRole, type AuthUser } from "@/lib/auth/request";
import { fromMinor, toMinor } from "@/server/money";
import { isWaafiPayConfigured, normalizeSomaliMobile } from "@/server/waafipay";
import { assertSettleable, settlePaid } from "./settle";
import { onlyRow, waafiCheckout } from "./waafi-checkout";
import { findBestEnrollment, hasCourseAccess } from "@/server/enrollment-status";
import { assertUuid, isUuid } from "@/lib/uuid";
import { decodeHtmlEntities } from "@/lib/html-entities";
import { courseCoverUrl } from "./courses";
import { withLegacyPrice } from "@/server/legacy-prices";
import { slugify } from "./learning-paths";
import { notify } from "@/server/notify";

type BundleRow = NonNullable<Awaited<ReturnType<typeof load>>>;
async function load(where: { id?: string; slug?: string }) {
  return prisma.bundle.findFirst({
    where: { ...where, deletedAt: null },
    include: {
      courses: {
        orderBy: { sortOrder: "asc" },
        include: {
          course: {
            select: {
              id: true,
              title: true,
              slug: true,
              status: true,
              deletedAt: true,
              legacyThumbnailId: true,
              coverUrl: true,
              instructor: { select: { id: true, name: true } },
              pricing: { where: { isActive: true, deletedAt: null }, take: 1 },
            },
          },
        },
      },
    },
  });
}

const priceMinor = (b: { price: unknown; salePrice: unknown }) =>
  b.salePrice !== null && b.salePrice !== undefined ? toMinor(b.salePrice as never) : toMinor(b.price as never);

/**
 * A45 — what a diploma contains: topics (sections), lessons, total hours, and the reviews of its courses
 * (approved ones), in total and per course. A few grouped queries for all the courses at once.
 */
export type BundleStats = {
  sections: number;
  lessons: number;
  seconds: number;
  reviews: number;
  rating: number | null;
  per_course: Record<string, { sections: number; lessons: number; seconds: number; reviews: number; rating: number | null }>;
};
async function bundleStats(courseIds: string[]): Promise<BundleStats> {
  const per: BundleStats["per_course"] = {};
  for (const id of courseIds) per[id] = { sections: 0, lessons: 0, seconds: 0, reviews: 0, rating: null };
  if (!courseIds.length) return { sections: 0, lessons: 0, seconds: 0, reviews: 0, rating: null, per_course: per };
  const [secs, lessons, reviews] = await Promise.all([
    prisma.section.groupBy({ by: ["courseId"], where: { courseId: { in: courseIds }, deletedAt: null }, _count: { _all: true } }),
    prisma.$queryRaw<{ course_id: string; n: number; secs: number }[]>`
      SELECT s.course_id::text, count(*)::int AS n, coalesce(sum(l.duration_seconds), 0)::int AS secs
        FROM lessons l JOIN sections s ON s.id = l.section_id AND s.deleted_at IS NULL
       WHERE l.deleted_at IS NULL AND s.course_id = ANY(${courseIds}::uuid[])
       GROUP BY s.course_id`,
    prisma.courseReview.groupBy({
      by: ["courseId"],
      where: { courseId: { in: courseIds }, deletedAt: null, isApproved: true },
      _count: { _all: true },
      _avg: { rating: true },
    }),
  ]);
  for (const r of secs) per[r.courseId].sections = r._count._all;
  for (const r of lessons) if (per[r.course_id]) Object.assign(per[r.course_id], { lessons: r.n, seconds: r.secs });
  for (const r of reviews) per[r.courseId] = { ...per[r.courseId], reviews: r._count._all, rating: r._avg.rating == null ? null : Number(r._avg.rating) };
  const list = Object.values(per);
  const reviewCount = list.reduce((n, c) => n + c.reviews, 0);
  const ratingSum = list.reduce((n, c) => n + (c.rating ?? 0) * c.reviews, 0);
  return {
    sections: list.reduce((n, c) => n + c.sections, 0),
    lessons: list.reduce((n, c) => n + c.lessons, 0),
    seconds: list.reduce((n, c) => n + c.seconds, 0),
    reviews: reviewCount,
    rating: reviewCount ? Math.round((ratingSum / reviewCount) * 10) / 10 : null,
    per_course: per,
  };
}

function view(b: BundleRow, extra?: { owned?: boolean; pending?: boolean; owned_courses?: number; stats?: BundleStats }) {
  const courses = b.courses
    .filter((bc) => bc.course && !bc.course.deletedAt)
    .map((bc) => {
      const p = withLegacyPrice(bc.course.pricing[0] ?? null);
      return {
        id: bc.course.id,
        title: decodeHtmlEntities(bc.course.title),
        slug: bc.course.slug,
        status: bc.course.status,
        instructor_name: bc.course.instructor?.name ?? null,
        instructor_id: bc.course.instructor?.id ?? null,
        cover_url: courseCoverUrl(bc.course),
        price: p ? (p.isFree ? 0 : toMinor(p.discountPrice ?? p.price)) : 0,
      };
    });
  const value = courses.reduce((s, c) => s + c.price, 0);
  return {
    id: b.id,
    title: b.title,
    slug: b.slug,
    description: b.description,
    // A45: "What will be covered" — one point per line
    covers: (b.covers ?? "")
      .split(/\r?\n/)
      .map((x) => x.replace(/^[\s•*–-]+/, "").trim())
      .filter(Boolean),
    cover_url: b.coverUrl ?? courses.find((c) => c.cover_url)?.cover_url ?? null,
    /** A52: intro video on the diploma page */
    intro_video_url: b.introVideoUrl ?? null,
    price: toMinor(b.price),
    sale_price: b.salePrice !== null ? toMinor(b.salePrice) : null,
    effective_price: priceMinor(b),
    courses_value: value, // what the courses cost one by one
    currency: b.currency,
    status: b.status,
    course_count: courses.length,
    courses,
    ...extra,
  };
}

async function ownership(userId: string, b: BundleRow) {
  const ids = b.courses.map((c) => c.courseId);
  const [orders, enrolled] = await Promise.all([
    prisma.bundleOrder.findMany({ where: { userId, bundleId: b.id, status: { in: ["paid", "pending"] } }, select: { status: true } }),
    prisma.enrollment.findMany({ where: { userId, courseId: { in: ids }, deletedAt: null }, select: { courseId: true, status: true, paymentStatus: true, completedAt: true } }),
  ]);
  const have = new Set(enrolled.filter((e) => hasCourseAccess(e)).map((e) => e.courseId));
  return {
    owned: orders.some((o) => o.status === "paid") || (ids.length > 0 && ids.every((id) => have.has(id))),
    pending: orders.some((o) => o.status === "pending"),
    owned_courses: ids.filter((id) => have.has(id)).length,
  };
}

export async function listBundles(user: AuthUser | null) {
  const admin = can(user, "catalog");
  const ids = await prisma.bundle.findMany({
    where: { deletedAt: null, ...(admin ? {} : { status: "published" }) },
    orderBy: { createdAt: "desc" },
    select: { id: true },
  });
  const out = [];
  for (const { id } of ids) {
    const b = await load({ id });
    if (!b) continue;
    out.push(user ? view(b, await ownership(user.user_id, b)) : view(b));
  }
  return out;
}

export async function getBundle(user: AuthUser | null, slugOrId: string) {
  const b = await load(isUuid(slugOrId) ? { id: slugOrId } : { slug: slugOrId });
  if (!b || (b.status !== "published" && !can(user, "catalog"))) throw Err.notFound("bundle not found");
  // A45: sections, lessons, hours and reviews for the landing page
  const stats = await bundleStats(b.courses.filter((c) => c.course && !c.course.deletedAt).map((c) => c.courseId));
  return user ? view(b, { ...(await ownership(user.user_id, b)), stats }) : view(b, { stats });
}

// ── admin ──
type BundleInput = {
  title?: string;
  slug?: string;
  description?: string | null;
  /** A45: one point per line */
  covers?: string | string[] | null;
  cover_url?: string | null;
  /** A52: https link (YouTube, Vimeo, VdoCipher, MP4 …) */
  intro_video_url?: string | null;
  price?: number; // cents
  sale_price?: number | null; // cents
  status?: string;
  course_ids?: string[];
};

async function uniqueSlug(base: string, exceptId?: string) {
  let slug = slugify(base);
  for (let i = 2; i < 50; i++) {
    if (!(await prisma.bundle.findFirst({ where: { slug, ...(exceptId ? { id: { not: exceptId } } : {}) } }))) return slug;
    slug = `${slugify(base)}-${i}`;
  }
  return `${slugify(base)}-${newId().slice(0, 6)}`;
}

function cents(v: unknown, field: string) {
  const n = Math.round(Number(v));
  if (!Number.isFinite(n) || n < 0 || n > 100_000_00) throw Err.invalidInput(`invalid ${field}`);
  return n;
}

async function validCourses(ids: unknown) {
  if (!Array.isArray(ids)) throw Err.invalidInput("course_ids must be a list");
  const list = [...new Set(ids.map(String))].slice(0, 40);
  if (list.some((id) => !isUuid(id))) throw Err.invalidInput("unknown course");
  const found = await prisma.course.count({ where: { id: { in: list }, deletedAt: null } });
  if (found !== list.length) throw Err.invalidInput("unknown course");
  return list;
}

export async function saveBundle(user: AuthUser, id: string | null, input: BundleInput) {
  if (!can(user, "catalog")) throw Err.forbidden();
  const existing = id ? await prisma.bundle.findFirst({ where: { id: assertUuid(id, "bundle not found"), deletedAt: null } }) : null;
  if (id && !existing) throw Err.notFound("bundle not found");
  const data: Record<string, unknown> = {};
  if (input.title !== undefined) {
    const t = String(input.title).trim().slice(0, 255);
    if (!t) throw Err.invalidInput("title is required");
    data.title = t;
  }
  if (!existing && !data.title) throw Err.invalidInput("title is required");
  if (input.description !== undefined) data.description = input.description ? String(input.description).slice(0, 20_000) : null;
  if (input.covers !== undefined) {
    const lines = (Array.isArray(input.covers) ? input.covers.map(String) : String(input.covers ?? "").split(/\r?\n/))
      .map((x) => x.trim())
      .filter(Boolean)
      .slice(0, 40);
    data.covers = lines.length ? lines.join("\n").slice(0, 10_000) : null;
  }
  if (input.cover_url !== undefined) {
    const c = String(input.cover_url ?? "").trim();
    if (c && !/^https?:\/\//i.test(c) && !c.startsWith("/")) throw Err.invalidInput("cover must be a URL");
    data.coverUrl = c || null;
  }
  if (input.intro_video_url !== undefined) {
    const v = String(input.intro_video_url ?? "").trim();
    if (v && (!/^https:\/\/\S+$/i.test(v) || v.length > 1024)) throw Err.invalidInput("the intro video must be an https:// link");
    data.introVideoUrl = v || null;
  }
  if (input.price !== undefined) data.price = fromMinor(cents(input.price, "price"));
  if (input.sale_price !== undefined) data.salePrice = input.sale_price === null ? null : fromMinor(cents(input.sale_price, "sale price"));
  if (input.status !== undefined) {
    if (!["draft", "published"].includes(String(input.status))) throw Err.invalidInput("invalid status");
    data.status = String(input.status);
  }
  const courseIds = input.course_ids !== undefined ? await validCourses(input.course_ids) : null;
  const t = now();
  const bundleId = existing?.id ?? newId();
  if ((data.status ?? existing?.status) === "published") {
    const count = courseIds ? courseIds.length : await prisma.bundleCourse.count({ where: { bundleId } });
    if (count < 2) throw Err.invalidInput("a bundle needs at least 2 courses before publishing");
  }
  const ops = [];
  if (existing) ops.push(prisma.bundle.update({ where: { id: bundleId }, data: { ...data, updatedAt: t } }));
  else
    ops.push(
      prisma.bundle.create({
        data: { id: bundleId, slug: await uniqueSlug(input.slug?.trim() || String(data.title)), createdBy: user.user_id, createdAt: t, updatedAt: t, ...(data as { title: string }) },
      })
    );
  if (courseIds) {
    ops.push(prisma.bundleCourse.deleteMany({ where: { bundleId } }) as never);
    ops.push(prisma.bundleCourse.createMany({ data: courseIds.map((courseId, i) => ({ bundleId, courseId, sortOrder: i })) }) as never);
  }
  await prisma.$transaction(ops);
  return getBundle(user, bundleId);
}

export async function deleteBundle(user: AuthUser, id: string) {
  if (!can(user, "catalog")) throw Err.forbidden();
  assertUuid(id, "bundle not found");
  const b = await prisma.bundle.findFirst({ where: { id, deletedAt: null } });
  if (!b) throw Err.notFound("bundle not found");
  await prisma.bundle.update({ where: { id }, data: { deletedAt: now(), status: "draft", updatedAt: now() } });
  return { ok: true };
}

/** Open every course of the bundle for the student (keeps access they already have). */
export async function grantBundle(userId: string, bundleId: string, orderId: string) {
  const b = await openBundle(userId, bundleId);
  if (b) notifyBundleOpen(userId, orderId, b);
}

/**
 * The enrolment part of `grantBundle`, without the message, on any client (F3: inside the settle
 * transaction). Returns what the message needs, or null when the bundle is gone.
 */
export async function openBundle(userId: string, bundleId: string, db: Db = prisma) {
  const b = await db.bundle.findFirst({
    where: { id: bundleId, deletedAt: null },
    select: { title: true, courses: { select: { courseId: true }, orderBy: { sortOrder: "asc" } } },
  });
  if (!b) return null;
  const t = now();
  for (const bc of b.courses) {
    const e = await findBestEnrollment(userId, bc.courseId, db);
    if (e && hasCourseAccess(e)) continue;
    if (e) await db.enrollment.update({ where: { id: e.id }, data: { status: "active", paymentStatus: "paid", updatedAt: t } });
    else
      await db.enrollment.create({
        data: { id: newId(), userId, courseId: bc.courseId, status: "active", paymentStatus: "paid", enrolledAt: t, createdAt: t, updatedAt: t },
      });
  }
  return { title: b.title, courseCount: b.courses.length };
}

/** "Your diploma is open" (in-app + e-mail). */
export function notifyBundleOpen(userId: string, orderId: string, b: { title: string; courseCount: number }) {
  notify({
    userId,
    kind: "bundle",
    ref: orderId,
    title: `Your diploma is open: ${b.title}`,
    body: `All ${b.courseCount} courses of "${b.title}" are now open for you.`,
    link: "/dashboard/my-courses",
    email: {
      subject: `"${b.title}" is open`,
      lines: [`Your payment was confirmed. All ${b.courseCount} courses of "${b.title}" are now open.`, "Start with the first course whenever you are ready."],
      cta: "Go to my courses",
    },
  });
}

async function buyable(user: AuthUser, bundleId: string) {
  assertUuid(bundleId, "bundle not found");
  const b = await load({ id: bundleId });
  if (!b || b.status !== "published") throw Err.notFound("bundle not found");
  const own = await ownership(user.user_id, b);
  if (own.owned) throw Err.conflict("already_owned", "you already have all courses of this bundle");
  return b;
}

const orderView = (o: { id: string; bundleId: string; amount: unknown; currency: string; status: string; provider: string }) => ({
  id: o.id,
  bundle_id: o.bundleId,
  amount: toMinor(o.amount as never),
  currency: o.currency,
  status: o.status,
  provider: o.provider,
});

/** Free bundle: open it right away. */
export async function enrollFree(user: AuthUser, bundleId: string) {
  const b = await buyable(user, bundleId);
  if (priceMinor(b) > 0) throw Err.paymentRequired();
  const t = now();
  const row = await prisma.bundleOrder.create({
    data: { id: newId(), bundleId, userId: user.user_id, amount: 0, currency: b.currency, status: "paid", provider: "free", paidAt: t, createdAt: t, updatedAt: t },
  });
  await grantBundle(user.user_id, bundleId, row.id);
  return orderView(row);
}

export async function payWithWaafi(user: AuthUser, bundleId: string, input: { phone?: string }) {
  const b = await buyable(user, bundleId);
  const amount = priceMinor(b);
  if (amount === 0) return { ...(await enrollFree(user, bundleId)), outcome: "approved" as const, message: "Enrolled" };
  if (!isWaafiPayConfigured()) throw new ApiError(503, "waafipay_not_configured", "WaafiPay is not available right now. Please use manual payment.");
  if (b.currency.toUpperCase() !== "USD") throw Err.invalidInput("WaafiPay accepts USD only");
  const msisdn = normalizeSomaliMobile(input.phone);
  if (!msisdn) throw Err.invalidInput("enter a valid Somali mobile number (e.g. 61 234 5678)");
  const t = now();
  const recent = await prisma.bundleOrder.findMany({
    where: { userId: user.user_id, provider: "wafi", createdAt: { gte: new Date(t.getTime() - 10 * 60_000) } },
    select: { bundleId: true, status: true, createdAt: true },
  });
  if (recent.length >= 5) throw new ApiError(429, "too_many_attempts", "Too many payment attempts. Please wait a few minutes.");
  if (recent.some((r) => r.bundleId === bundleId && r.status === "pending" && r.createdAt >= new Date(t.getTime() - 3 * 60_000))) {
    throw Err.conflict("payment_in_progress", "A payment for this bundle is already waiting for your PIN.");
  }
  const result = await waafiCheckout({
    userId: user.user_id,
    msisdn,
    currency: b.currency,
    description: `Laambad bundle: ${b.title}`.slice(0, 100),
    lines: [{ kind: "bundle", productId: bundleId, amountMinor: amount, currency: b.currency }],
  });
  const row = onlyRow(result, "bundle");
  const outcome = result.outcome;
  if (outcome.kind === "approved") {
    return { ...orderView({ ...row, status: "paid" }), outcome: "approved" as const, message: "Payment received. All courses are open." };
  }
  if (outcome.kind === "declined") {
    return { ...orderView({ ...row, status: "failed" }), outcome: "declined" as const, message: outcome.message };
  }
  return { ...orderView(row), outcome: "unknown" as const, message: "We could not confirm the payment yet. If money was taken, the courses open after we verify it." };
}

export async function requestManual(user: AuthUser, bundleId: string, input: { sender_phone?: string; reference?: string }) {
  const b = await buyable(user, bundleId);
  const amount = priceMinor(b);
  if (amount === 0) return enrollFree(user, bundleId);
  const sender = normalizeSomaliMobile(input.sender_phone);
  if (!sender) throw Err.invalidInput("enter a valid Somali mobile number for the sender");
  const reference = (input.reference ?? "").replace(/[^\w\-./ #]/g, "").trim().slice(0, 64) || null;
  const t = now();
  const open = await prisma.bundleOrder.findFirst({ where: { bundleId, userId: user.user_id, provider: "offline", status: "pending" } });
  const row = open
    ? await prisma.bundleOrder.update({
        where: { id: open.id },
        data: { amount: fromMinor(amount), providerRefId: sender, transactionId: reference ?? open.transactionId, updatedAt: t },
      })
    : await prisma.bundleOrder.create({
        data: { id: newId(), bundleId, userId: user.user_id, amount: fromMinor(amount), currency: b.currency, status: "pending", provider: "offline", providerRefId: sender, transactionId: reference, createdAt: t, updatedAt: t },
      });
  return orderView(row);
}

export async function adminOrders(user: AuthUser, status?: string | null) {
  // D5: admin only, as course payments; the editor's catalog capability does not cover money.
  // The route checks this too; the service keeps its own check so no other caller can skip it.
  requireRole(user, "admin");
  const rows = await prisma.bundleOrder.findMany({
    where: status ? { status } : {},
    orderBy: { createdAt: "desc" },
    take: 300,
    include: { bundle: { select: { title: true } }, user: { select: { name: true, email: true, phone: true } } },
  });
  return rows.map((o) => ({
    ...orderView(o),
    bundle_title: o.bundle.title,
    student_name: o.user.name,
    student_email: o.user.email,
    payer_phone: o.providerRefId && /^252\d{9}$/.test(o.providerRefId) ? `+${o.providerRefId}` : undefined,
    transaction_id: o.transactionId ?? undefined,
    note: o.note ?? undefined,
    created_at: o.createdAt.toISOString(),
  }));
}

/**
 * Admin: set a failed or cancelled bundle order back to Pending (e.g. WaafiPay failed it but the money
 * arrived), so it can be approved. Only from the status read here (F3).
 */
export async function adminReopen(user: AuthUser, id: string) {
  requireRole(user, "admin");
  assertUuid(id, "order not found");
  const o = await prisma.bundleOrder.findFirst({ where: { id } });
  if (!o) throw Err.notFound("order not found");
  if (o.status !== "failed" && o.status !== "cancelled") throw Err.conflict("not_reopenable", "only a failed or cancelled order can be set back to Pending");
  const { count } = await prisma.bundleOrder.updateMany({ where: { id, status: o.status }, data: { status: "pending", updatedAt: now() } });
  if (count === 0) throw Err.conflict("status_changed", "this order changed meanwhile: reload it and try again");
  return { ok: true, status: "pending" };
}

export async function adminDecide(user: AuthUser, id: string, approve: boolean, text?: string) {
  requireRole(user, "admin"); // D5
  assertUuid(id, "order not found");
  const o = await prisma.bundleOrder.findFirst({ where: { id } });
  if (!o) throw Err.notFound("order not found");
  const t = now();
  if (approve) {
    if (o.status === "paid") return { ok: true, already: true };
    assertSettleable(o.status);
    const ref = (text ?? "").replace(/[^\w\-./ #]/g, "").trim().slice(0, 64);
    // F3: 0 rows changed → another settle got there first
    if (!(await settlePaid({ kind: "bundle", id }, { by: "admin", reference: ref }))) return { ok: true, already: true };
    return { ok: true };
  }
  if (o.status !== "pending") throw Err.conflict("not_pending", "only pending orders can be rejected");
  await prisma.bundleOrder.update({ where: { id }, data: { status: "failed", note: (text || "rejected by admin").slice(0, 500), updatedAt: t } });
  return { ok: true };
}
