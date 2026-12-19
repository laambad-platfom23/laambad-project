/**
 * A21 — Reports & business analytics (admin). One page with seven reports, the same filters for all —
 * date range (Mogadishu days), course, instructor, category — and a CSV download (opens in Excel).
 *
 *   sales        orders, revenue, payments, refunds (courses, books, diplomas, exam preps)
 *   courses      enrollments, learners, revenue, completion and rating per course
 *   learning     lessons completed, completion rate, certificates, quiz attempts
 *   users        registrations, sign-ins, active users (DAU / WAU / MAU), students vs learners
 *   traffic      visitors, sources, top pages, devices, conversion (visit → sign-up → purchase)
 *   sessions     signed-in sessions, visits and how long they last
 *   instructors  courses, learners, sales, earnings, commission, withdrawals, rating
 *
 * "Students" (studying an open course) and "registered accounts" come from server/audience.ts (one definition).
 */
import { Prisma } from "@prisma/client";
import { prisma } from "@/lib/db";
import { Err } from "@/lib/api/errors";
import type { AuthUser } from "@/lib/auth/request";
import { ENROLLED, OPEN_ENROLLMENT, learnerCount, studentCount } from "@/server/audience";
import { decodeHtmlEntities } from "@/lib/html-entities";
import { paymentMethodLabel } from "@/lib/payment-labels";

const KIND_LABEL: Record<string, string> = { course: "Course", book: "Book", diploma: "Diploma", exam_prep: "Exam prep" };
const kindLabel = (k: unknown) => KIND_LABEL[String(k)] ?? String(k ?? "");

export const REPORTS = ["sales", "courses", "learning", "users", "traffic", "sessions", "instructors"] as const;
export type ReportName = (typeof REPORTS)[number];

const TZ = "Africa/Mogadishu";
// F7: refund_requested is still a sale until an admin approves the refund
const PAID = ["paid", "success", "completed", "wc-completed", "refund_requested"];
const PENDING = ["pending", "on-hold", "on_hold", "processing"];
const UUID = /^[0-9a-f-]{36}$/i;
const n = (v: unknown) => Number(v ?? 0);
const money = (v: unknown) => Math.round(n(v) * 100) / 100;

type Filters = { from: Date; to: Date; fromDay: string; toDay: string; courseId: string | null; instructorId: string | null; categoryId: string | null; byMonth: boolean };

function dayString(d: Date) {
  return new Date(d.getTime() + 3 * 3_600_000).toISOString().slice(0, 10);
}

export function parseFilters(q: URLSearchParams): Filters {
  const today = dayString(new Date());
  const toDay = /^\d{4}-\d{2}-\d{2}$/.test(q.get("to") ?? "") ? q.get("to")! : today;
  let fromDay = /^\d{4}-\d{2}-\d{2}$/.test(q.get("from") ?? "") ? q.get("from")! : dayString(new Date(Date.now() - 29 * 86_400_000));
  const to = new Date(new Date(`${toDay}T00:00:00+03:00`).getTime() + 86_400_000);
  let from = new Date(`${fromDay}T00:00:00+03:00`);
  if (Number.isNaN(from.getTime()) || Number.isNaN(to.getTime())) throw Err.invalidInput("choose valid dates");
  if (from >= to) throw Err.invalidInput("the start date must be before the end date");
  // at most 20 years in one report (all of Laambad's history)
  if (to.getTime() - from.getTime() > 7305 * 86_400_000) {
    from = new Date(to.getTime() - 7305 * 86_400_000);
    fromDay = dayString(from);
  }
  const id = (k: string) => {
    const v = q.get(k);
    return v && UUID.test(v) ? v : null;
  };
  // charts: one point per day up to 3 months, else one per month
  const byMonth = to.getTime() - from.getTime() > 92 * 86_400_000;
  return { from, to, fromDay, toDay, courseId: id("course_id"), instructorId: id("instructor_id"), categoryId: id("category_id"), byMonth };
}

/** course filters on alias c */
function courseWhere(f: Filters) {
  const parts: Prisma.Sql[] = [];
  if (f.courseId) parts.push(Prisma.sql`c.id = ${f.courseId}::uuid`);
  if (f.instructorId) parts.push(Prisma.sql`c.instructor_id = ${f.instructorId}::uuid`);
  if (f.categoryId) parts.push(Prisma.sql`c.category_id = ${f.categoryId}::uuid`);
  return parts.length ? Prisma.sql`AND ${Prisma.join(parts, " AND ")}` : Prisma.empty;
}
const local = (f: Filters, col: Prisma.Sql) =>
  f.byMonth ? Prisma.sql`to_char((${col}) AT TIME ZONE ${TZ}, 'YYYY-MM')` : Prisma.sql`to_char((${col}) AT TIME ZONE ${TZ}, 'YYYY-MM-DD')`;

/** every day of the range (so a chart has no holes) */
function days(f: Filters) {
  const out: string[] = [];
  if (f.byMonth) {
    let [y, m] = f.fromDay.split("-").map(Number);
    const [ty, tm] = f.toDay.split("-").map(Number);
    while (y < ty || (y === ty && m <= tm)) {
      out.push(`${y}-${String(m).padStart(2, "0")}`);
      m++;
      if (m > 12) {
        m = 1;
        y++;
      }
    }
    return out;
  }
  for (let t = new Date(`${f.fromDay}T12:00:00+03:00`).getTime(); t < f.to.getTime(); t += 86_400_000) out.push(dayString(new Date(t)));
  return out;
}
function fill(f: Filters, rows: { d: string }[], keys: string[]) {
  const by = new Map(rows.map((r) => [r.d, r as unknown as Record<string, unknown>]));
  return days(f).map((d) => {
    const r = by.get(d);
    const o: Record<string, number | string> = { date: d };
    for (const k of keys) o[k] = n(r?.[k]);
    return o;
  });
}

type Column = { key: string; label: string };
export type Pie = { title: string; format?: "money" | "number"; data: { name: string; value: number }[] };

/** biggest slices first; past `max` they are added up as "Other"; empty slices dropped */
function pie(title: string, items: { name: unknown; value: unknown }[], format: Pie["format"] = "number", max = 6): Pie {
  const list = items
    .map((i) => ({ name: String(i.name ?? "—") || "—", value: Math.round(n(i.value) * 100) / 100 }))
    .filter((i) => i.value > 0)
    .sort((a, b) => b.value - a.value);
  const head = list.slice(0, max);
  const rest = list.slice(max).reduce((t, i) => t + i.value, 0);
  if (rest > 0) head.push({ name: "Other", value: Math.round(rest * 100) / 100 });
  return { title, format, data: head };
}
export type Report = {
  name: ReportName;
  title: string;
  filters: { from: string; to: string; course_id: string | null; instructor_id: string | null; category_id: string | null };
  note?: string;
  summary: { label: string; value: number; format?: "money" | "percent" | "number" | "duration"; hint?: string }[];
  series?: { title: string; keys: { key: string; label: string; format?: "money" | "number" }[]; data: Record<string, number | string>[] };
  breakdowns?: { title: string; columns: Column[]; rows: Record<string, unknown>[] }[];
  /** donut charts (label → value) */
  pies?: Pie[];
  table: { title: string; columns: Column[]; rows: Record<string, unknown>[]; total: number };
};

// ───────────────────────── sales ─────────────────────────

