/**
 * A25 — Affiliate system. Any signed-in user can join and gets a referral link (laambad.online/?ref=CODE).
 * A visit with ?ref= is counted (clicks) and remembered in the browser (cookie lb_ref, 30 days); a person
 * who then signs up (e-mail or Google) is linked to the affiliate. Their paid course and book orders in
 * the next N days (default 90) earn the affiliate a commission (default 10 %, admins can set a rate per
 * affiliate). Commissions start "pending"; an admin approves and marks them paid; refunded orders void them.
 *
 * A38: the money collects in a balance. A commission becomes "approved" (available) when an admin approves
 * it or 14 days after the sale (the refund window). The affiliate asks for a withdrawal of the whole balance
 * (at least payout_settings.min_withdrawal, 0) to EVC / Zaad / Sahal / eDahab / bank; an admin pays or
 * rejects it (rejected money goes back to the balance). "Your balance can be withdrawn" is sent once per
 * withdrawal cycle; admins can send a reminder. Every withdrawal has an invoice.
 */
import { Prisma } from "@prisma/client";
import { randomBytes } from "node:crypto";
import { prisma, newId, now } from "@/lib/db";
import { Err } from "@/lib/api/errors";
import type { AuthUser } from "@/lib/auth/request";
import { assertUuid } from "@/lib/uuid";
import { decodeHtmlEntities } from "@/lib/html-entities";
import { ORDER_UNION } from "./orders";
import { notify } from "@/server/notify";
import { waMoney } from "@/server/wa-templates";

// F7: refund_requested is still paid until an admin decides (its commission is held, see syncCommissions)
const PAID = ["paid", "success", "completed", "wc-completed", "refund_requested"];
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
  // A49: RETURNING = only the commissions created now (ON CONFLICT skips the old ones) → one message each
  const created = await prisma.$queryRaw<{ id: string; affiliate_id: string; order_kind: string; order_id: string; commission: string; currency: string }[]>`
    INSERT INTO affiliate_commissions (id, affiliate_id, order_kind, order_id, buyer_id, amount, rate, commission, currency, status, created_at)
    SELECT gen_random_uuid(), a.id, o.kind, o.id, o.user_id, o.amount, coalesce(a.rate, ${cfg.rate}::numeric),
           round(o.amount * coalesce(a.rate, ${cfg.rate}::numeric) / 100, 2), coalesce(nullif(o.currency, ''), 'USD'), 'pending', now()
    FROM (${ORDER_UNION}) o
    JOIN users u ON u.id = o.user_id
    JOIN affiliates a ON a.id = u.referred_by
    WHERE lower(o.status) = ANY(${PAID}) AND o.amount > 0 AND a.user_id <> o.user_id
      AND coalesce(o.paid_at, o.created_at) >= u.referred_at
      AND coalesce(o.paid_at, o.created_at) < u.referred_at + make_interval(days => ${cfg.days}::int)
    ON CONFLICT (order_kind, order_id) DO NOTHING
    RETURNING id::text, affiliate_id::text, order_kind, order_id::text, commission::text, currency`;
  if (created.length) await commissionAlerts(created).catch((e) => console.error("[affiliate] commission alerts:", (e as Error).message));
  await prisma.$executeRaw`
    UPDATE affiliate_commissions c SET status = 'void'
    FROM (${ORDER_UNION}) o
    WHERE c.order_kind = o.kind AND c.order_id = o.id AND c.status IN ('pending', 'approved') AND lower(o.status) = ANY(${UNDONE})`;
  // A38: after the refund window the commission is available in the balance
  await prisma.$executeRaw`
    UPDATE affiliate_commissions c SET status = 'approved', approved_at = now()
    WHERE c.status = 'pending' AND c.created_at < now() - make_interval(days => ${APPROVE_AFTER_DAYS}::int)
      -- F7: not while the student's refund request waits for an admin
      AND NOT EXISTS (SELECT 1 FROM payments p WHERE c.order_kind = 'course' AND p.id = c.order_id AND p.status = 'refund_requested')`;
  await balanceAlerts().catch((e) => console.error("[affiliate] alerts:", (e as Error).message));
}

