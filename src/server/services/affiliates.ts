/**
 * A25 — Affiliate system. Any signed-in user can join and gets a referral link (laambad.online/?ref=CODE).
 * A visit with ?ref= is counted (clicks) and remembered in the browser (cookie lb_ref, 30 days); a person
 * who then signs up (e-mail or Google) is linked to the affiliate. Their paid course and book orders in
 * the next N days (default 90) earn the affiliate a commission (default 10 %, admins can set a rate per
 * affiliate). Commissions start "pending"; an admin approves and marks them paid; refunded orders void them.
 */
import { Prisma } from "@prisma/client";
import { randomBytes } from "node:crypto";
import { prisma, newId, now } from "@/lib/db";
import { Err } from "@/lib/api/errors";
import type { AuthUser } from "@/lib/auth/request";
import { assertUuid } from "@/lib/uuid";
import { decodeHtmlEntities } from "@/lib/html-entities";
import { ORDER_UNION } from "./orders";

const PAID = ["paid", "success", "completed", "wc-completed"];
const UNDONE = ["refunded", "cancelled", "canceled", "rejected", "failed"];
const CODE = /^[a-z0-9-]{3,32}$/;
const n = (v: unknown) => Math.round(Number(v ?? 0) * 100) / 100;

// ── settings (site_settings rows) ──
export async function settings() {
  const rows = await prisma.siteSetting.findMany({ where: { key: { in: ["affiliate_rate", "affiliate_days"] } } });
  const get = (k: string) => rows.find((r) => r.key === k)?.value;
  const rate = Number(get("affiliate_rate"));
  const days = Number(get("affiliate_days"));
  return {
    rate: Number.isFinite(rate) && rate >= 0 && rate <= 90 ? rate : 10,
    days: Number.isFinite(days) && days >= 1 && days <= 3650 ? Math.round(days) : 90,
  };
}

export async function saveSettings(user: AuthUser, input: { rate?: unknown; days?: unknown }) {
  if (user.role !== "admin") throw Err.forbidden();
  const cur = await settings();
  const rate = input.rate === undefined ? cur.rate : Number(input.rate);
  const days = input.days === undefined ? cur.days : Math.round(Number(input.days));
  if (!Number.isFinite(rate) || rate < 0 || rate > 90) throw Err.invalidInput("the commission must be between 0 and 90 %");
  if (!Number.isFinite(days) || days < 1 || days > 3650) throw Err.invalidInput("the period must be between 1 and 3650 days");
  const t = now();
  for (const [key, value] of [
    ["affiliate_rate", String(rate)],
    ["affiliate_days", String(days)],
  ] as const) {
    await prisma.siteSetting.upsert({ where: { key }, create: { id: newId(), key, value, createdAt: t, updatedAt: t }, update: { value, updatedAt: t } });
  }
  return { rate, days };
}

// ── tracking ──
export async function click(code: unknown) {
  const c = String(code ?? "").trim().toLowerCase();
  if (!CODE.test(c)) return { ok: false };
  const r = await prisma.affiliate.updateMany({ where: { code: c, status: "active" }, data: { clicks: { increment: 1 } } });
  return { ok: r.count > 0 };
}

/** link a NEW account (made in the last 30 minutes, not yet linked) to the affiliate of the code */
export async function attribute(userId: string, code: string | null | undefined) {
  const c = String(code ?? "").trim().toLowerCase();
  if (!c || !CODE.test(c)) return;
  try {
    const a = await prisma.affiliate.findFirst({ where: { code: c, status: "active" }, select: { id: true, userId: true } });
    if (!a || a.userId === userId) return;
    await prisma.user.updateMany({
      where: { id: userId, referredBy: null, createdAt: { gte: new Date(Date.now() - 30 * 60_000) } },
      data: { referredBy: a.id, referredAt: now() },
    });
  } catch (e) {
    console.error("[affiliate] attribute failed:", (e as Error).message);
  }
}

