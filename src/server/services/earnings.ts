/**
 * A18 — Instructor commission, earnings, withdrawals and refunds.
 *
 *  - Commission: the instructor's share (%) of a sale. Every instructor has a rate (their contract); the
 *    platform default applies to everyone else (table commission_rates; a new rate applies to sales from that
 *    moment on, earlier sales keep the rate they were made with). A18 seeded each instructor with the rate of
 *    their latest sale on the old site, and the default with 60 %.
 *  - Earnings: the 11k sales from the old site (Tutor LMS) stay as they are. Each paid course payment / book
 *    order of an instructor in this app gets one row (payment_id / book_order_id), created by syncEarnings()
 *    from the payments themselves — the payment flows are not touched. The row follows the payment: when an
 *    admin refunds or cancels the order, the earning becomes refunded / cancelled and leaves the balance.
 *  - Balance (same rule as Tutor): completed earnings − withdrawals approved or still pending.
 *  - Withdrawals: the instructor asks (≥ the minimum, ≤ the balance, one open request at a time); an admin
 *    approves (after sending the money, with its reference) or rejects (with a reason).
 * Courses / books of admins are platform sales (no instructor share). Diplomas (bundles) are platform sales.
 */
import { Prisma } from "@prisma/client";
import { prisma, newId, now, isUniqueViolation } from "@/lib/db";
import { ApiError, Err } from "@/lib/api/errors";
import type { AuthUser } from "@/lib/auth/request";
import { assertUuid } from "@/lib/uuid";
import { userPhotoUrl } from "@/server/legacy-uploads";
import { decodeHtmlEntities } from "@/lib/html-entities";
import { notify } from "@/server/notify";

export const DONE = ["completed", "wc-completed"];
const isAdmin = (u: AuthUser) => u.role === "admin";
const isInstructor = (u: AuthUser) => u.role === "instructor";
const cents = (v: unknown) => Math.round(Number(v ?? 0) * 100);
const money = (c: number) => Math.round(c) / 100;

// ───────────────────────── rates ─────────────────────────

type RateRow = { userId: string | null; instructorRate: Prisma.Decimal; effectiveFrom: Date };

/** the rate in force at `at` for this instructor (their own, else the platform default) */
export function rateAt(rows: RateRow[], userId: string, at: Date): number {
  const pick = (list: RateRow[]) =>
    list.filter((r) => r.effectiveFrom <= at).sort((a, b) => b.effectiveFrom.getTime() - a.effectiveFrom.getTime())[0];
  const own = pick(rows.filter((r) => r.userId === userId));
  const def = pick(rows.filter((r) => r.userId === null));
  return Number((own ?? def)?.instructorRate ?? 50);
}

/** status of the earning from the payment's status */
export function earningStatus(paymentStatus: string): string {
  const s = paymentStatus.toLowerCase();
  if (s === "paid" || s === "completed") return "completed";
  if (s === "refunded") return "refunded";
  if (s === "cancelled" || s === "canceled" || s === "failed") return "cancelled";
  return "pending";
}

/** split a sale (cents) at the instructor's rate */
export function split(amountCents: number, rate: number) {
  const instructor = Math.round((amountCents * rate) / 100);
  return { instructor, admin: amountCents - instructor };
}

// ───────────────────────── sync (payments → earnings) ─────────────────────────

let lastSync = 0;
let syncing: Promise<{ created: number; updated: number }> | null = null;

/**
 * Creates / updates the earning of every sale made in this app. Idempotent; runs at most once every 5 s per
 * server (every earnings / withdrawal page calls it), and from the daily cron.
 */
export async function syncEarnings(force = false) {
  if (!force && Date.now() - lastSync < 5_000) return { created: 0, updated: 0 };
  if (syncing) return syncing;
  syncing = (async () => {
    try {
      return await doSync();
    } finally {
      lastSync = Date.now();
      syncing = null;
    }
  })();
  return syncing;
}