/** A49: "you earned a commission of $5.00 from a referral purchase of <course>" (bell + WhatsApp) */
async function commissionAlerts(rows: { id: string; affiliate_id: string; order_kind: string; order_id: string; commission: string; currency: string }[]) {
  const affs = await prisma.affiliate.findMany({ where: { id: { in: [...new Set(rows.map((r) => r.affiliate_id))] } }, select: { id: true, userId: true } });
  const userOf = new Map(affs.map((a) => [a.id, a.userId]));
  for (const r of rows.slice(0, 200)) {
    const userId = userOf.get(r.affiliate_id);
    if (!userId || Number(r.commission) <= 0) continue;
    const item =
      r.order_kind === "book"
        ? (await prisma.bookOrder.findFirst({ where: { id: r.order_id }, select: { book: { select: { title: true } } } }))?.book?.title
        : (await prisma.payment.findFirst({ where: { id: r.order_id }, select: { course: { select: { title: true } } } }))?.course?.title;
    const title = decodeHtmlEntities(item ?? (r.order_kind === "book" ? "a book" : "a course"));
    const amount = waMoney(r.commission, r.currency);
    notify({
      userId,
      kind: "affiliate_commission",
      ref: `commission:${r.id}`,
      title: `You earned ${amount}`,
      body: `A referral purchase of ${title} earned you ${amount}. It becomes available after the refund window.`,
      link: "/dashboard/affiliate",
      wa: { template: "affiliate_commission", vars: [amount, title] },
    });
  }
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
      // A68: a new affiliate is a REQUEST — "pending" until an admin accepts it (links count only when "active")
      await prisma.affiliate.create({ data: { id: newId(), userId: user.user_id, code: newCode(u?.name ?? ""), status: "pending" } });
      break;
    } catch (e) {
      if (i === 4) throw e;
    }
  }
  return mine(user);
}

type Stats = { signups: number; orders: number; sales: number; pending: number; approved: number; paid: number; available: number; requested: number };
async function statsFor(ids: string[]) {
  if (!ids.length) return new Map<string, Stats>();
  const [signups, money] = await Promise.all([
    prisma.user.groupBy({ by: ["referredBy"], where: { referredBy: { in: ids } }, _count: { _all: true } }),
    prisma.$queryRaw<{ affiliate_id: string; orders: number; sales: number; pending: number; approved: number; paid: number; available: number; requested: number }[]>`
      SELECT affiliate_id::text, count(*) FILTER (WHERE status <> 'void')::int AS orders,
        coalesce(sum(commission) FILTER (WHERE status = 'approved' AND withdrawal_id IS NULL), 0)::float AS available,
        coalesce(sum(commission) FILTER (WHERE status = 'approved' AND withdrawal_id IS NOT NULL), 0)::float AS requested,
        coalesce(sum(amount) FILTER (WHERE status <> 'void'), 0)::float AS sales,
        coalesce(sum(commission) FILTER (WHERE status = 'pending'), 0)::float AS pending,
        coalesce(sum(commission) FILTER (WHERE status = 'approved'), 0)::float AS approved,
        coalesce(sum(commission) FILTER (WHERE status = 'paid'), 0)::float AS paid
      FROM affiliate_commissions WHERE affiliate_id = ANY(${ids}::uuid[]) GROUP BY 1`,
  ]);
  const out = new Map<string, Stats>();
  for (const id of ids) out.set(id, { signups: 0, orders: 0, sales: 0, pending: 0, approved: 0, paid: 0, available: 0, requested: 0 });
  for (const s of signups) if (s.referredBy) out.get(s.referredBy)!.signups = s._count._all;
  for (const m of money)
    Object.assign(out.get(m.affiliate_id)!, {
      orders: m.orders,
      sales: n(m.sales),
      pending: n(m.pending),
      approved: n(m.approved),
      paid: n(m.paid),
      available: n(m.available),
      requested: n(m.requested),
    });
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
        withdrawal_id: r.withdrawalId,
        affiliate: a ? { id: a.id, code: a.code, name: p?.name ?? "", email: p?.email ?? "" } : null,
      };
    }),
  };
}