/** record commissions for paid orders of referred buyers; void the ones whose order was refunded */
export async function sync() {
  const cfg = await settings();
  await prisma.$executeRaw`
    INSERT INTO affiliate_commissions (id, affiliate_id, order_kind, order_id, buyer_id, amount, rate, commission, currency, status, created_at)
    SELECT gen_random_uuid(), a.id, o.kind, o.id, o.user_id, o.amount, coalesce(a.rate, ${cfg.rate}::numeric),
           round(o.amount * coalesce(a.rate, ${cfg.rate}::numeric) / 100, 2), coalesce(nullif(o.currency, ''), 'USD'), 'pending', now()
    FROM (${ORDER_UNION}) o
    JOIN users u ON u.id = o.user_id
    JOIN affiliates a ON a.id = u.referred_by
    WHERE lower(o.status) = ANY(${PAID}) AND o.amount > 0 AND a.user_id <> o.user_id
      AND coalesce(o.paid_at, o.created_at) >= u.referred_at
      AND coalesce(o.paid_at, o.created_at) < u.referred_at + make_interval(days => ${cfg.days}::int)
    ON CONFLICT (order_kind, order_id) DO NOTHING`;
  await prisma.$executeRaw`
    UPDATE affiliate_commissions c SET status = 'void'
    FROM (${ORDER_UNION}) o
    WHERE c.order_kind = o.kind AND c.order_id = o.id AND c.status IN ('pending', 'approved') AND lower(o.status) = ANY(${UNDONE})`;
}

// ── the affiliate's own page ──
function newCode(name: string) {
  const base =
    name
      .toLowerCase()
      .normalize("NFKD")
      .replace(/[^a-z0-9]+/g, "")
      .slice(0, 12) || "laambad";
  return `${base}-${randomBytes(3).toString("hex")}`;
}

export async function join(user: AuthUser) {
  const existing = await prisma.affiliate.findUnique({ where: { userId: user.user_id } });
  if (existing) return mine(user);
  const u = await prisma.user.findFirst({ where: { id: user.user_id }, select: { name: true } });
  for (let i = 0; i < 5; i++) {
    try {
      await prisma.affiliate.create({ data: { id: newId(), userId: user.user_id, code: newCode(u?.name ?? "") } });
      break;
    } catch (e) {
      if (i === 4) throw e;
    }
  }
  return mine(user);
}

async function statsFor(ids: string[]) {
  if (!ids.length) return new Map<string, { signups: number; orders: number; sales: number; pending: number; approved: number; paid: number }>();
  const [signups, money] = await Promise.all([
    prisma.user.groupBy({ by: ["referredBy"], where: { referredBy: { in: ids } }, _count: { _all: true } }),
    prisma.$queryRaw<{ affiliate_id: string; orders: number; sales: number; pending: number; approved: number; paid: number }[]>`
      SELECT affiliate_id::text, count(*) FILTER (WHERE status <> 'void')::int AS orders,
        coalesce(sum(amount) FILTER (WHERE status <> 'void'), 0)::float AS sales,
        coalesce(sum(commission) FILTER (WHERE status = 'pending'), 0)::float AS pending,
        coalesce(sum(commission) FILTER (WHERE status = 'approved'), 0)::float AS approved,
        coalesce(sum(commission) FILTER (WHERE status = 'paid'), 0)::float AS paid
      FROM affiliate_commissions WHERE affiliate_id = ANY(${ids}::uuid[]) GROUP BY 1`,
  ]);
  const out = new Map<string, { signups: number; orders: number; sales: number; pending: number; approved: number; paid: number }>();
  for (const id of ids) out.set(id, { signups: 0, orders: 0, sales: 0, pending: 0, approved: 0, paid: 0 });
  for (const s of signups) if (s.referredBy) out.get(s.referredBy)!.signups = s._count._all;
  for (const m of money) Object.assign(out.get(m.affiliate_id)!, { orders: m.orders, sales: n(m.sales), pending: n(m.pending), approved: n(m.approved), paid: n(m.paid) });
  return out;
}