async function doSync() {
  const [payments, bookOrders, rates, existing] = await Promise.all([
    prisma.payment.findMany({
      where: { legacyOrderItemId: null, deletedAt: null, amount: { gt: 0 } },
      select: {
        id: true,
        amount: true,
        status: true,
        paidAt: true,
        createdAt: true,
        courseId: true,
        orderId: true,
        course: { select: { instructorId: true, instructor: { select: { role: { select: { slug: true } } } } } },
      },
    }),
    prisma.bookOrder.findMany({
      where: { amount: { gt: 0 } },
      select: {
        id: true,
        amount: true,
        status: true,
        paidAt: true,
        createdAt: true,
        bookId: true,
        book: { select: { createdBy: true } },
      },
    }),
    prisma.commissionRate.findMany({ select: { userId: true, instructorRate: true, effectiveFrom: true } }),
    prisma.instructorEarning.findMany({
      where: { OR: [{ paymentId: { not: null } }, { bookOrderId: { not: null } }] },
      select: { id: true, paymentId: true, bookOrderId: true, orderStatus: true },
    }),
  ]);
  const byPayment = new Map(existing.filter((e) => e.paymentId).map((e) => [e.paymentId!, e]));
  const byBookOrder = new Map(existing.filter((e) => e.bookOrderId).map((e) => [e.bookOrderId!, e]));
  // book authors: only instructors earn (admins' books are platform sales)
  const authorIds = [...new Set(bookOrders.map((o) => o.book.createdBy).filter((x): x is string => !!x))];
  const authors = authorIds.length
    ? await prisma.user.findMany({ where: { id: { in: authorIds } }, select: { id: true, role: { select: { slug: true } } } })
    : [];
  const instructorAuthor = new Set(authors.filter((a) => a.role.slug === "instructor").map((a) => a.id));

  const t = now();
  const creates: Prisma.InstructorEarningCreateManyInput[] = [];
  const updates: { id: string; status: string }[] = [];
  const add = (src: {
    key: "payment" | "book";
    id: string;
    amount: Prisma.Decimal;
    status: string;
    paidAt: Date | null;
    createdAt: Date | null;
    instructorId: string;
    courseId?: string | null;
    orderId?: string | null;
    bookId?: string | null;
  }) => {
    const status = earningStatus(src.status);
    const have = src.key === "payment" ? byPayment.get(src.id) : byBookOrder.get(src.id);
    if (have) {
      if (have.orderStatus !== status) updates.push({ id: have.id, status });
      return;
    }
    // a row is made once the sale was paid (later refunds / cancellations then update it)
    if (!src.paidAt && status !== "completed") return;
    const at = src.paidAt ?? src.createdAt ?? t;
    const rate = rateAt(rates, src.instructorId, at);
    const total = cents(src.amount);
    const s = split(total, rate);
    creates.push({
      id: newId(),
      createdAt: at,
      updatedAt: t,
      paidAt: at,
      userId: src.instructorId,
      courseId: src.courseId ?? null,
      orderId: src.orderId ?? null,
      bookId: src.bookId ?? null,
      paymentId: src.key === "payment" ? src.id : null,
      bookOrderId: src.key === "book" ? src.id : null,
      orderStatus: status,
      coursePriceTotal: new Prisma.Decimal(money(total)),
      grandTotal: new Prisma.Decimal(money(total)),
      instructorAmount: new Prisma.Decimal(money(s.instructor)),
      instructorRate: new Prisma.Decimal(rate),
      adminAmount: new Prisma.Decimal(money(s.admin)),
      adminRate: new Prisma.Decimal(100 - rate),
      commissionType: "percent",
      processBy: "laambad",
    });
  };
  for (const p of payments) {
    if (!p.course?.instructorId || p.course.instructor?.role.slug !== "instructor") continue;
    add({ key: "payment", id: p.id, amount: p.amount, status: p.status, paidAt: p.paidAt, createdAt: p.createdAt, instructorId: p.course.instructorId, courseId: p.courseId, orderId: p.orderId });
  }
  for (const o of bookOrders) {
    const author = o.book.createdBy;
    if (!author || !instructorAuthor.has(author)) continue;
    add({ key: "book", id: o.id, amount: o.amount, status: o.status, paidAt: o.paidAt, createdAt: o.createdAt, instructorId: author, bookId: o.bookId });
  }
  if (creates.length) await prisma.instructorEarning.createMany({ data: creates, skipDuplicates: true });
  for (const u of updates) await prisma.instructorEarning.update({ where: { id: u.id }, data: { orderStatus: u.status, updatedAt: t } });
  return { created: creates.length, updated: updates.length };
}