function ordersCte(f: Filters) {
  const bookOk = !f.courseId && !f.categoryId;
  const instr = f.instructorId;
  return Prisma.sql`
    o AS (
      SELECT 'course'::text AS kind, p.id, p.user_id, coalesce(p.paid_at, p.created_at) AS at, p.amount::numeric AS amount,
             lower(p.status) AS status, p.provider, c.title AS item, p.refunded_at
      FROM payments p JOIN courses c ON c.id = p.course_id
      WHERE p.deleted_at IS NULL ${courseWhere(f)}
      ${bookOk ? Prisma.sql`
      UNION ALL
      SELECT 'book', bo.id, bo.user_id, coalesce(bo.paid_at, bo.created_at), bo.amount::numeric, lower(bo.status), bo.provider, b.title, NULL
      FROM book_orders bo JOIN books b ON b.id = bo.book_id
      WHERE true ${instr ? Prisma.sql`AND b.created_by = ${instr}::uuid` : Prisma.empty}
      UNION ALL
      SELECT 'exam_prep', ep.id, ep.user_id, coalesce(ep.paid_at, ep.created_at), ep.amount::numeric, lower(ep.status), ep.provider, e.title, NULL
      FROM exam_prep_purchases ep JOIN exam_preps e ON e.id = ep.exam_id
      WHERE ep.amount > 0 ${instr ? Prisma.sql`AND e.instructor_id = ${instr}::uuid` : Prisma.empty}` : Prisma.empty}
      ${bookOk && !instr ? Prisma.sql`
      UNION ALL
      SELECT 'diploma', bd.id, bd.user_id, coalesce(bd.paid_at, bd.created_at), bd.amount::numeric, lower(bd.status), bd.provider, bn.title, NULL
      FROM bundle_orders bd JOIN bundles bn ON bn.id = bd.bundle_id` : Prisma.empty}
    )`;
}

async function sales(f: Filters): Promise<Report> {
  const range = Prisma.sql`o.at >= ${f.from} AND o.at < ${f.to}`;
  const [sum] = await prisma.$queryRaw<Record<string, number>[]>`
    WITH ${ordersCte(f)}
    SELECT count(*)::int AS orders,
      count(*) FILTER (WHERE status = ANY(${PAID}))::int AS paid,
      coalesce(sum(amount) FILTER (WHERE status = ANY(${PAID})), 0)::float AS revenue,
      count(*) FILTER (WHERE status = ANY(${PENDING}))::int AS pending,
      coalesce(sum(amount) FILTER (WHERE status = ANY(${PENDING})), 0)::float AS pending_amount,
      count(*) FILTER (WHERE status = 'refunded')::int AS refunded,
      coalesce(sum(amount) FILTER (WHERE status = 'refunded'), 0)::float AS refunded_amount,
      count(*) FILTER (WHERE status IN ('failed','cancelled','canceled'))::int AS failed,
      count(*) FILTER (WHERE status = ANY(${PAID}) AND amount = 0)::int AS free_orders
    FROM o WHERE ${range}`;
  const series = await prisma.$queryRaw<{ d: string; orders: number; revenue: number; refunds: number }[]>`
    WITH ${ordersCte(f)}
    SELECT ${local(f, Prisma.sql`o.at`)} AS d, count(*) FILTER (WHERE status = ANY(${PAID}))::int AS orders,
      coalesce(sum(amount) FILTER (WHERE status = ANY(${PAID})), 0)::float AS revenue,
      coalesce(sum(amount) FILTER (WHERE status = 'refunded'), 0)::float AS refunds
    FROM o WHERE ${range} GROUP BY 1`;
  const byKind = await prisma.$queryRaw<{ kind: string; orders: number; revenue: number }[]>`
    WITH ${ordersCte(f)}
    SELECT kind, count(*) FILTER (WHERE status = ANY(${PAID}))::int AS orders, coalesce(sum(amount) FILTER (WHERE status = ANY(${PAID})), 0)::float AS revenue
    FROM o WHERE ${range} GROUP BY 1 ORDER BY 3 DESC`;
  const byProvider = await prisma.$queryRaw<{ provider: string; orders: number; revenue: number }[]>`
    WITH ${ordersCte(f)}
    SELECT coalesce(provider, '—') AS provider, count(*)::int AS orders, coalesce(sum(amount), 0)::float AS revenue
    FROM o WHERE ${range} AND status = ANY(${PAID}) GROUP BY 1 ORDER BY 3 DESC`;
  const rows = await prisma.$queryRaw<Record<string, unknown>[]>`
    WITH ${ordersCte(f)}
    SELECT to_char(o.at AT TIME ZONE ${TZ}, 'YYYY-MM-DD HH24:MI') AS date, o.kind, o.item, u.name AS customer, u.email, o.amount::float AS amount,
      o.status, coalesce(o.provider, '') AS provider, o.id
    FROM o LEFT JOIN users u ON u.id = o.user_id WHERE ${range} ORDER BY o.at DESC LIMIT 5000`;
  const s = sum ?? {};
  return {
    name: "sales",
    title: "Sales",
    filters: filtersView(f),
    note: f.courseId || f.categoryId ? "Course / category filter: only course orders are counted." : undefined,
    summary: [
      { label: "Revenue (paid)", value: money(s.revenue), format: "money" },
      { label: "Paid orders", value: n(s.paid), hint: `${n(s.free_orders)} free` },
      { label: "Average order", value: n(s.paid) - n(s.free_orders) > 0 ? money(n(s.revenue) / (n(s.paid) - n(s.free_orders))) : 0, format: "money" },
      { label: "Pending", value: n(s.pending), hint: `$${money(s.pending_amount).toFixed(2)} waiting` },
      { label: "Refunded", value: money(s.refunded_amount), format: "money", hint: `${n(s.refunded)} orders` },
      { label: "Failed / cancelled", value: n(s.failed) },
    ],
    series: { title: f.byMonth ? "Revenue per month" : "Revenue per day", keys: [{ key: "revenue", label: "Revenue", format: "money" }, { key: "refunds", label: "Refunds", format: "money" }, { key: "orders", label: "Paid orders" }], data: fill(f, series, ["revenue", "refunds", "orders"]) },
    pies: [
      pie("Orders by status", [
        { name: "Paid", value: s.paid },
        { name: "Pending", value: s.pending },
        { name: "Refunded", value: s.refunded },
        { name: "Failed / cancelled", value: s.failed },
      ]),
      pie("Revenue by product", byKind.map((r) => ({ name: kindLabel(r.kind), value: r.revenue })), "money"),
      pie("Revenue by payment method", mergeMethods(byProvider).map((r) => ({ name: r.provider, value: r.revenue })), "money"),
    ],
    table: {
      title: "Orders",
      columns: [
        { key: "date", label: "Date" },
        { key: "kind", label: "Product" },
        { key: "item", label: "Item" },
        { key: "customer", label: "Customer" },
        { key: "email", label: "Email" },
        { key: "amount", label: "Amount (USD)" },
        { key: "status", label: "Status" },
        { key: "provider", label: "Method" },
        { key: "id", label: "Order id" },
      ],
      rows: rows.map((r) => ({ ...r, item: decodeHtmlEntities(String(r.item ?? "")), kind: kindLabel(r.kind), provider: paymentMethodLabel(String(r.provider ?? "")) })),
      total: rows.length,
    },
  };
}

/** the same method under several stored names (wafi / wc-waafipay / waafipay) is one row */
function mergeMethods(rows: { provider: string; orders: number; revenue: number }[]) {
  const by = new Map<string, { provider: string; orders: number; revenue: number }>();
  for (const r of rows) {
    const label = paymentMethodLabel(r.provider);
    const cur = by.get(label) ?? { provider: label, orders: 0, revenue: 0 };
    cur.orders += n(r.orders);
    cur.revenue = money(cur.revenue + n(r.revenue));
    by.set(label, cur);
  }
  return [...by.values()].sort((a, b) => b.revenue - a.revenue);
}

// ───────────────────────── courses ─────────────────────────