async function commissionRows(where: Prisma.AffiliateCommissionWhereInput, page: number, size: number) {
  const [rows, total] = await Promise.all([
    prisma.affiliateCommission.findMany({ where, orderBy: { createdAt: "desc" }, skip: (page - 1) * size, take: size }),
    prisma.affiliateCommission.count({ where }),
  ]);
  const courseIds = rows.filter((r) => r.orderKind === "course").map((r) => r.orderId);
  const bookIds = rows.filter((r) => r.orderKind === "book").map((r) => r.orderId);
  const [pays, books, buyers, affs] = await Promise.all([
    courseIds.length ? prisma.payment.findMany({ where: { id: { in: courseIds } }, select: { id: true, course: { select: { title: true } } } }) : [],
    bookIds.length ? prisma.bookOrder.findMany({ where: { id: { in: bookIds } }, select: { id: true, book: { select: { title: true } } } }) : [],
    prisma.user.findMany({ where: { id: { in: rows.map((r) => r.buyerId) } }, select: { id: true, name: true } }),
    prisma.affiliate.findMany({ where: { id: { in: rows.map((r) => r.affiliateId) } }, select: { id: true, code: true, userId: true } }),
  ]);
  const affUsers = await prisma.user.findMany({ where: { id: { in: affs.map((a) => a.userId) } }, select: { id: true, name: true, email: true } });
  const title = new Map<string, string>([
    ...pays.map((p): [string, string] => [p.id, p.course?.title ?? "Course"]),
    ...books.map((b): [string, string] => [b.id, b.book?.title ?? "Book"]),
  ]);
  const buyer = new Map(buyers.map((b) => [b.id, b.name]));
  const aff = new Map(affs.map((a) => [a.id, a]));
  const person = new Map(affUsers.map((u) => [u.id, u]));
  return {
    total,
    data: rows.map((r) => {
      const a = aff.get(r.affiliateId);
      const p = a ? person.get(a.userId) : undefined;
      // the buyer's name is shortened for the affiliate (privacy): first name + initial
      const full = buyer.get(r.buyerId) ?? "";
      const parts = full.trim().split(/\s+/);
      return {
        id: r.id,
        kind: r.orderKind,
        item: decodeHtmlEntities(title.get(r.orderId) ?? (r.orderKind === "book" ? "Book" : "Course")),
        buyer: full,
        buyer_short: parts.length > 1 ? `${parts[0]} ${parts[parts.length - 1][0]}.` : parts[0] || "Student",
        amount: n(r.amount),
        rate: Number(r.rate),
        commission: n(r.commission),
        currency: r.currency,
        status: r.status,
        reference: r.reference,
        created_at: r.createdAt.toISOString(),
        paid_at: r.paidAt?.toISOString() ?? null,
        affiliate: a ? { id: a.id, code: a.code, name: p?.name ?? "", email: p?.email ?? "" } : null,
      };
    }),
  };
}

export async function mine(user: AuthUser, page = 1) {
  const cfg = await settings();
  const a = await prisma.affiliate.findUnique({ where: { userId: user.user_id } });
  if (!a) return { joined: false as const, default_rate: cfg.rate, days: cfg.days };
  await sync();
  const s = (await statsFor([a.id])).get(a.id)!;
  const list = await commissionRows({ affiliateId: a.id }, Math.max(1, page), 10);
  return {
    joined: true as const,
    code: a.code,
    status: a.status,
    rate: a.rate != null ? Number(a.rate) : cfg.rate,
    days: cfg.days,
    clicks: a.clicks,
    ...s,
    conversion: a.clicks ? Math.round((1000 * s.signups) / a.clicks) / 10 : 0,
    commissions: { ...list, data: list.data.map(({ buyer: _b, affiliate: _a, ...r }) => (void _b, void _a, r)), page: Math.max(1, page), page_size: 10 },
  };
}