// ───────────────────────── balances ─────────────────────────

type Totals = { sales: number; earned: number; platform: number; refunded: number; withdrawn: number; pending: number; balance: number; count: number };

/** cents per instructor: completed earnings, refunds, withdrawals (approved / pending) */
async function totalsByInstructor(userIds?: string[]): Promise<Map<string, Totals>> {
  const only = userIds ? Prisma.sql`AND user_id = ANY(${userIds}::uuid[])` : Prisma.empty;
  const [earn, wd] = await Promise.all([
    prisma.$queryRaw<{ user_id: string; sales: number; earned: number; platform: number; refunded: number; count: number }[]>`
      SELECT user_id::text,
        COALESCE(round(sum(grand_total) FILTER (WHERE order_status = ANY(${DONE})) * 100), 0)::float AS sales,
        COALESCE(round(sum(instructor_amount) FILTER (WHERE order_status = ANY(${DONE})) * 100), 0)::float AS earned,
        COALESCE(round(sum(admin_amount) FILTER (WHERE order_status = ANY(${DONE})) * 100), 0)::float AS platform,
        COALESCE(round(sum(instructor_amount) FILTER (WHERE order_status = 'refunded') * 100), 0)::float AS refunded,
        (count(*) FILTER (WHERE order_status = ANY(${DONE})))::int AS count
      FROM instructor_earnings WHERE user_id IS NOT NULL ${only}
      GROUP BY user_id`,
    prisma.$queryRaw<{ user_id: string; withdrawn: number; pending: number }[]>`
      SELECT user_id::text,
        COALESCE(round(sum(amount) FILTER (WHERE status = 'approved') * 100), 0)::float AS withdrawn,
        COALESCE(round(sum(amount) FILTER (WHERE status = 'pending') * 100), 0)::float AS pending
      FROM instructor_withdrawals WHERE user_id IS NOT NULL ${only}
      GROUP BY user_id`,
  ]);
  const out = new Map<string, Totals>();
  const get = (id: string) => {
    let t = out.get(id);
    if (!t) out.set(id, (t = { sales: 0, earned: 0, platform: 0, refunded: 0, withdrawn: 0, pending: 0, balance: 0, count: 0 }));
    return t;
  };
  for (const e of earn) Object.assign(get(e.user_id), { sales: e.sales, earned: e.earned, platform: e.platform, refunded: e.refunded, count: e.count });
  for (const w of wd) Object.assign(get(w.user_id), { withdrawn: w.withdrawn, pending: w.pending });
  for (const t of out.values()) t.balance = t.earned - t.withdrawn - t.pending;
  return out;
}

const view = (t: Totals) => ({
  sales: money(t.sales),
  earned: money(t.earned),
  platform: money(t.platform),
  refunded: money(t.refunded),
  withdrawn: money(t.withdrawn),
  pending_withdrawal: money(t.pending),
  balance: money(t.balance),
  sales_count: t.count,
});

async function settings() {
  const s = await prisma.payoutSettings.findFirst({ where: { id: 1 } });
  return { min_withdrawal: s ? Number(s.minWithdrawal) : 10 };
}

async function currentRates() {
  const rows = await prisma.commissionRate.findMany({ orderBy: { effectiveFrom: "desc" } });
  return rows;
}

// ───────────────────────── admin ─────────────────────────