async function courses(f: Filters): Promise<Report> {
  const rows = await prisma.$queryRaw<Record<string, unknown>[]>`
    WITH cs AS (
      SELECT c.id, c.title, c.status, u.name AS instructor, cat.name AS category
      FROM courses c JOIN users u ON u.id = c.instructor_id LEFT JOIN course_categories cat ON cat.id = c.category_id
      WHERE c.deleted_at IS NULL ${courseWhere(f)}
    ),
    en AS (
      SELECT e.course_id,
        -- A47: Enrollments = every enrollment of the course
        count(*) FILTER (WHERE e.deleted_at IS NULL)::int AS learners,
        count(*) FILTER (WHERE ${OPEN_ENROLLMENT} AND coalesce(e.enrolled_at, e.created_at) >= ${f.from} AND coalesce(e.enrolled_at, e.created_at) < ${f.to})::int AS new_enrollments,
        -- completed = of the learners who ENROLLED in the dates, how many finished (so the date filter changes it)
        count(*) FILTER (WHERE ${OPEN_ENROLLMENT} AND coalesce(e.enrolled_at, e.created_at) >= ${f.from} AND coalesce(e.enrolled_at, e.created_at) < ${f.to} AND (e.completed_at IS NOT NULL OR lower(e.status) = 'completed'))::int AS completed
      FROM enrollments e JOIN users u ON u.id = e.user_id JOIN courses c ON c.id = e.course_id
      WHERE e.course_id IN (SELECT id FROM cs) GROUP BY 1
    ),
    pay AS (
      SELECT p.course_id, count(*)::int AS paid_orders, coalesce(sum(p.amount), 0)::float AS revenue,
        count(*) FILTER (WHERE lower(p.status) = 'refunded')::int AS refunds
      FROM payments p
      WHERE p.deleted_at IS NULL AND p.course_id IN (SELECT id FROM cs)
        AND coalesce(p.paid_at, p.created_at) >= ${f.from} AND coalesce(p.paid_at, p.created_at) < ${f.to}
        AND lower(p.status) = ANY(${[...PAID, "refunded"]})
      GROUP BY 1
    ),
    rv AS (
      SELECT course_id, round(avg(rating)::numeric, 2)::float AS rating, count(*)::int AS reviews
      FROM course_reviews WHERE deleted_at IS NULL AND is_approved AND course_id IN (SELECT id FROM cs) GROUP BY 1
    ),
    ce AS (SELECT course_id, count(*)::int AS certificates FROM certificates WHERE deleted_at IS NULL AND course_id IN (SELECT id FROM cs)
           AND issued_at >= ${f.from} AND issued_at < ${f.to} GROUP BY 1),
    qz AS (SELECT q.course_id, round(avg(qa.percent)::numeric, 1)::float AS avg_quiz, count(*)::int AS quiz_attempts,
             round(100.0 * count(*) FILTER (WHERE qa.passed) / nullif(count(*), 0), 1)::float AS quiz_pass_rate
           FROM quiz_attempts qa JOIN quizzes q ON q.id = qa.quiz_id
           WHERE qa.deleted_at IS NULL AND qa.finished_at >= ${f.from} AND qa.finished_at < ${f.to} AND q.course_id IN (SELECT id FROM cs) GROUP BY 1)
    SELECT cs.id, cs.title, cs.status, cs.instructor, coalesce(cs.category, '') AS category,
      coalesce(en.new_enrollments, 0) AS new_enrollments, coalesce(en.learners, 0) AS learners,
      coalesce(pay.paid_orders, 0) - coalesce(pay.refunds, 0) AS paid_orders, coalesce(pay.revenue, 0) AS revenue_incl_refunded,
      coalesce(en.completed, 0) AS completed,
      CASE WHEN coalesce(en.new_enrollments, 0) > 0 THEN round(100.0 * coalesce(en.completed, 0) / en.new_enrollments, 1)::float ELSE 0 END AS completion_rate,
      coalesce(ce.certificates, 0) AS certificates, rv.rating, coalesce(rv.reviews, 0) AS reviews,
      qz.avg_quiz, coalesce(qz.quiz_attempts, 0) AS quiz_attempts, qz.quiz_pass_rate
    FROM cs LEFT JOIN en ON en.course_id = cs.id LEFT JOIN pay ON pay.course_id = cs.id LEFT JOIN rv ON rv.course_id = cs.id LEFT JOIN ce ON ce.course_id = cs.id
    LEFT JOIN qz ON qz.course_id = cs.id
    ORDER BY coalesce(pay.revenue, 0) DESC, coalesce(en.new_enrollments, 0) DESC, cs.title LIMIT 2000`;
  // paid revenue without refunded orders
  const paidRev = await prisma.$queryRaw<{ course_id: string; revenue: number }[]>`
    SELECT p.course_id, coalesce(sum(p.amount), 0)::float AS revenue FROM payments p JOIN courses c ON c.id = p.course_id
    WHERE p.deleted_at IS NULL AND lower(p.status) = ANY(${PAID}) AND coalesce(p.paid_at, p.created_at) >= ${f.from} AND coalesce(p.paid_at, p.created_at) < ${f.to} ${courseWhere(f)}
    GROUP BY 1`;
  const rev = new Map(paidRev.map((r) => [r.course_id, r.revenue]));
  const list = rows.map((r) => {
    const { revenue_incl_refunded, ...rest } = r;
    void revenue_incl_refunded;
    return { ...rest, title: decodeHtmlEntities(String(r.title ?? "")), revenue: money(rev.get(String(r.id)) ?? 0) } as Record<string, unknown>;
  });
  list.sort((a, b) => n(b.revenue) - n(a.revenue) || n(b.new_enrollments) - n(a.new_enrollments));
  const tot = (k: string) => list.reduce((s, r) => s + n((r as Record<string, unknown>)[k]), 0);
  const learners = await learnerCount({ courseId: f.courseId ?? undefined, instructorId: f.instructorId ?? undefined, categoryId: f.categoryId ?? undefined });
  const completedAll = tot("completed");
  const enrollAll = tot("new_enrollments");
  return {
    name: "courses",
    title: "Courses",
    filters: filtersView(f),
    summary: [
      { label: "Courses", value: list.length, hint: `${list.filter((r) => r.status === "published").length} published` },
      { label: "New enrollments", value: tot("new_enrollments") },
      { label: "Students (open course)", value: learners },
      { label: "Revenue", value: money(tot("revenue")), format: "money" },
      { label: "Completion rate", value: enrollAll ? Math.round((1000 * completedAll) / enrollAll) / 10 : 0, format: "percent", hint: `${completedAll} of ${enrollAll} who enrolled in these dates finished` },
      { label: "Certificates", value: tot("certificates") },
    ],
    table: {
      title: "Course performance",
      columns: [
        { key: "title", label: "Course" },
        { key: "instructor", label: "Instructor" },
        { key: "category", label: "Category" },
        { key: "status", label: "Status" },
        { key: "new_enrollments", label: "New enrollments" },
        { key: "learners", label: "Enrollments" },
        { key: "paid_orders", label: "Paid orders" },
        { key: "revenue", label: "Revenue (USD)" },
        { key: "completed", label: "Completed (of new)" },
        { key: "completion_rate", label: "Completion %" },
        { key: "certificates", label: "Certificates (dates)" },
        { key: "rating", label: "Rating" },
        { key: "reviews", label: "Reviews" },
        { key: "avg_quiz", label: "Avg quiz score %" },
        { key: "quiz_pass_rate", label: "Quiz pass %" },
      ],
      rows: list,
      total: list.length,
    },
  };
}

// ───────────────────────── learning ─────────────────────────