// ── admin ──
export async function adminList(user: AuthUser, opts: { q?: string | null; page: number }) {
  if (user.role !== "admin") throw Err.forbidden();
  await sync();
  const size = 20;
  const page = Math.max(1, opts.page);
  const q = String(opts.q ?? "").trim().slice(0, 100);
  let userIds: string[] | undefined;
  if (q) {
    userIds = (
      await prisma.user.findMany({
        where: { OR: [{ name: { contains: q, mode: "insensitive" } }, { email: { contains: q, mode: "insensitive" } }] },
        select: { id: true },
        take: 500,
      })
    ).map((u) => u.id);
  }
  const where: Prisma.AffiliateWhereInput = q ? { OR: [{ code: { contains: q.toLowerCase() } }, { userId: { in: userIds ?? [] } }] } : {};
  const [rows, total, cfg] = await Promise.all([
    prisma.affiliate.findMany({ where, orderBy: { createdAt: "desc" }, skip: (page - 1) * size, take: size }),
    prisma.affiliate.count({ where }),
    settings(),
  ]);
  const [people, stats, totals] = await Promise.all([
    prisma.user.findMany({ where: { id: { in: rows.map((r) => r.userId) } }, select: { id: true, name: true, email: true } }),
    statsFor(rows.map((r) => r.id)),
    prisma.$queryRaw<{ status: string; total: number; n: number }[]>`
      SELECT status, coalesce(sum(commission), 0)::float AS total, count(*)::int AS n FROM affiliate_commissions GROUP BY 1`,
  ]);
  const who = new Map(people.map((p) => [p.id, p]));
  return {
    settings: cfg,
    totals: Object.fromEntries(totals.map((t) => [t.status, { amount: n(t.total), count: t.n }])),
    data: rows.map((r) => ({
      id: r.id,
      code: r.code,
      status: r.status,
      rate: r.rate != null ? Number(r.rate) : null,
      clicks: r.clicks,
      name: who.get(r.userId)?.name ?? "",
      email: who.get(r.userId)?.email ?? "",
      created_at: r.createdAt.toISOString(),
      ...stats.get(r.id)!,
    })),
    total,
    page,
    page_size: size,
  };
}

export async function adminUpdate(user: AuthUser, id: string, input: { rate?: unknown; status?: unknown }) {
  if (user.role !== "admin") throw Err.forbidden();
  assertUuid(id, "affiliate not found");
  let rate: Prisma.Decimal | null | undefined;
  if (input.rate !== undefined) {
    if (input.rate === null || input.rate === "") rate = null;
    else {
      const r = Number(input.rate);
      if (!Number.isFinite(r) || r < 0 || r > 90) throw Err.invalidInput("the commission must be between 0 and 90 %");
      rate = new Prisma.Decimal(r);
    }
  }
  const status = input.status === undefined ? undefined : input.status === "paused" ? "paused" : "active";
  const r = await prisma.affiliate.updateMany({ where: { id }, data: { rate, status, updatedAt: now() } });
  if (!r.count) throw Err.notFound("affiliate not found");
  return { ok: true };
}

export async function adminCommissions(user: AuthUser, opts: { status?: string | null; affiliate?: string | null; page: number }) {
  if (user.role !== "admin") throw Err.forbidden();
  await sync();
  const status = ["pending", "approved", "paid", "void"].includes(String(opts.status)) ? String(opts.status) : undefined;
  const where: Prisma.AffiliateCommissionWhereInput = {
    ...(status ? { status } : {}),
    ...(opts.affiliate && /^[0-9a-f-]{36}$/i.test(opts.affiliate) ? { affiliateId: opts.affiliate } : {}),
  };
  const page = Math.max(1, opts.page);
  const list = await commissionRows(where, page, 20);
  return { ...list, page, page_size: 20 };
}

export async function adminCommission(user: AuthUser, id: string, input: { action?: unknown; reference?: unknown }) {
  if (user.role !== "admin") throw Err.forbidden();
  assertUuid(id, "commission not found");
  const c = await prisma.affiliateCommission.findFirst({ where: { id } });
  if (!c) throw Err.notFound("commission not found");
  const action = String(input.action ?? "");
  const reference = String(input.reference ?? "").trim().slice(0, 200) || null;
  if (action === "approve") {
    if (c.status !== "pending") throw Err.invalidInput("only a pending commission can be approved");
    await prisma.affiliateCommission.update({ where: { id }, data: { status: "approved" } });
  } else if (action === "pay") {
    if (c.status !== "pending" && c.status !== "approved") throw Err.invalidInput("this commission cannot be paid");
    await prisma.affiliateCommission.update({ where: { id }, data: { status: "paid", paidAt: now(), reference } });
  } else if (action === "void") {
    if (c.status === "paid") throw Err.invalidInput("a paid commission cannot be voided");
    await prisma.affiliateCommission.update({ where: { id }, data: { status: "void", reference } });
  } else throw Err.invalidInput("unknown action");
  return { ok: true };
}