/** GET admin/earnings?q=&page= — every instructor: rate, sales, earned, withdrawn, balance; and the totals. */
export async function adminOverview(user: AuthUser, opts: { q?: string | null; page?: number }) {
  if (!isAdmin(user)) throw Err.forbidden();
  await syncEarnings();
  const [instructors, totals, rates, cfg, pendingWd] = await Promise.all([
    prisma.user.findMany({
      where: { deletedAt: null, role: { slug: "instructor" } },
      select: { id: true, name: true, email: true, avatarUrl: true, isActive: true, _count: { select: { coursesInstructed: { where: { deletedAt: null } } } } },
    }),
    totalsByInstructor(),
    currentRates(),
    settings(),
    prisma.instructorWithdrawal.count({ where: { status: "pending" } }),
  ]);
  const t = now();
  const q = (opts.q ?? "").trim().toLowerCase();
  const empty: Totals = { sales: 0, earned: 0, platform: 0, refunded: 0, withdrawn: 0, pending: 0, balance: 0, count: 0 };
  const rows = instructors
    .map((i) => {
      const tt = totals.get(i.id) ?? empty;
      const own = rates.filter((r) => r.userId === i.id && r.effectiveFrom <= t)[0];
      return {
        instructor: { id: i.id, name: i.name, email: i.email, avatar_url: userPhotoUrl(i.id, i.avatarUrl), active: i.isActive },
        courses: i._count.coursesInstructed,
        rate: rateAt(rates, i.id, t),
        custom_rate: !!own,
        contract_note: own?.note ?? null,
        ...view(tt),
      };
    })
    .filter((r) => !q || r.instructor.name.toLowerCase().includes(q) || r.instructor.email.toLowerCase().includes(q))
    .sort((a, b) => b.sales - a.sales || a.instructor.name.localeCompare(b.instructor.name));
  const size = 15;
  const page = Math.max(1, Math.floor(Number(opts.page)) || 1);

  // admin-owned (platform) earnings from the old site are left out of the instructor totals
  const instructorIds = new Set(instructors.map((i) => i.id));
  const sumI = (k: keyof Totals) => [...totals].filter(([id]) => instructorIds.has(id)).reduce((n, [, x]) => n + x[k], 0);

  const def = rates.filter((r) => r.userId === null && r.effectiveFrom <= t)[0];
  return {
    default_rate: def ? Number(def.instructorRate) : 50,
    min_withdrawal: cfg.min_withdrawal,
    pending_withdrawals: pendingWd,
    totals: {
      sales: money(sumI("sales")),
      instructors_earned: money(sumI("earned")),
      platform: money(sumI("platform")),
      withdrawn: money(sumI("withdrawn")),
      pending_withdrawal: money(sumI("pending")),
      balance_owed: money(sumI("balance")),
      refunded: money(sumI("refunded")),
    },
    page,
    page_size: size,
    total: rows.length,
    data: rows.slice((page - 1) * size, page * size),
  };
}

/** GET admin/earnings/:userId — one instructor (same view as the instructor's own page + rate history). */
export async function adminInstructor(user: AuthUser, instructorId: string, page = 1) {
  if (!isAdmin(user)) throw Err.forbidden();
  assertUuid(instructorId, "instructor not found");
  return instructorView(instructorId, page, true);
}

/** PUT admin/earnings/rates {user_id|null, rate, note} — a new rate from now on (earlier sales keep theirs). */
export async function setRate(user: AuthUser, input: { user_id?: string | null; rate?: unknown; note?: unknown }) {
  if (!isAdmin(user)) throw Err.forbidden();
  const rate = Number(input.rate);
  if (!Number.isFinite(rate) || rate < 0 || rate > 100) throw Err.invalidInput("the instructor share must be between 0 and 100 %");
  const userId = input.user_id ? String(input.user_id) : null;
  if (userId) {
    assertUuid(userId, "instructor not found");
    const u = await prisma.user.findFirst({ where: { id: userId, deletedAt: null, role: { slug: "instructor" } }, select: { id: true } });
    if (!u) throw Err.notFound("instructor not found");
  }
  const note = String(input.note ?? "").trim().slice(0, 1000) || null;
  const t = now();
  await prisma.commissionRate.create({
    data: { id: newId(), userId, instructorRate: new Prisma.Decimal(Math.round(rate * 100) / 100), effectiveFrom: t, note, createdBy: user.user_id, createdAt: t },
  });
  await audit(user, "PUT", "admin/earnings/rates", { user_id: userId, rate, note });
  return { ok: true, user_id: userId, rate, effective_from: t.toISOString() };
}