export type ActivityFilter = { status?: string | null; kind?: string | null; from?: string | null; to?: string | null };

const DAY = /^\d{4}-\d{2}-\d{2}$/;
/** A38: the affiliate's activity filters (state, course / book, date range in Mogadishu days) */
function activityWhere(affiliateId: string, f: ActivityFilter): Prisma.AffiliateCommissionWhereInput {
  const w: Prisma.AffiliateCommissionWhereInput = { affiliateId };
  const st = String(f.status ?? "");
  if (st === "pending") w.status = "pending";
  else if (st === "available") Object.assign(w, { status: "approved", withdrawalId: null });
  else if (st === "requested") Object.assign(w, { status: "approved", withdrawalId: { not: null } });
  else if (st === "paid" || st === "void") w.status = st;
  if (f.kind === "course" || f.kind === "book") w.orderKind = f.kind;
  const from = f.from && DAY.test(f.from) ? new Date(`${f.from}T00:00:00+03:00`) : null;
  const to = f.to && DAY.test(f.to) ? new Date(new Date(`${f.to}T00:00:00+03:00`).getTime() + 86_400_000) : null;
  if (from || to) w.createdAt = { ...(from ? { gte: from } : {}), ...(to ? { lt: to } : {}) };
  return w;
}

export async function mine(user: AuthUser, page = 1, filter: ActivityFilter = {}) {
  const cfg = await settings();
  const a = await prisma.affiliate.findUnique({ where: { userId: user.user_id } });
  if (!a) return { joined: false as const, default_rate: cfg.rate, days: cfg.days };
  await sync();
  const s = (await statsFor([a.id])).get(a.id)!;
  const list = await commissionRows(activityWhere(a.id, filter), Math.max(1, page), 10);
  const [withdrawals, min] = await Promise.all([
    prisma.affiliateWithdrawal.findMany({ where: { affiliateId: a.id }, orderBy: { createdAt: "desc" }, take: 30 }),
    minWithdrawal(),
  ]);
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
    // A38: balance + withdrawals
    min_withdrawal: min,
    approve_after_days: APPROVE_AFTER_DAYS,
    methods: METHODS,
    payout: { method: a.payoutMethod, account: a.payoutAccount, account_name: a.payoutName },
    withdrawals: withdrawals.map(withdrawalView),
  };
}

// ── admin ──
/** A68: affiliate requests waiting for an admin */
export async function pendingCount(user: AuthUser) {
  if (user.role !== "admin") throw Err.forbidden();
  return { total: await prisma.affiliate.count({ where: { status: "pending" } }) };
}