async function learning(f: Filters): Promise<Report> {
  const cw = courseWhere(f);
  const [lessons, certs, quiz, done] = await Promise.all([
    prisma.$queryRaw<{ d: string; n: number }[]>`
      SELECT ${local(f, Prisma.sql`lp.completed_at`)} AS d, count(*)::int AS n
      FROM lesson_progresses lp JOIN lessons l ON l.id = lp.lesson_id JOIN sections s ON s.id = l.section_id JOIN courses c ON c.id = s.course_id
      WHERE lp.deleted_at IS NULL AND lp.completed AND lp.completed_at >= ${f.from} AND lp.completed_at < ${f.to} ${cw} GROUP BY 1`,
    prisma.$queryRaw<{ d: string; n: number }[]>`
      SELECT ${local(f, Prisma.sql`ct.issued_at`)} AS d, count(*)::int AS n FROM certificates ct JOIN courses c ON c.id = ct.course_id
      WHERE ct.deleted_at IS NULL AND ct.issued_at >= ${f.from} AND ct.issued_at < ${f.to} ${cw} GROUP BY 1`,
    prisma.$queryRaw<{ d: string; n: number }[]>`
      SELECT ${local(f, Prisma.sql`qa.finished_at`)} AS d, count(*)::int AS n
      FROM quiz_attempts qa JOIN quizzes q ON q.id = qa.quiz_id JOIN courses c ON c.id = q.course_id
      WHERE qa.deleted_at IS NULL AND qa.finished_at >= ${f.from} AND qa.finished_at < ${f.to} ${cw} GROUP BY 1`.catch(() => []),
    prisma.$queryRaw<{ d: string; n: number }[]>`
      SELECT ${local(f, Prisma.sql`e.completed_at`)} AS d, count(*)::int AS n FROM enrollments e JOIN courses c ON c.id = e.course_id
      WHERE e.deleted_at IS NULL AND e.completed_at >= ${f.from} AND e.completed_at < ${f.to} ${cw} GROUP BY 1`,
  ]);
  const merged = new Map<string, { d: string; lessons: number; certificates: number; quiz_attempts: number; courses_completed: number }>();
  const put = (rows: { d: string; n: number }[], k: "lessons" | "certificates" | "quiz_attempts" | "courses_completed") => {
    for (const r of rows) {
      const cur = merged.get(r.d) ?? { d: r.d, lessons: 0, certificates: 0, quiz_attempts: 0, courses_completed: 0 };
      cur[k] = n(r.n);
      merged.set(r.d, cur);
    }
  };
  put(lessons, "lessons");
  put(certs, "certificates");
  put(quiz, "quiz_attempts");
  put(done, "courses_completed");
  const sumOf = (rows: { n: number }[]) => rows.reduce((s, r) => s + n(r.n), 0);
  // progress per course: average share of lessons done by the course's learners
  const perCourse = await prisma.$queryRaw<Record<string, unknown>[]>`
    WITH cs AS (SELECT c.id, c.title FROM courses c WHERE c.deleted_at IS NULL ${cw}),
    ls AS (SELECT s.course_id, count(*)::int AS lessons FROM lessons l JOIN sections s ON s.id = l.section_id
           WHERE l.deleted_at IS NULL AND s.deleted_at IS NULL AND s.course_id IN (SELECT id FROM cs) GROUP BY 1),
    le AS (SELECT DISTINCT e.course_id, e.user_id, (e.completed_at IS NOT NULL OR lower(e.status) = 'completed') AS done
           FROM enrollments e JOIN users u ON u.id = e.user_id JOIN courses c ON c.id = e.course_id
           WHERE ${OPEN_ENROLLMENT} AND e.course_id IN (SELECT id FROM cs) AND coalesce(e.enrolled_at, e.created_at) >= ${f.from} AND coalesce(e.enrolled_at, e.created_at) < ${f.to}),
    pr AS (SELECT s.course_id, lp.user_id, count(*)::int AS done_lessons FROM lesson_progresses lp
           JOIN lessons l ON l.id = lp.lesson_id JOIN sections s ON s.id = l.section_id
           WHERE lp.deleted_at IS NULL AND lp.completed AND l.deleted_at IS NULL AND s.course_id IN (SELECT id FROM cs) GROUP BY 1, 2)
    SELECT cs.id, cs.title, coalesce(ls.lessons, 0) AS lessons, count(le.user_id)::int AS learners,
      count(le.user_id) FILTER (WHERE le.done)::int AS completed,
      CASE WHEN count(le.user_id) > 0 THEN round(100.0 * count(le.user_id) FILTER (WHERE le.done) / count(le.user_id), 1)::float ELSE 0 END AS completion_rate,
      CASE WHEN count(le.user_id) > 0 AND coalesce(ls.lessons, 0) > 0
        THEN round(100.0 * avg(LEAST(coalesce(pr.done_lessons, 0), ls.lessons)::numeric / ls.lessons), 1)::float ELSE 0 END AS avg_progress,
      count(le.user_id) FILTER (WHERE coalesce(pr.done_lessons, 0) = 0)::int AS not_started
    FROM cs LEFT JOIN ls ON ls.course_id = cs.id LEFT JOIN le ON le.course_id = cs.id
    LEFT JOIN pr ON pr.course_id = le.course_id AND pr.user_id = le.user_id
    GROUP BY cs.id, cs.title, ls.lessons HAVING count(le.user_id) > 0
    ORDER BY count(le.user_id) DESC LIMIT 2000`;
  const learners = perCourse.reduce((s, r) => s + n(r.learners), 0);
  const completed = perCourse.reduce((s, r) => s + n(r.completed), 0);
  const notStarted = perCourse.reduce((s, r) => s + n(r.not_started), 0);
  return {
    name: "learning",
    title: "Learning",
    filters: filtersView(f),
    summary: [
      { label: "Lessons completed", value: sumOf(lessons) },
      { label: "Courses completed", value: sumOf(done) },
      { label: "Certificates issued", value: sumOf(certs) },
      { label: "Quiz attempts", value: sumOf(quiz) },
      { label: "Completion rate", value: learners ? Math.round((1000 * completed) / learners) / 10 : 0, format: "percent", hint: `${completed} of ${learners} who enrolled in these dates` },
      { label: "Never started", value: learners ? Math.round((1000 * notStarted) / learners) / 10 : 0, format: "percent", hint: `${notStarted} learners with no lesson done` },
    ],
    series: {
      title: f.byMonth ? "Learning activity per month" : "Learning activity per day",
      keys: [
        { key: "lessons", label: "Lessons completed" },
        { key: "quiz_attempts", label: "Quiz attempts" },
        { key: "certificates", label: "Certificates" },
        { key: "courses_completed", label: "Courses completed" },
      ],
      data: fill(f, [...merged.values()], ["lessons", "quiz_attempts", "certificates", "courses_completed"]),
    },
    table: {
      title: "Progress per course (students who enrolled in these dates)",
      columns: [
        { key: "title", label: "Course" },
        { key: "lessons", label: "Lessons" },
        { key: "learners", label: "Enrollments" },
        { key: "avg_progress", label: "Average progress %" },
        { key: "completed", label: "Completed" },
        { key: "completion_rate", label: "Completion %" },
        { key: "not_started", label: "Not started" },
      ],
      rows: perCourse.map((r) => ({ ...r, title: decodeHtmlEntities(String(r.title ?? "")) })),
      total: perCourse.length,
    },
  };
}

// ───────────────────────── users ─────────────────────────