/** DELETE admin/earnings/rates/:userId — back to the platform default from now on. */
export async function useDefaultRate(user: AuthUser, instructorId: string) {
  if (!isAdmin(user)) throw Err.forbidden();
  assertUuid(instructorId, "instructor not found");
  const rates = await currentRates();
  const t = now();
  const def = rates.filter((r) => r.userId === null && r.effectiveFrom <= t)[0];
  await prisma.commissionRate.create({
    data: { id: newId(), userId: instructorId, instructorRate: def?.instructorRate ?? new Prisma.Decimal(50), effectiveFrom: t, note: "Platform default", createdBy: user.user_id, createdAt: t },
  });
  return { ok: true };
}

/** PUT admin/earnings/settings {min_withdrawal} */
export async function saveSettings(user: AuthUser, input: { min_withdrawal?: unknown }) {
  if (!isAdmin(user)) throw Err.forbidden();
  const min = Number(input.min_withdrawal);
  if (!Number.isFinite(min) || min < 0 || min > 100000) throw Err.invalidInput("invalid minimum withdrawal");
  await prisma.payoutSettings.upsert({
    where: { id: 1 },
    create: { id: 1, minWithdrawal: new Prisma.Decimal(min), updatedBy: user.user_id },
    update: { minWithdrawal: new Prisma.Decimal(min), updatedAt: now(), updatedBy: user.user_id },
  });
  return settings();
}

// ───────────────────────── instructor ─────────────────────────

/** GET my/earnings?page= — my balance, rate, sales per course and the latest sales. */
export async function myEarnings(user: AuthUser, page = 1) {
  if (!isInstructor(user) && !isAdmin(user)) throw Err.forbidden();
  await syncEarnings();
  return instructorView(user.user_id, page, false);
}