export async function adminList(user: AuthUser, opts: { q?: string | null; page: number; status?: string | null }) {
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
  const st = String(opts.status ?? "");
  if (["pending", "active", "paused", "rejected"].includes(st)) where.status = st;
  const [rows, total, cfg, pendingRequests] = await Promise.all([
    prisma.affiliate.findMany({ where, orderBy: { createdAt: "desc" }, skip: (page - 1) * size, take: size }),
    prisma.affiliate.count({ where }),
    settings(),
    prisma.affiliate.count({ where: { status: "pending" } }),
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
    pending_requests: pendingRequests,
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
  // A68: "active" also accepts a pending request; "rejected" turns a request down
  const status =
    input.status === undefined ? undefined : input.status === "paused" ? "paused" : input.status === "rejected" ? "rejected" : "active";
  const before = await prisma.affiliate.findUnique({ where: { id }, select: { userId: true, status: true } });
  if (!before) throw Err.notFound("affiliate not found");
  await prisma.affiliate.update({ where: { id }, data: { rate, status, updatedAt: now() } });
  if (status && status !== before.status && (before.status === "pending" || before.status === "rejected")) {
    if (status === "active") {
      notify({
        userId: before.userId,
        kind: "affiliate_approved",
        ref: `affiliate-approved:${id}`,
        title: "Your affiliate request was accepted",
        body: "You can now share your Laambad link and earn a commission on purchases.",
        link: "/dashboard/affiliate",
        email: { subject: "Your Laambad affiliate request was accepted", lines: ["Your affiliate request was accepted. Open your dashboard to copy your link and start sharing."], cta: "Open affiliate program" },
      });
    } else if (status === "rejected") {
      notify({
        userId: before.userId,
        kind: "affiliate_rejected",
        ref: `affiliate-rejected:${id}`,
        title: "Your affiliate request was not accepted",
        body: "Contact us on WhatsApp if you have questions.",
        link: "/dashboard/affiliate",
      });
    }
  }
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
    await prisma.affiliateCommission.update({ where: { id }, data: { status: "approved", approvedAt: now() } });
  } else if (action === "pay") {
    if (c.status !== "pending" && c.status !== "approved") throw Err.invalidInput("this commission cannot be paid");
    await prisma.affiliateCommission.update({ where: { id }, data: { status: "paid", paidAt: now(), reference } });
  } else if (action === "void") {
    if (c.status === "paid") throw Err.invalidInput("a paid commission cannot be voided");
    await prisma.affiliateCommission.update({ where: { id }, data: { status: "void", reference } });
  } else throw Err.invalidInput("unknown action");
  return { ok: true };
}

// ── A38: balance, withdrawals, alerts, details, invoice ──

/** a sale's commission becomes available after the refund window (Terms: 14 days) */
const APPROVE_AFTER_DAYS = 14;
export const METHODS: Record<string, string> = { evc: "EVC Plus", zaad: "Zaad", sahal: "Sahal", edahab: "eDahab", bank: "Bank transfer" };

/** the same minimum as instructors (Earnings → settings), $10 by default */
async function minWithdrawal() {
  const s = await prisma.payoutSettings.findFirst({ where: { id: 1 } });
  return s ? Number(s.minWithdrawal) : 10;
}

type WithdrawalRow = Awaited<ReturnType<typeof prisma.affiliateWithdrawal.findMany>>[number];
function withdrawalView(w: WithdrawalRow) {
  return {
    id: w.id,
    invoice_no: `AFW-${w.createdAt.toISOString().slice(0, 10).replace(/-/g, "")}-${w.id.slice(0, 6).toUpperCase()}`,
    amount: n(w.amount),
    currency: w.currency,
    method: w.method,
    method_label: METHODS[w.method] ?? w.method,
    account: w.account,
    account_name: w.accountName,
    note: w.note,
    status: w.status,
    admin_note: w.adminNote,
    reference: w.reference,
    created_at: w.createdAt.toISOString(),
    processed_at: w.processedAt?.toISOString() ?? null,
  };
}

const money = (v: number) => `$${v.toFixed(2)}`;

/** "Your balance can be withdrawn": once when the available balance reaches the minimum (until the next withdrawal) */
async function balanceAlerts() {
  const min = await minWithdrawal();
  const rows = await prisma.$queryRaw<{ id: string; user_id: string; available: number }[]>`
    SELECT a.id::text, a.user_id::text, coalesce(sum(c.commission), 0)::float AS available
    FROM affiliates a JOIN affiliate_commissions c ON c.affiliate_id = a.id AND c.status = 'approved' AND c.withdrawal_id IS NULL
    WHERE a.balance_alert_at IS NULL AND a.status = 'active'
    GROUP BY a.id HAVING coalesce(sum(c.commission), 0) >= ${min}
    LIMIT 200`;
  for (const r of rows) {
    const claimed = await prisma.affiliate.updateMany({ where: { id: r.id, balanceAlertAt: null }, data: { balanceAlertAt: now() } });
    if (!claimed.count) continue;
    sendBalanceNotice(r.user_id, n(r.available), `balance:${r.id}:${Date.now()}`);
  }
}

function sendBalanceNotice(userId: string, available: number, ref: string, reminder = false) {
  const title = reminder ? `Reminder: ${money(available)} is waiting for you` : `Your affiliate balance is ${money(available)} — you can withdraw it`;
  notify({
    userId,
    kind: "affiliate_balance",
    ref,
    title,
    body: "Open your affiliate page and press Withdraw to get it on EVC, Zaad, Sahal, eDahab or your bank.",
    link: "/dashboard/affiliate",
    email: {
      subject: title,
      lines: [`You have ${money(available)} in your Laambad affiliate balance.`, "Press Withdraw on your affiliate page and choose how you want to be paid."],
      cta: "Withdraw my balance",
    },
  });
}

/** POST me/affiliate/withdrawals — the whole available balance (at least the minimum) */
export async function requestWithdrawal(user: AuthUser, input: { method?: unknown; account?: unknown; account_name?: unknown; note?: unknown }) {
  const a = await prisma.affiliate.findUnique({ where: { userId: user.user_id } });
  if (!a) throw Err.notFound("join the affiliate program first");
  if (a.status !== "active") throw Err.forbidden();
  const method = String(input.method ?? "");
  const account = String(input.account ?? "").trim().slice(0, 255);
  const accountName = String(input.account_name ?? "").trim().slice(0, 255) || null;
  const note = String(input.note ?? "").trim().slice(0, 1000) || null;
  if (!METHODS[method]) throw Err.invalidInput("choose how you want to be paid");
  if (!account) throw Err.invalidInput(method === "bank" ? "write the bank account number" : "write the phone number");
  await sync();
  const min = await minWithdrawal();
  const id = newId();
  const t = now();
  const amount = await prisma.$transaction(async (tx) => {
    const open = await tx.affiliateCommission.findMany({ where: { affiliateId: a.id, status: "approved", withdrawalId: null }, select: { id: true, commission: true } });
    const total = n(open.reduce((s, c) => s + Number(c.commission), 0));
    if (total < min) throw Err.invalidInput(`you can withdraw from ${money(min)} (your balance is ${money(total)})`);
    await tx.affiliateWithdrawal.create({
      data: { id, affiliateId: a.id, userId: user.user_id, amount: new Prisma.Decimal(total), method, account, accountName, note, status: "pending", createdAt: t },
    });
    await tx.affiliateCommission.updateMany({ where: { id: { in: open.map((c) => c.id) }, withdrawalId: null }, data: { withdrawalId: id } });
    await tx.affiliate.update({ where: { id: a.id }, data: { payoutMethod: method, payoutAccount: account, payoutName: accountName, balanceAlertAt: null, updatedAt: t } });
    return total;
  });
  return { ok: true, id, amount };
}

/** DELETE me/affiliate/withdrawals/:id — only while pending; the money goes back to the balance */
export async function cancelWithdrawal(user: AuthUser, id: string) {
  assertUuid(id, "withdrawal not found");
  const w = await prisma.affiliateWithdrawal.findFirst({ where: { id, userId: user.user_id } });
  if (!w) throw Err.notFound("withdrawal not found");
  if (w.status !== "pending") throw Err.invalidInput("only a waiting request can be cancelled");
  await prisma.$transaction([
    prisma.affiliateWithdrawal.update({ where: { id }, data: { status: "cancelled", processedAt: now() } }),
    prisma.affiliateCommission.updateMany({ where: { withdrawalId: id, status: "approved" }, data: { withdrawalId: null } }),
  ]);
  return { ok: true };
}

async function people(ids: string[]) {
  const rows = await prisma.user.findMany({ where: { id: { in: ids } }, select: { id: true, name: true, email: true, phone: true } });
  return new Map(rows.map((u) => [u.id, u]));
}

/** GET admin/affiliate-withdrawals?status= */
export async function adminWithdrawals(user: AuthUser, opts: { status?: string | null; page: number }) {
  if (user.role !== "admin") throw Err.forbidden();
  const status = ["pending", "paid", "rejected", "cancelled"].includes(String(opts.status)) ? String(opts.status) : undefined;
  const where: Prisma.AffiliateWithdrawalWhereInput = status ? { status } : {};
  const page = Math.max(1, opts.page);
  const [rows, total, pending] = await Promise.all([
    prisma.affiliateWithdrawal.findMany({ where, orderBy: { createdAt: "desc" }, skip: (page - 1) * 20, take: 20 }),
    prisma.affiliateWithdrawal.count({ where }),
    prisma.affiliateWithdrawal.aggregate({ where: { status: "pending" }, _sum: { amount: true }, _count: { _all: true } }),
  ]);
  const who = await people(rows.map((r) => r.userId));
  return {
    pending: { count: pending._count._all, amount: n(pending._sum.amount) },
    data: rows.map((r) => ({ ...withdrawalView(r), affiliate_id: r.affiliateId, person: who.get(r.userId) ?? null })),
    total,
    page,
    page_size: 20,
  };
}

/** PATCH admin/affiliate-withdrawals/:id {action: pay | reject, reference, note} */
export async function processWithdrawal(user: AuthUser, id: string, input: { action?: unknown; reference?: unknown; note?: unknown }) {
  if (user.role !== "admin") throw Err.forbidden();
  assertUuid(id, "withdrawal not found");
  const w = await prisma.affiliateWithdrawal.findFirst({ where: { id } });
  if (!w) throw Err.notFound("withdrawal not found");
  if (w.status !== "pending") throw Err.invalidInput("this request was already handled");
  const action = String(input.action ?? "");
  const reference = String(input.reference ?? "").trim().slice(0, 255) || null;
  const note = String(input.note ?? "").trim().slice(0, 1000) || null;
  const t = now();
  const where = `${METHODS[w.method] ?? w.method} ${w.account}`;
  if (action === "pay") {
    if (!reference) throw Err.invalidInput("write the transaction reference (e.g. the EVC message number)");
    await prisma.$transaction([
      prisma.affiliateWithdrawal.update({ where: { id }, data: { status: "paid", reference, adminNote: note, processedAt: t, processedBy: user.user_id } }),
      prisma.affiliateCommission.updateMany({ where: { withdrawalId: id, status: "approved" }, data: { status: "paid", paidAt: t, reference } }),
    ]);
    notify({
      userId: w.userId,
      kind: "withdrawal",
      ref: `aff-withdrawal:${id}:paid`,
      title: `Your affiliate withdrawal of ${money(n(w.amount))} was paid`,
      body: `Sent to ${where}. Reference: ${reference}.`,
      link: `/dashboard/affiliate/withdrawals/${id}`,
      email: {
        subject: `Paid: ${money(n(w.amount))} affiliate withdrawal`,
        lines: [`We sent ${money(n(w.amount))} to ${where}.`, `Reference: ${reference}`],
        cta: "See the invoice",
      },
    });
  } else if (action === "reject") {
    await prisma.$transaction([
      prisma.affiliateWithdrawal.update({ where: { id }, data: { status: "rejected", adminNote: note, processedAt: t, processedBy: user.user_id } }),
      // the money goes back to the balance
      prisma.affiliateCommission.updateMany({ where: { withdrawalId: id, status: "approved" }, data: { withdrawalId: null } }),
    ]);
    notify({
      userId: w.userId,
      kind: "withdrawal",
      ref: `aff-withdrawal:${id}:rejected`,
      title: "Your affiliate withdrawal was not approved",
      body: note ? `Reason: ${note}. The money is back in your balance.` : "The money is back in your balance: check your payout details and ask again.",
      link: "/dashboard/affiliate",
    });
  } else throw Err.invalidInput("unknown action");
  return { ok: true };
}

/** GET me/affiliate/withdrawals/:id (the owner) or admin/affiliate-withdrawals/:id — the invoice */
export async function withdrawalInvoice(user: AuthUser, id: string) {
  assertUuid(id, "withdrawal not found");
  const w = await prisma.affiliateWithdrawal.findFirst({ where: { id } });
  if (!w || (user.role !== "admin" && w.userId !== user.user_id)) throw Err.notFound("withdrawal not found");
  const [a, who] = await Promise.all([prisma.affiliate.findFirst({ where: { id: w.affiliateId } }), people([w.userId])]);
  const items = await commissionRows({ withdrawalId: id }, 1, 500);
  const p = who.get(w.userId);
  return {
    ...withdrawalView(w),
    affiliate: { code: a?.code ?? "", name: p?.name ?? "", email: p?.email ?? "", phone: p?.phone ?? null },
    items: items.data.map(({ affiliate: _a, buyer: _b, ...r }) => (void _a, void _b, r)),
  };
}

/** GET admin/affiliates/:id — everything about one affiliate */
export async function adminDetail(user: AuthUser, id: string) {
  if (user.role !== "admin") throw Err.forbidden();
  assertUuid(id, "affiliate not found");
  await sync();
  const a = await prisma.affiliate.findFirst({ where: { id } });
  if (!a) throw Err.notFound("affiliate not found");
  const [who, stats, cfg, withdrawals, recent, signups] = await Promise.all([
    prisma.user.findFirst({ where: { id: a.userId }, select: { name: true, email: true, phone: true, createdAt: true } }),
    statsFor([a.id]),
    settings(),
    prisma.affiliateWithdrawal.findMany({ where: { affiliateId: a.id }, orderBy: { createdAt: "desc" }, take: 50 }),
    commissionRows({ affiliateId: a.id }, 1, 50),
    prisma.user.findMany({ where: { referredBy: a.id }, orderBy: { referredAt: "desc" }, take: 50, select: { name: true, referredAt: true } }),
  ]);
  const s = stats.get(a.id)!;
  return {
    id: a.id,
    code: a.code,
    status: a.status,
    rate: a.rate != null ? Number(a.rate) : null,
    default_rate: cfg.rate,
    clicks: a.clicks,
    joined_at: a.createdAt.toISOString(),
    person: who ? { name: who.name, email: who.email, phone: who.phone, registered_at: who.createdAt?.toISOString() ?? null } : null,
    payout: { method: a.payoutMethod, method_label: a.payoutMethod ? METHODS[a.payoutMethod] ?? a.payoutMethod : null, account: a.payoutAccount, account_name: a.payoutName },
    ...s,
    conversion: a.clicks ? Math.round((1000 * s.signups) / a.clicks) / 10 : 0,
    withdrawals: withdrawals.map(withdrawalView),
    commissions: recent.data,
    signups_recent: signups.map((u) => ({ name: u.name, at: u.referredAt?.toISOString() ?? null })),
  };
}

/** POST admin/affiliates/:id/remind (or id = "all"): a notice (bell + browser push + e-mail) to withdraw */
export async function remind(user: AuthUser, id: string) {
  if (user.role !== "admin") throw Err.forbidden();
  if (id !== "all") assertUuid(id, "affiliate not found");
  await sync();
  const min = await minWithdrawal();
  const rows = await prisma.$queryRaw<{ id: string; user_id: string; available: number }[]>`
    SELECT a.id::text, a.user_id::text, coalesce(sum(c.commission), 0)::float AS available
    FROM affiliates a JOIN affiliate_commissions c ON c.affiliate_id = a.id AND c.status = 'approved' AND c.withdrawal_id IS NULL
    WHERE a.status = 'active' AND (${id} = 'all' OR a.id::text = ${id})
    GROUP BY a.id HAVING coalesce(sum(c.commission), 0) > 0`;
  const day = new Date().toISOString().slice(0, 10);
  let sent = 0;
  for (const r of rows) {
    if (id === "all" && r.available < min) continue;
    sendBalanceNotice(r.user_id, n(r.available), `remind:${r.id}:${day}`, true);
    sent++;
  }
  return { sent };
}