async function users(f: Filters): Promise<Report> {
  const [reg, logins, active, methods, totals] = await Promise.all([
    prisma.$queryRaw<{ d: string; n: number }[]>`
      SELECT ${local(f, Prisma.sql`u.created_at`)} AS d, count(*)::int AS n FROM users u
      WHERE u.deleted_at IS NULL AND u.role_id IN (SELECT id FROM roles WHERE slug = 'user') AND u.created_at >= ${f.from} AND u.created_at < ${f.to} GROUP BY 1`,
    prisma.$queryRaw<{ d: string; n: number; failed: number; users: number }[]>`
      SELECT ${local(f, Prisma.sql`created_at`)} AS d, count(*) FILTER (WHERE success)::int AS n, count(*) FILTER (WHERE NOT success)::int AS failed,
        count(DISTINCT user_id) FILTER (WHERE success)::int AS users
      FROM login_events WHERE created_at >= ${f.from} AND created_at < ${f.to} GROUP BY 1`,
    prisma.$queryRaw<{ d: string; n: number }[]>`
      SELECT d, count(DISTINCT uid)::int AS n FROM (
        SELECT ${local(f, Prisma.sql`last_seen_at`)} AS d, user_id AS uid FROM visit_sessions WHERE user_id IS NOT NULL AND last_seen_at >= ${f.from} AND last_seen_at < ${f.to}
        UNION ALL
        SELECT ${local(f, Prisma.sql`created_at`)}, user_id FROM login_events WHERE success AND user_id IS NOT NULL AND created_at >= ${f.from} AND created_at < ${f.to}
      ) x GROUP BY 1`,
    prisma.$queryRaw<{ method: string; n: number }[]>`
      SELECT method, count(*)::int AS n FROM login_events WHERE success AND created_at >= ${f.from} AND created_at < ${f.to} GROUP BY 1 ORDER BY 2 DESC`,
    prisma.$queryRaw<Record<string, number>[]>`
      SELECT
        (SELECT count(DISTINCT uid) FROM (SELECT user_id uid FROM visit_sessions WHERE user_id IS NOT NULL AND last_seen_at >= now() - interval '1 day'
           UNION SELECT user_id FROM login_events WHERE success AND created_at >= now() - interval '1 day') a)::int AS dau,
        (SELECT count(DISTINCT uid) FROM (SELECT user_id uid FROM visit_sessions WHERE user_id IS NOT NULL AND last_seen_at >= now() - interval '7 days'
           UNION SELECT user_id FROM login_events WHERE success AND created_at >= now() - interval '7 days') a)::int AS wau,
        (SELECT count(DISTINCT uid) FROM (SELECT user_id uid FROM visit_sessions WHERE user_id IS NOT NULL AND last_seen_at >= now() - interval '30 days'
           UNION SELECT user_id FROM login_events WHERE success AND created_at >= now() - interval '30 days') a)::int AS mau,
        (SELECT count(DISTINCT uid) FROM (SELECT user_id uid FROM visit_sessions WHERE user_id IS NOT NULL AND last_seen_at >= ${f.from} AND last_seen_at < ${f.to}
           UNION SELECT user_id FROM login_events WHERE success AND created_at >= ${f.from} AND created_at < ${f.to}) a)::int AS active_range`,
  ]);
  const [students, learners] = await Promise.all([studentCount(), learnerCount()]);
  const merged = new Map<string, Record<string, number | string>>();
  const put = (rows: { d: string }[], map: (r: Record<string, unknown>) => Record<string, number>) => {
    for (const r of rows) merged.set(r.d, { ...(merged.get(r.d) ?? { d: r.d }), ...map(r as Record<string, unknown>) });
  };
  put(reg, (r) => ({ registrations: n(r.n) }));
  put(logins, (r) => ({ sign_ins: n(r.n), failed_sign_ins: n(r.failed), users_signed_in: n(r.users) }));
  put(active, (r) => ({ active_users: n(r.n) }));
  const data = fill(f, [...merged.values()] as unknown as { d: string }[], ["registrations", "sign_ins", "users_signed_in", "active_users", "failed_sign_ins"]);
  const t = totals[0] ?? {};
  const sum = (k: string) => data.reduce((s, r) => s + n(r[k]), 0);
  return {
    name: "users",
    title: "Users",
    filters: filtersView(f),
    note: "Students = people studying at least one open (paid or free) course — the same number as the home page, the dashboards and the course cards. Registered accounts = everyone who signed up as a student. Sign-ins and active users are counted from 30 Nov 2026 (when tracking started).",
    summary: [
      { label: "Registered accounts", value: students },
      { label: "Students (studying)", value: learners, hint: students ? `${Math.round((100 * learners) / students)}% of registered accounts` : undefined },
      { label: "New registrations", value: sum("registrations") },
      { label: "Sign-ins", value: sum("sign_ins"), hint: `${sum("failed_sign_ins")} failed` },
      { label: "Active users (range)", value: n(t.active_range) },
      { label: "DAU / WAU / MAU", value: n(t.dau), hint: `${n(t.wau)} this week · ${n(t.mau)} this month` },
    ],
    series: {
      title: f.byMonth ? "Registrations, sign-ins and active users per month" : "Registrations, sign-ins and active users per day",
      keys: [
        { key: "registrations", label: "Registrations" },
        { key: "sign_ins", label: "Sign-ins" },
        { key: "active_users", label: "Active users" },
      ],
      data,
    },
    breakdowns: [{ title: "Sign-in method", columns: [{ key: "method", label: "Method" }, { key: "n", label: "Sign-ins" }], rows: methods }],
    table: {
      title: f.byMonth ? "Per month" : "Per day",
      columns: [
        { key: "date", label: "Date" },
        { key: "registrations", label: "Registrations" },
        { key: "sign_ins", label: "Sign-ins" },
        { key: "users_signed_in", label: "Users signed in" },
        { key: "active_users", label: "Active users" },
        { key: "failed_sign_ins", label: "Failed sign-ins" },
      ],
      rows: [...data].reverse(),
      total: data.length,
    },
  };
}

// ───────────────────────── traffic ─────────────────────────