async function instructorView(instructorId: string, page: number, forAdmin: boolean) {
  const size = 15;
  const p = Math.max(1, Math.floor(Number(page)) || 1);
  const [person, totals, rates, cfg, rows, count, perCourse, withdrawals] = await Promise.all([
    prisma.user.findFirst({ where: { id: instructorId }, select: { id: true, name: true, email: true, avatarUrl: true } }),
    totalsByInstructor([instructorId]),
    currentRates(),
    settings(),
    prisma.instructorEarning.findMany({
      where: { userId: instructorId },
      orderBy: [{ createdAt: "desc" }, { id: "asc" }],
      skip: (p - 1) * size,
      take: size,
      include: { course: { select: { title: true } } },
    }),
    prisma.instructorEarning.count({ where: { userId: instructorId } }),
    prisma.$queryRaw<{ title: string | null; course_id: string | null; book_id: string | null; sales: number; earned: number; n: number }[]>`
      SELECT COALESCE(c.title, b.title) AS title, e.course_id::text, e.book_id::text,
        COALESCE(sum(e.grand_total), 0)::float AS sales, COALESCE(sum(e.instructor_amount), 0)::float AS earned, count(*)::int AS n
      FROM instructor_earnings e
      LEFT JOIN courses c ON c.id = e.course_id
      LEFT JOIN books b ON b.id = e.book_id
      WHERE e.user_id = ${instructorId}::uuid AND e.order_status = ANY(${DONE})
      GROUP BY 1, 2, 3 ORDER BY sales DESC LIMIT 50`,
    prisma.instructorWithdrawal.findMany({ where: { userId: instructorId }, orderBy: { createdAt: "desc" }, take: 50 }),
  ]);
  if (!person) throw Err.notFound("instructor not found");
  const bookIds = [...new Set(rows.map((r) => r.bookId).filter((x): x is string => !!x))];
  const books = bookIds.length ? await prisma.book.findMany({ where: { id: { in: bookIds } }, select: { id: true, title: true } }) : [];
  const bookTitle = new Map(books.map((b) => [b.id, b.title]));
  const t = now();
  const history = rates
    .filter((r) => r.userId === instructorId)
    .map((r) => ({ rate: Number(r.instructorRate), from: r.effectiveFrom.toISOString(), note: r.note }));
  return {
    instructor: { id: person.id, name: person.name, ...(forAdmin ? { email: person.email } : {}), avatar_url: userPhotoUrl(person.id, person.avatarUrl) },
    rate: rateAt(rates, instructorId, t),
    rate_history: history,
    min_withdrawal: cfg.min_withdrawal,
    ...view(totals.get(instructorId) ?? { sales: 0, earned: 0, platform: 0, refunded: 0, withdrawn: 0, pending: 0, balance: 0, count: 0 }),
    per_item: perCourse.map((r) => ({ title: decodeHtmlEntities(r.title ?? "—"), kind: r.book_id ? "book" : "course", sales: r.sales, earned: r.earned, count: r.n })),
    page: p,
    page_size: size,
    total: count,
    data: rows.map((r) => ({
      id: r.id,
      date: (r.paidAt ?? r.createdAt)?.toISOString() ?? null,
      item: r.bookId ? bookTitle.get(r.bookId) ?? "Book" : decodeHtmlEntities(r.course?.title ?? "—"),
      kind: r.bookId ? "book" : "course",
      status: DONE.includes(r.orderStatus ?? "") ? "completed" : (r.orderStatus ?? "").replace(/^wc-/, ""),
      sale: Number(r.grandTotal ?? 0),
      rate: Number(r.instructorRate ?? 0),
      earned: Number(r.instructorAmount ?? 0),
      platform: Number(r.adminAmount ?? 0),
      source: r.paymentId || r.bookOrderId ? "laambad" : "old_site",
    })),
    withdrawals: withdrawals.map(withdrawalView),
  };
}

// ───────────────────────── withdrawals ─────────────────────────

const METHODS: Record<string, string> = { evc: "EVC Plus", zaad: "Zaad", sahal: "Sahal", edahab: "eDahab", bank: "Bank transfer" };

/** "a:7:{s:19:"withdraw_method_key";…}" (PHP serialize from Tutor) → method name + the fields' values */
export function parseTutorMethod(data: string | null | undefined): { method: string | null; details: string | null } {
  if (!data) return { method: null, details: null };
  const method = /"withdraw_method_name";s:\d+:"([^"]*)"/.exec(data)?.[1] ?? null;
  const details: string[] = [];
  const re = /s:\d+:"([a-z_]+)";a:2:\{s:5:"value";s:\d+:"([^"]*)"/g;
  let m: RegExpExecArray | null;
  while ((m = re.exec(data))) if (m[2].trim()) details.push(`${m[1].replace(/_/g, " ")}: ${m[2].trim()}`);
  return { method, details: details.join(" · ") || null };
}

function withdrawalView(w: Awaited<ReturnType<typeof prisma.instructorWithdrawal.findMany>>[number]) {
  const legacy = parseTutorMethod(w.methodData);
  return {
    id: w.id,
    amount: Number(w.amount ?? 0),
    status: w.status ?? "pending",
    method: w.method ? METHODS[w.method] ?? w.method : legacy.method,
    account: w.account ?? null,
    account_name: w.accountName ?? null,
    details: w.method ? [w.accountName, w.account].filter(Boolean).join(" · ") : legacy.details,
    note: w.note ?? null,
    admin_note: w.adminNote ?? null,
    reference: w.reference ?? null,
    created_at: w.createdAt?.toISOString() ?? null,
    processed_at: w.processedAt?.toISOString() ?? null,
    source: w.legacyWithdrawId ? "old_site" : "laambad",
  };
}