async function traffic(f: Filters): Promise<Report> {
  const range = Prisma.sql`started_at >= ${f.from} AND started_at < ${f.to}`;
  const [tot] = await prisma.$queryRaw<Record<string, number>[]>`
    SELECT count(*)::int AS visits, count(DISTINCT visitor_id)::int AS visitors, coalesce(sum(pages), 0)::int AS pages,
      coalesce(avg(EXTRACT(EPOCH FROM (last_seen_at - started_at))), 0)::float AS avg_seconds,
      count(*) FILTER (WHERE pages <= 1)::int AS bounces
    FROM visit_sessions WHERE ${range}`;
  const series = await prisma.$queryRaw<{ d: string; visitors: number; visits: number; pages: number }[]>`
    SELECT ${local(f, Prisma.sql`started_at`)} AS d, count(DISTINCT visitor_id)::int AS visitors, count(*)::int AS visits, coalesce(sum(pages), 0)::int AS pages
    FROM visit_sessions WHERE ${range} GROUP BY 1`;
  // a sign-up / a buyer counts for the source of their FIRST visit
  const bySource = await prisma.$queryRaw<Record<string, unknown>[]>`
    WITH v AS (SELECT * FROM visit_sessions WHERE ${range}),
    first_src AS (
      SELECT DISTINCT ON (user_id) user_id, source FROM visit_sessions WHERE user_id IS NOT NULL ORDER BY user_id, started_at
    ),
    signups AS (
      SELECT fs.source, count(*)::int AS n FROM users u JOIN first_src fs ON fs.user_id = u.id
      WHERE u.created_at >= ${f.from} AND u.created_at < ${f.to} GROUP BY 1
    ),
    buyers AS (
      SELECT fs.source, count(DISTINCT x.user_id)::int AS n FROM (
        SELECT user_id FROM payments WHERE deleted_at IS NULL AND lower(status) = ANY(${PAID}) AND amount > 0 AND coalesce(paid_at, created_at) >= ${f.from} AND coalesce(paid_at, created_at) < ${f.to}
        UNION ALL SELECT user_id FROM book_orders WHERE lower(status) = 'paid' AND amount > 0 AND coalesce(paid_at, created_at) >= ${f.from} AND coalesce(paid_at, created_at) < ${f.to}
        UNION ALL SELECT user_id FROM exam_prep_purchases WHERE status = 'paid' AND amount > 0 AND coalesce(paid_at, created_at) >= ${f.from} AND coalesce(paid_at, created_at) < ${f.to}
      ) x JOIN first_src fs ON fs.user_id = x.user_id GROUP BY 1
    )
    SELECT s.source, s.visits, s.visitors, coalesce(su.n, 0) AS signups, coalesce(b.n, 0) AS buyers,
      CASE WHEN s.visitors > 0 THEN round(100.0 * coalesce(su.n, 0) / s.visitors, 2)::float ELSE 0 END AS signup_rate
    FROM (SELECT source, count(*)::int AS visits, count(DISTINCT visitor_id)::int AS visitors FROM v GROUP BY 1) s
    LEFT JOIN signups su ON su.source = s.source LEFT JOIN buyers b ON b.source = s.source
    ORDER BY s.visits DESC`;
  const [pages, devices, countries, conv] = await Promise.all([
    prisma.$queryRaw<Record<string, unknown>[]>`
      SELECT path, count(*)::int AS views, count(DISTINCT visitor_id)::int AS visitors FROM page_views
      WHERE created_at >= ${f.from} AND created_at < ${f.to} GROUP BY 1 ORDER BY 2 DESC LIMIT 25`,
    prisma.$queryRaw<Record<string, unknown>[]>`SELECT coalesce(device, '—') AS device, count(*)::int AS visits FROM visit_sessions WHERE ${range} GROUP BY 1 ORDER BY 2 DESC`,
    prisma.$queryRaw<Record<string, unknown>[]>`SELECT coalesce(country, '—') AS country, count(*)::int AS visits FROM visit_sessions WHERE ${range} GROUP BY 1 ORDER BY 2 DESC LIMIT 15`,
    prisma.$queryRaw<Record<string, number>[]>`
      SELECT
        (SELECT count(*) FROM users u WHERE u.deleted_at IS NULL AND u.role_id IN (SELECT id FROM roles WHERE slug = 'user') AND u.created_at >= ${f.from} AND u.created_at < ${f.to})::int AS signups,
        (SELECT count(DISTINCT user_id) FROM (
          SELECT user_id FROM payments WHERE deleted_at IS NULL AND lower(status) = ANY(${PAID}) AND amount > 0 AND coalesce(paid_at, created_at) >= ${f.from} AND coalesce(paid_at, created_at) < ${f.to}
          UNION ALL SELECT user_id FROM book_orders WHERE lower(status) = 'paid' AND amount > 0 AND coalesce(paid_at, created_at) >= ${f.from} AND coalesce(paid_at, created_at) < ${f.to}
          UNION ALL SELECT user_id FROM exam_prep_purchases WHERE status = 'paid' AND amount > 0 AND coalesce(paid_at, created_at) >= ${f.from} AND coalesce(paid_at, created_at) < ${f.to}
        ) x)::int AS buyers`,
  ]);
  const t = tot ?? {};
  const c = conv[0] ?? {};
  const attributedSignups = bySource.reduce((x, r) => x + n(r.signups), 0);
  const attributedBuyers = bySource.reduce((x, r) => x + n(r.buyers), 0);
  const visitors = n(t.visitors);
  return {
    name: "traffic",
    title: "Traffic",
    filters: filtersView(f),
    note: "Counted by Laambad itself from 30 Nov 2026 (no outside analytics). Bots are not counted. Conversion: visitors → new sign-ups → buyers in the same dates.",
    summary: [
      { label: "Visitors", value: visitors },
      { label: "Visits", value: n(t.visits), hint: `${n(t.visits) ? (n(t.pages) / n(t.visits)).toFixed(1) : "0"} pages per visit` },
      { label: "Page views", value: n(t.pages) },
      { label: "Average visit", value: Math.round(n(t.avg_seconds)), format: "duration" },
      { label: "Bounce rate", value: n(t.visits) ? Math.round((1000 * n(t.bounces)) / n(t.visits)) / 10 : 0, format: "percent", hint: "visits with one page" },
      // only the sign-ups that came through a counted visit (a sign-up from before tracking has no visit)
      { label: "Sign-up conversion", value: visitors ? Math.min(100, Math.round((1000 * attributedSignups) / visitors) / 10) : 0, format: "percent", hint: `${attributedSignups} of ${n(c.signups)} sign-ups came from a visit · ${attributedBuyers} buyers` },
    ],
    series: {
      title: f.byMonth ? "Visitors per month" : "Visitors per day",
      keys: [
        { key: "visitors", label: "Visitors" },
        { key: "visits", label: "Visits" },
        { key: "pages", label: "Page views" },
      ],
      data: fill(f, series, ["visitors", "visits", "pages"]),
    },
    breakdowns: [
      { title: "Top pages", columns: [{ key: "path", label: "Page" }, { key: "views", label: "Views" }, { key: "visitors", label: "Visitors" }], rows: pages },
      { title: "Devices", columns: [{ key: "device", label: "Device" }, { key: "visits", label: "Visits" }], rows: devices },
      { title: "Countries", columns: [{ key: "country", label: "Country" }, { key: "visits", label: "Visits" }], rows: countries },
    ],
    table: {
      title: "Traffic sources and conversion",
      columns: [
        { key: "source", label: "Source" },
        { key: "visits", label: "Visits" },
        { key: "visitors", label: "Visitors" },
        { key: "signups", label: "Sign-ups" },
        { key: "signup_rate", label: "Sign-up %" },
        { key: "buyers", label: "Buyers" },
      ],
      rows: bySource,
      total: bySource.length,
    },
  };
}

// ───────────────────────── sessions ─────────────────────────

async function sessions(f: Filters): Promise<Report> {
  const range = Prisma.sql`started_at >= ${f.from} AND started_at < ${f.to}`;
  const [now5, open, series, buckets, devices] = await Promise.all([
    prisma.visitSession.count({ where: { lastSeenAt: { gte: new Date(Date.now() - 5 * 60_000) } } }),
    prisma.$queryRaw<Record<string, number>[]>`SELECT count(*)::int AS sessions, count(DISTINCT user_id)::int AS users FROM sessions WHERE expires_at > now()`,
    prisma.$queryRaw<{ d: string; visits: number; minutes: number; signed_in: number }[]>`
      SELECT ${local(f, Prisma.sql`started_at`)} AS d, count(*)::int AS visits,
        round(coalesce(avg(EXTRACT(EPOCH FROM (last_seen_at - started_at))), 0)::numeric / 60, 1)::float AS minutes,
        count(*) FILTER (WHERE user_id IS NOT NULL)::int AS signed_in
      FROM visit_sessions WHERE ${range} GROUP BY 1`,
    prisma.$queryRaw<{ bucket: string; visits: number }[]>`
      SELECT b.bucket, count(v.id)::int AS visits FROM (VALUES (1, 'under 1 min'), (2, '1–5 min'), (3, '5–15 min'), (4, '15–30 min'), (5, '30 min +')) b(k, bucket)
      LEFT JOIN (
        SELECT id, CASE WHEN s < 60 THEN 1 WHEN s < 300 THEN 2 WHEN s < 900 THEN 3 WHEN s < 1800 THEN 4 ELSE 5 END AS k
        FROM (SELECT id, EXTRACT(EPOCH FROM (last_seen_at - started_at)) AS s FROM visit_sessions WHERE ${range}) x
      ) v ON v.k = b.k GROUP BY b.k, b.bucket ORDER BY b.k`,
    prisma.$queryRaw<Record<string, unknown>[]>`
      SELECT coalesce(device, '—') AS device, count(*)::int AS visits,
        round(coalesce(avg(EXTRACT(EPOCH FROM (last_seen_at - started_at))), 0)::numeric / 60, 1)::float AS avg_minutes
      FROM visit_sessions WHERE ${range} GROUP BY 1 ORDER BY 2 DESC`,
  ]);
  const data = fill(f, series, ["visits", "signed_in", "minutes"]);
  const visits = data.reduce((s, r) => s + n(r.visits), 0);
  const avgMin = visits ? data.reduce((s, r) => s + n(r.minutes) * n(r.visits), 0) / visits : 0;
  const o = open[0] ?? {};
  return {
    name: "sessions",
    title: "Sessions",
    filters: filtersView(f),
    note: "Online now = active in the last 5 minutes. A visit ends after 30 minutes without activity. Signed-in sessions = devices that can still use the site without signing in again.",
    summary: [
      { label: "Online now", value: now5 },
      { label: "Signed-in sessions", value: n(o.sessions), hint: `${n(o.users)} users` },
      { label: "Visits", value: visits },
      { label: "Average visit", value: Math.round(avgMin * 60), format: "duration" },
      { label: "Signed-in visits", value: data.reduce((s, r) => s + n(r.signed_in), 0) },
    ],
    series: { title: f.byMonth ? "Visits per month" : "Visits per day", keys: [{ key: "visits", label: "Visits" }, { key: "signed_in", label: "Signed in" }, { key: "minutes", label: "Average minutes" }], data },
    breakdowns: [
      { title: "How long visits last", columns: [{ key: "bucket", label: "Length" }, { key: "visits", label: "Visits" }], rows: buckets },
      { title: "By device", columns: [{ key: "device", label: "Device" }, { key: "visits", label: "Visits" }, { key: "avg_minutes", label: "Average minutes" }], rows: devices },
    ],
    table: {
      title: f.byMonth ? "Per month" : "Per day",
      columns: [
        { key: "date", label: "Date" },
        { key: "visits", label: "Visits" },
        { key: "signed_in", label: "Signed in" },
        { key: "minutes", label: "Average minutes" },
      ],
      rows: [...data].reverse(),
      total: data.length,
    },
  };
}