/** POST my/withdrawals {amount, method, account, account_name, note} */
export async function requestWithdrawal(
  user: AuthUser,
  input: { amount?: unknown; method?: unknown; account?: unknown; account_name?: unknown; note?: unknown }
) {
  if (!isInstructor(user)) throw Err.forbidden();
  await syncEarnings(true);
  const amount = Math.round(Number(input.amount) * 100) / 100;
  const method = String(input.method ?? "");
  const account = String(input.account ?? "").trim().slice(0, 255);
  const accountName = String(input.account_name ?? "").trim().slice(0, 255);
  if (!METHODS[method]) throw Err.invalidInput("choose how you want to be paid");
  if (!account) throw Err.invalidInput(method === "bank" ? "write the bank account number" : "write the phone number");
  if (!accountName) throw Err.invalidInput("write the account holder's name");
  if (!Number.isFinite(amount) || amount <= 0) throw Err.invalidInput("write the amount");
  const cfg = await settings();
  if (amount < cfg.min_withdrawal) throw Err.invalidInput(`the minimum withdrawal is $${cfg.min_withdrawal.toFixed(2)}`);
  const pendingError = () => new ApiError(409, "withdrawal_pending", "you already have a request waiting; wait for it or cancel it first");
  const open = await prisma.instructorWithdrawal.count({ where: { userId: user.user_id, status: "pending" } });
  if (open) throw pendingError();
  const t = (await totalsByInstructor([user.user_id])).get(user.user_id);
  const balance = t ? t.balance : 0;
  if (cents(amount) > balance) throw Err.invalidInput(`you can withdraw at most $${money(balance).toFixed(2)}`);
  const ts = now();
  // F8: a parallel request can pass the count above; the index "one pending per user" refuses the second insert
  const row = await prisma.instructorWithdrawal
    .create({
      data: {
        id: newId(),
        userId: user.user_id,
        amount: new Prisma.Decimal(amount),
        status: "pending",
        method,
        account,
        accountName,
        note: String(input.note ?? "").trim().slice(0, 1000) || null,
        createdAt: ts,
        updatedAt: ts,
      },
    })
    .catch((e: unknown) => {
      throw isUniqueViolation(e) ? pendingError() : e;
    });
  return withdrawalView(row);
}

/** DELETE my/withdrawals/:id — the instructor cancels a request still waiting. */
export async function cancelWithdrawal(user: AuthUser, id: string) {
  assertUuid(id, "request not found");
  const done = await prisma.instructorWithdrawal.updateMany({
    where: { id, userId: user.user_id, status: "pending" },
    data: { status: "cancelled", updatedAt: now() },
  });
  if (done.count !== 1) throw Err.notFound("no waiting request");
  return { ok: true };
}

/** GET admin/withdrawals?status=&q=&page= */
export async function adminWithdrawals(user: AuthUser, opts: { status?: string | null; q?: string | null; page?: number }) {
  if (!isAdmin(user)) throw Err.forbidden();
  await syncEarnings();
  const status = ["pending", "approved", "rejected", "cancelled"].includes(String(opts.status)) ? String(opts.status) : null;
  const q = (opts.q ?? "").trim().slice(0, 100);
  const where: Prisma.InstructorWithdrawalWhereInput = {
    ...(status ? { status } : {}),
    ...(q ? { user: { OR: [{ name: { contains: q, mode: "insensitive" } }, { email: { contains: q, mode: "insensitive" } }] } } : {}),
  };
  const size = 15;
  const page = Math.max(1, Math.floor(Number(opts.page)) || 1);
  const [rows, total, counts] = await Promise.all([
    prisma.instructorWithdrawal.findMany({
      where,
      include: { user: { select: { id: true, name: true, email: true, avatarUrl: true } } },
      orderBy: [{ createdAt: "desc" }],
      skip: (page - 1) * size,
      take: size,
    }),
    prisma.instructorWithdrawal.count({ where }),
    prisma.instructorWithdrawal.groupBy({ by: ["status"], _count: { _all: true }, _sum: { amount: true } }),
  ]);
  const ids = [...new Set(rows.map((r) => r.userId).filter((x): x is string => !!x))];
  const balances = await totalsByInstructor(ids);
  return {
    counts: Object.fromEntries(counts.map((c) => [c.status ?? "pending", { count: c._count._all, amount: Number(c._sum.amount ?? 0) }])),
    page,
    page_size: size,
    total,
    data: rows.map((r) => ({
      ...withdrawalView(r),
      instructor: r.user ? { id: r.user.id, name: r.user.name, email: r.user.email, avatar_url: userPhotoUrl(r.user.id, r.user.avatarUrl) } : null,
      // what the instructor would still have after this request (the request is already counted)
      balance_after: r.userId ? money(balances.get(r.userId)?.balance ?? 0) : null,
    })),
  };
}