// ───────────────────────── instructors ─────────────────────────

async function instructors(f: Filters): Promise<Report> {
  const rows = await prisma.$queryRaw<Record<string, unknown>[]>`
    WITH ins AS (
      SELECT u.id, u.name, u.email FROM users u JOIN roles r ON r.id = u.role_id
      WHERE u.deleted_at IS NULL AND r.slug = 'instructor' ${f.instructorId ? Prisma.sql`AND u.id = ${f.instructorId}::uuid` : Prisma.empty}
    ),
    cs AS (SELECT c.instructor_id, count(*) FILTER (WHERE c.status = 'published')::int AS published, count(*)::int AS courses
           FROM courses c WHERE c.deleted_at IS NULL AND c.instructor_id IN (SELECT id FROM ins) ${courseWhere(f)} GROUP BY 1),
    -- A47: an instructor's Enrollments = every enrollment in all their courses
    le AS (SELECT c.instructor_id, count(*)::int AS learners,
             count(*) FILTER (WHERE coalesce(e.enrolled_at, e.created_at) >= ${f.from} AND coalesce(e.enrolled_at, e.created_at) < ${f.to})::int AS new_enrollments
           FROM enrollments e JOIN users u ON u.id = e.user_id JOIN courses c ON c.id = e.course_id
           WHERE ${ENROLLED} AND u.role_id IN (SELECT id FROM roles WHERE slug = 'user') AND c.instructor_id IN (SELECT id FROM ins) ${courseWhere(f)} GROUP BY 1),
    ea AS (SELECT ie.user_id, coalesce(sum(ie.grand_total), 0)::float AS sales, coalesce(sum(ie.instructor_amount), 0)::float AS earned,
             coalesce(sum(ie.admin_amount), 0)::float AS commission, count(*)::int AS sales_count
           FROM instructor_earnings ie WHERE ie.user_id IN (SELECT id FROM ins) AND lower(ie.order_status) IN ('completed','wc-completed')
             AND coalesce(ie.paid_at, ie.created_at) >= ${f.from} AND coalesce(ie.paid_at, ie.created_at) < ${f.to}
             ${f.courseId ? Prisma.sql`AND ie.course_id = ${f.courseId}::uuid` : Prisma.empty}
           GROUP BY 1),
    wd AS (SELECT w.user_id,
             coalesce(sum(w.amount) FILTER (WHERE lower(w.status) IN ('approved','paid','completed') AND coalesce(w.processed_at, w.updated_at, w.created_at) >= ${f.from} AND coalesce(w.processed_at, w.updated_at, w.created_at) < ${f.to}), 0)::float AS withdrawn,
             coalesce(sum(w.amount) FILTER (WHERE lower(w.status) = 'pending'), 0)::float AS pending_withdrawal
           FROM instructor_withdrawals w WHERE w.user_id IN (SELECT id FROM ins) GROUP BY 1),
    rt AS (SELECT DISTINCT ON (coalesce(user_id::text, '')) user_id, instructor_rate FROM commission_rates
           WHERE effective_from <= now() ORDER BY coalesce(user_id::text, ''), effective_from DESC),
    rv AS (SELECT c.instructor_id, round(avg(r.rating)::numeric, 2)::float AS rating, count(*)::int AS reviews
           FROM course_reviews r JOIN courses c ON c.id = r.course_id WHERE r.deleted_at IS NULL AND r.is_approved AND c.instructor_id IN (SELECT id FROM ins) GROUP BY 1)
    SELECT ins.id, ins.name, ins.email, coalesce(cs.published, 0) AS published_courses, coalesce(le.learners, 0) AS learners,
      coalesce(le.new_enrollments, 0) AS new_enrollments, coalesce(ea.sales_count, 0) AS sales_count, coalesce(ea.sales, 0) AS sales,
      coalesce(ea.earned, 0) AS earned, coalesce(ea.commission, 0) AS commission,
      coalesce(own.instructor_rate, def.instructor_rate, 50)::float AS rate,
      coalesce(wd.withdrawn, 0) AS withdrawn, coalesce(wd.pending_withdrawal, 0) AS pending_withdrawal, rv.rating, coalesce(rv.reviews, 0) AS reviews
    FROM ins LEFT JOIN cs ON cs.instructor_id = ins.id LEFT JOIN le ON le.instructor_id = ins.id LEFT JOIN ea ON ea.user_id = ins.id
    LEFT JOIN wd ON wd.user_id = ins.id LEFT JOIN rv ON rv.instructor_id = ins.id
    LEFT JOIN rt own ON own.user_id = ins.id LEFT JOIN rt def ON def.user_id IS NULL
    ORDER BY coalesce(ea.sales, 0) DESC, coalesce(le.learners, 0) DESC, ins.name`;
  const tot = (k: string) => rows.reduce((s, r) => s + n(r[k]), 0);
  return {
    name: "instructors",
    title: "Instructors",
    filters: filtersView(f),
    summary: [
      { label: "Instructors", value: rows.length, hint: `${rows.filter((r) => n(r.published_courses) > 0).length} with published courses` },
      { label: "Sales", value: money(tot("sales")), format: "money", hint: `${tot("sales_count")} sales` },
      { label: "Instructors earned", value: money(tot("earned")), format: "money" },
      { label: "Laambad commission", value: money(tot("commission")), format: "money" },
      { label: "Withdrawn", value: money(tot("withdrawn")), format: "money", hint: `$${money(tot("pending_withdrawal")).toFixed(2)} waiting` },
      { label: "New enrollments", value: tot("new_enrollments") },
    ],
    table: {
      title: "Instructor performance",
      columns: [
        { key: "name", label: "Instructor" },
        { key: "email", label: "Email" },
        { key: "published_courses", label: "Published courses" },
        { key: "learners", label: "Enrollments" },
        { key: "new_enrollments", label: "New enrollments" },
        { key: "sales_count", label: "Sales" },
        { key: "sales", label: "Sales (USD)" },
        { key: "rate", label: "Instructor %" },
        { key: "earned", label: "Earned (USD)" },
        { key: "commission", label: "Commission (USD)" },
        { key: "withdrawn", label: "Withdrawn (USD)" },
        { key: "pending_withdrawal", label: "Pending withdrawal" },
        { key: "rating", label: "Rating" },
        { key: "reviews", label: "Reviews" },
      ],
      rows,
      total: rows.length,
    },
  };
}

function filtersView(f: Filters) {
  return { from: f.fromDay, to: f.toDay, course_id: f.courseId, instructor_id: f.instructorId, category_id: f.categoryId };
}

const RUN: Record<ReportName, (f: Filters) => Promise<Report>> = { sales, courses, learning, users, traffic, sessions, instructors };

/** GET admin/reports/:name */
/** A25: course analytics — an instructor runs these reports on their own courses only */
export const INSTRUCTOR_REPORTS: ReportName[] = ["courses", "learning"];

export async function run(user: AuthUser, name: string, q: URLSearchParams): Promise<Report> {
  if (!(REPORTS as readonly string[]).includes(name)) throw Err.notFound("report not found");
  if (user.role !== "admin") {
    if (user.role !== "instructor" || !INSTRUCTOR_REPORTS.includes(name as ReportName)) throw Err.forbidden();
    const f = { ...parseFilters(q), instructorId: user.user_id };
    // a course filter must be one of mine
    if (f.courseId) {
      const own = await prisma.course.findFirst({ where: { id: f.courseId, instructorId: user.user_id }, select: { id: true } });
      if (!own) throw Err.forbidden();
    }
    const r = withPies(await RUN[name as ReportName](f));
    // the instructor column says nothing on their own report
    return { ...r, table: { ...r.table, columns: r.table.columns.filter((c) => c.key !== "instructor") } };
  }
  const r = await RUN[name as ReportName](parseFilters(q));
  return withPies(r);
}

/** donuts for the reports whose numbers are already in the table / breakdowns */
function withPies(r: Report): Report {
  const rows = r.table.rows;
  const sumBy = (key: string, val: string) => {
    const m = new Map<string, number>();
    for (const x of rows) m.set(String(x[key] ?? "—") || "—", (m.get(String(x[key] ?? "—") || "—") ?? 0) + n(x[val]));
    return [...m].map(([name, value]) => ({ name, value }));
  };
  const bd = (title: string) => r.breakdowns?.find((b) => b.title === title)?.rows ?? [];
  const keepBreakdowns = (titles: string[]) => r.breakdowns?.filter((b) => titles.includes(b.title));
  if (r.name === "courses") {
    return {
      ...r,
      pies: [
        pie("Revenue by course", rows.map((x) => ({ name: x.title, value: x.revenue })), "money", 5),
        pie("New enrollments by category", sumBy("category", "new_enrollments"), "number", 5),
        pie("Courses by status", sumBy("status", "learners").map((x) => ({ ...x, value: rows.filter((y) => (String(y.status ?? "—") || "—") === x.name).length }))),
      ],
    };
  }
  if (r.name === "learning") {
    const completed = rows.reduce((t, x) => t + n(x.completed), 0);
    const notStarted = rows.reduce((t, x) => t + n(x.not_started), 0);
    const learners = rows.reduce((t, x) => t + n(x.learners), 0);
    return {
      ...r,
      pies: [
        pie("Where students are", [
          { name: "Completed", value: completed },
          { name: "In progress", value: Math.max(0, learners - completed - notStarted) },
          { name: "Not started", value: notStarted },
        ]),
        pie("Activity in the dates", (r.series?.keys ?? []).map((k) => ({ name: k.label, value: (r.series?.data ?? []).reduce((t, d) => t + n(d[k.key]), 0) }))),
        pie("Enrollments by course", rows.map((x) => ({ name: x.title, value: x.learners })), "number", 5),
      ],
    };
  }
  if (r.name === "users") {
    const students = n(r.summary[0]?.value);
    const learners = n(r.summary[1]?.value);
    return {
      ...r,
      breakdowns: [],
      pies: [
        pie("Registered accounts", [
          { name: "Studying a course (students)", value: learners },
          { name: "Never enrolled / no open course", value: Math.max(0, students - learners) },
        ]),
        pie("Sign-in method", bd("Sign-in method").map((x) => ({ name: x.method === "register" ? "sign-up" : x.method, value: x.n }))),
        pie("Sign-ins", [
          { name: "Signed in", value: rows.reduce((t, x) => t + n(x.sign_ins), 0) },
          { name: "Failed", value: rows.reduce((t, x) => t + n(x.failed_sign_ins), 0) },
        ]),
      ],
    };
  }
  if (r.name === "traffic") {
    return {
      ...r,
      breakdowns: keepBreakdowns(["Top pages"]),
      pies: [
        pie("Visits by source", rows.map((x) => ({ name: x.source, value: x.visits }))),
        pie("Devices", bd("Devices").map((x) => ({ name: x.device, value: x.visits }))),
        pie("Countries", bd("Countries").map((x) => ({ name: x.country, value: x.visits }))),
      ],
    };
  }
  if (r.name === "sessions") {
    return {
      ...r,
      breakdowns: [],
      pies: [
        pie("How long visits last", bd("How long visits last").map((x) => ({ name: x.bucket, value: x.visits })), "number", 8),
        pie("Visits by device", bd("By device").map((x) => ({ name: x.device, value: x.visits }))),
        pie("Signed in?", [
          { name: "Signed in", value: rows.reduce((t, x) => t + n(x.signed_in), 0) },
          { name: "Visitors", value: rows.reduce((t, x) => t + n(x.visits) - n(x.signed_in), 0) },
        ]),
      ],
    };
  }
  if (r.name === "instructors") {
    const earned = rows.reduce((t, x) => t + n(x.earned), 0);
    const commission = rows.reduce((t, x) => t + n(x.commission), 0);
    return {
      ...r,
      pies: [
        pie("Sales by instructor", rows.map((x) => ({ name: x.name, value: x.sales })), "money", 5),
        pie("Where the money goes", [
          { name: "Instructors", value: earned },
          { name: "Laambad", value: commission },
        ], "money"),
        pie("Enrollments by instructor", rows.map((x) => ({ name: x.name, value: x.learners })), "number", 5),
      ],
    };
  }
  return r;
}

/** GET admin/reports/:name?format=csv — the main table (UTF-8 with BOM so Excel shows Somali names right) */
export function toCsv(r: Report) {
  const esc = (v: unknown) => {
    const s = v == null ? "" : String(v);
    // a cell starting with = + - @ would run as a formula in Excel
    const safe = /^[=+\-@\t\r]/.test(s) && !/^-?\d+(\.\d+)?$/.test(s) ? `'${s}` : s;
    return /[",\n\r]/.test(safe) ? `"${safe.replace(/"/g, '""')}"` : safe;
  };
  const head = r.table.columns.map((c) => esc(c.label)).join(",");
  const lines = r.table.rows.map((row) => r.table.columns.map((c) => esc(row[c.key])).join(","));
  return `﻿${head}\r\n${lines.join("\r\n")}\r\n`;
}

/** GET admin/reports-options — the lists for the filters */
export async function options(user: AuthUser) {
  if (user.role !== "admin" && user.role !== "instructor") throw Err.forbidden();
  const own = user.role === "admin" ? {} : { instructorId: user.user_id };
  const [courses, instructors, categories] = await Promise.all([
    prisma.course.findMany({ where: { deletedAt: null, ...own }, select: { id: true, title: true }, orderBy: { title: "asc" } }),
    user.role === "admin"
      ? prisma.user.findMany({ where: { deletedAt: null, role: { slug: "instructor" } }, select: { id: true, name: true }, orderBy: { name: "asc" } })
      : Promise.resolve([] as { id: string; name: string }[]),
    prisma.courseCategory.findMany({ where: { deletedAt: null }, select: { id: true, name: true }, orderBy: { name: "asc" } }),
  ]);
  return {
    courses: courses.map((c) => ({ id: c.id, name: decodeHtmlEntities(c.title) })),
    instructors: instructors.map((i) => ({ id: i.id, name: i.name })),
    categories: categories.map((c) => ({ id: c.id, name: decodeHtmlEntities(c.name) })),
  };
}