/** POST admin/withdrawals/:id {action: approve|reject, reference?, note?} */
export async function processWithdrawal(user: AuthUser, id: string, input: { action?: unknown; reference?: unknown; note?: unknown }) {
  if (!isAdmin(user)) throw Err.forbidden();
  assertUuid(id, "request not found");
  const action = String(input.action ?? "");
  if (action !== "approve" && action !== "reject") throw Err.invalidInput("action must be approve or reject");
  const reference = String(input.reference ?? "").trim().slice(0, 255) || null;
  const note = String(input.note ?? "").trim().slice(0, 1000) || null;
  if (action === "reject" && !note) throw Err.invalidInput("write why the request is rejected");
  const t = now();
  const done = await prisma.instructorWithdrawal.updateMany({
    where: { id, status: "pending" },
    data: { status: action === "approve" ? "approved" : "rejected", reference, adminNote: note, processedAt: t, processedBy: user.user_id, updatedAt: t },
  });
  if (done.count !== 1) throw Err.conflict("not_pending", "this request is no longer waiting");
  const w = await prisma.instructorWithdrawal.findFirst({ where: { id } });
  await audit(user, "POST", `admin/withdrawals/${id}`, { action, reference, amount: Number(w?.amount ?? 0) });
  if (w?.userId) {
    const amt = `$${Number(w.amount ?? 0).toFixed(2)}`;
    notify({
      userId: w.userId,
      kind: "withdrawal",
      ref: `withdrawal:${id}`,
      // A49: "withdrawal approved and sent to your <method> account, reference <ref>"
      wa:
        action === "approve"
          ? { template: "withdrawal_approved", vars: [amt, (w.method && METHODS[w.method]) || w.method || "payout", reference || `WD-${id.slice(0, 8).toUpperCase()}`] }
          : undefined,
      title: action === "approve" ? `Withdrawal paid: ${amt}` : `Withdrawal not approved: ${amt}`,
      body:
        action === "approve"
          ? `Your withdrawal of ${amt} was sent${reference ? ` (reference ${reference})` : ""}.`
          : `Your withdrawal of ${amt} was not approved: ${note}. The amount is back in your balance.`,
      link: "/dashboard/earnings",
      email: {
        subject: action === "approve" ? `Your Laambad withdrawal of ${amt} was paid` : `Your Laambad withdrawal of ${amt} was not approved`,
        lines:
          action === "approve"
            ? [`We sent ${amt} to your account${reference ? ` (reference ${reference})` : ""}.`]
            : [`Reason: ${note}`, "The amount is back in your balance; you can ask again."],
        cta: "Open my earnings",
      },
    });
  }
  return withdrawalView(w!);
}

async function audit(user: AuthUser, method: string, path: string, metadata: Record<string, unknown>) {
  try {
    await prisma.auditLog.create({
      data: { id: newId(), createdAt: now(), userId: user.user_id, roleSlug: user.role, method, path, statusCode: BigInt(200), metadata: metadata as Prisma.InputJsonValue },
    });
  } catch {
    /* best effort */
  }
}


