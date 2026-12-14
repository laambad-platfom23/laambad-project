/**
 * F5a — WaafiPay payments with no clear answer.
 *
 * A WaafiPay checkout that got no clear answer (time-out, unreadable reply, or an approval whose settle rolled
 * back) leaves its rows `pending`. Ten minutes after the checkout, such rows are "unconfirmed": the admin page
 * lists them with the reference sent to WaafiPay (F2) to search for in the WaafiPay merchant portal, and
 * approves them (F3 `settlePaid`) or marks them failed. A cart is one charge, so its rows are listed, approved
 * and failed together. The student's order page says the payment is being checked.
 *
 * The job (`runUnconfirmedPaymentsJob`, GitHub Actions every 10 minutes, Decision 6) releases payment locks
 * whose time is up and counts the unconfirmed payments. Until WaafiPay offers a status call (Decision 7) it
 * settles nothing by itself.
 *
 * The router's audit log records who approved or failed what (every staff POST).
 *
 * Only rows with a stored reference are listed (every WaafiPay checkout since F2): older pending rows have
 * no reference to search for and stay on the Orders page.
 */
import { Prisma } from "@prisma/client";
import { prisma } from "@/lib/db";
import { Err } from "@/lib/api/errors";
import { assertUuid } from "@/lib/uuid";
import { decodeHtmlEntities } from "@/lib/html-entities";
import { toMinor } from "@/server/money";
import { failWaafi, inLockOrder, settlePaid, type OrderRef, type ProductKind } from "./settle";
import { releaseExpiredLocks, releasePaymentLock } from "./payment-lock";

/** A WaafiPay row still pending this long after the checkout is unconfirmed. */
export const UNCONFIRMED_AFTER_MINUTES = 10;

const KINDS: readonly ProductKind[] = ["course", "book", "bundle", "exam_prep"];
function parseProductKind(v: string): ProductKind | null {
  return (KINDS as readonly string[]).includes(v) ? (v as ProductKind) : null;
}

/**
 * The one test for "unconfirmed", on the database's clock, for a row `w` of WAAFI_ROWS or `o` of the orders
 * list (both carry status, provider_reference and created_at).
 */
export function unconfirmedSql(alias: "w" | "o") {
  const a = Prisma.raw(alias);
  return Prisma.sql`(${a}.status = 'pending' AND ${a}.provider_reference IS NOT NULL
    AND ${a}.created_at < now() - make_interval(mins => ${UNCONFIRMED_AFTER_MINUTES}::int))`;
}

/** Every WaafiPay row with a stored reference, from the four order tables. */
const WAAFI_ROWS = Prisma.sql`
  SELECT 'course'::text AS kind, p.id, p.user_id, p.amount, p.currency, p.status, p.provider_reference, p.provider_ref_id AS payer,
         p.transaction_id, p.created_at, c.title AS item_title
    FROM payments p LEFT JOIN courses c ON c.id = p.course_id
   WHERE p.deleted_at IS NULL AND p.provider_reference IS NOT NULL
  UNION ALL
  SELECT 'book', b.id, b.user_id, b.amount, b.currency, b.status, b.provider_reference, b.provider_ref_id,
         b.transaction_id, b.created_at, bk.title
    FROM book_orders b LEFT JOIN books bk ON bk.id = b.book_id
   WHERE b.provider_reference IS NOT NULL
  UNION ALL
  SELECT 'bundle', o.id, o.user_id, o.amount, o.currency, o.status, o.provider_reference, o.provider_ref_id,
         o.transaction_id, o.created_at, bu.title
    FROM bundle_orders o LEFT JOIN bundles bu ON bu.id = o.bundle_id
   WHERE o.provider_reference IS NOT NULL
  UNION ALL
  SELECT 'exam_prep', e.id, e.user_id, e.amount, e.currency, e.status, e.provider_reference, e.provider_ref,
         NULL, e.created_at, ex.title
    FROM exam_prep_purchases e LEFT JOIN exam_preps ex ON ex.id = e.exam_id
   WHERE e.provider_reference IS NOT NULL`;

type Row = {
  kind: ProductKind;
  id: string;
  user_id: string | null;
  amount: Prisma.Decimal;
  currency: string;
  status: string;
  provider_reference: string;
  payer: string | null;
  transaction_id: string | null;
  created_at: Date;
  item_title: string | null;
  /** chargeOf only: the row is unconfirmed now */
  unconfirmed?: boolean;
  student_name: string | null;
  student_email: string | null;
  student_phone: string | null;
};

/** At most this many payments (WaafiPay references) on the page; a cart is never cut. */
const LIST_LIMIT = 200;

/** Admin: the unconfirmed payments, oldest first, one entry per WaafiPay reference (a cart: several rows). */
export async function listUnconfirmed() {
  const rows = await prisma.$queryRaw<Row[]>`
    WITH u_rows AS (SELECT w.* FROM (${WAAFI_ROWS}) w WHERE ${unconfirmedSql("w")}),
         refs AS (SELECT provider_reference, min(created_at) AS first_at FROM u_rows GROUP BY provider_reference
                   ORDER BY first_at, provider_reference LIMIT ${LIST_LIMIT})
    SELECT w.*, u.name AS student_name, u.email AS student_email, u.phone AS student_phone
      FROM u_rows w JOIN refs r ON r.provider_reference = w.provider_reference LEFT JOIN users u ON u.id = w.user_id
     ORDER BY r.first_at, w.provider_reference, w.kind, w.id`;
  const byRef = new Map<string, Row[]>();
  for (const r of rows) byRef.set(r.provider_reference, [...(byRef.get(r.provider_reference) ?? []), r]);
  return {
    unconfirmed_after_minutes: UNCONFIRMED_AFTER_MINUTES,
    data: [...byRef.entries()].map(([reference, list]) => {
      const first = list[0];
      const phone = first.payer && /^252\d{9}$/.test(first.payer) ? `+${first.payer}` : first.payer;
      return {
        reference,
        created_at: first.created_at.toISOString(),
        user_id: first.user_id,
        student_name: first.student_name,
        student_email: first.student_email,
        student_phone: first.student_phone,
        payer_phone: phone,
        currency: first.currency || "USD",
        /** cents, all rows together: what WaafiPay was asked to charge */
        amount: list.reduce((s, r) => s + toMinor(r.amount), 0),
        /** WaafiPay's transaction id, when it approved but the settle rolled back */
        transaction_id: list.find((r) => r.transaction_id)?.transaction_id ?? null,
        rows: list.map((r) => ({
          kind: r.kind,
          id: r.id,
          item_title: r.item_title ? decodeHtmlEntities(r.item_title) : r.kind,
          amount: toMinor(r.amount),
        })),
      };
    }),
  };
}

/** The row asked for and every row of the same WaafiPay charge, as they are now. */
async function chargeOf(kind: string, id: string) {
  const k = parseProductKind(kind);
  if (!k) throw Err.notFound("payment not found");
  assertUuid(id, "payment not found");
  const [row] = await prisma.$queryRaw<Row[]>`
    SELECT w.*, ${unconfirmedSql("w")} AS unconfirmed FROM (${WAAFI_ROWS}) w WHERE w.kind = ${k} AND w.id = ${id}::uuid`;
  if (!row) throw Err.notFound("payment not found");
  const rows = await prisma.$queryRaw<Row[]>`
    SELECT w.* FROM (${WAAFI_ROWS}) w WHERE w.provider_reference = ${row.provider_reference} ORDER BY w.kind, w.id`;
  return { row, rows };
}

const orderRefs = (rows: Row[]): OrderRef[] => rows.filter((r) => r.status === "pending").map((r) => ({ kind: r.kind, id: r.id }));

/** A pending row younger than 10 minutes: its checkout may still be waiting for the PIN. */
function assertNotTooEarly(row: Row) {
  if (row.status === "pending" && !row.unconfirmed) {
    throw Err.conflict("not_unconfirmed_yet", `wait until the payment is ${UNCONFIRMED_AFTER_MINUTES} minutes old: the payer may still be entering the PIN`);
  }
}

/**
 * Admin: the money is in the WaafiPay portal → settle every pending row of the charge in one transaction (F3).
 * A second click, or WaafiPay's own approval getting there first, changes nothing and answers `already`.
 */
export async function approveUnconfirmed(kind: string, id: string, input: { reference?: string } = {}) {
  const { row, rows } = await chargeOf(kind, id);
  assertNotTooEarly(row);
  const pending = orderRefs(rows);
  if (!pending.length) {
    if (row.status === "paid") return { ok: true, already: true };
    throw Err.conflict("not_pending", "this payment is no longer pending: open it on the Orders page");
  }
  const reference = (input.reference ?? "").replace(/[^\w\-./ #]/g, "").trim().slice(0, 64);
  const settled = await settlePaid(pending, { by: "admin", reference });
  if (row.user_id) await releasePaymentLock(row.user_id, row.provider_reference);
  if (!settled) return { ok: true, already: true };
  return { ok: true, settled };
}

/**
 * Admin: the payment is not in the WaafiPay portal → every pending row of the charge fails, in one transaction
 * (so a settle racing it either finds them all failed or settles them all first). No access is given.
 */
export async function failUnconfirmed(kind: string, id: string, input: { note?: string } = {}) {
  const { row, rows } = await chargeOf(kind, id);
  assertNotTooEarly(row);
  const pending = orderRefs(rows);
  if (!pending.length) {
    if (row.status === "failed") return { ok: true, already: true };
    throw Err.conflict("not_pending", "this payment is no longer pending: open it on the Orders page");
  }
  const extra = (input.note ?? "").trim().slice(0, 300);
  const note = `not found in the WaafiPay portal (marked failed by an admin)${extra ? `: ${extra}` : ""}`;
  const failed = await prisma.$transaction(async (tx) => {
    let n = 0;
    // the same lock order as settlePaid, so a settle racing this waits instead of deadlocking
    for (const order of inLockOrder(pending)) n += await failWaafi(order, note, tx);
    return n;
  });
  if (row.user_id) await releasePaymentLock(row.user_id, row.provider_reference);
  if (!failed) {
    // another click failed it first, or WaafiPay's approval got there first
    const [now] = await prisma.$queryRaw<{ status: string }[]>`SELECT w.status FROM (${WAAFI_ROWS}) w WHERE w.kind = ${row.kind} AND w.id = ${row.id}::uuid`;
    if (now?.status === "failed") return { ok: true, already: true };
    throw Err.conflict("not_pending", "this payment was confirmed meanwhile: reload the list");
  }
  return { ok: true, failed };
}

/** The job: release payment locks whose time is up, and count the unconfirmed payments (for the run's log). */
export async function runUnconfirmedPaymentsJob() {
  const locksReleased = await releaseExpiredLocks();
  const [{ n }] = await prisma.$queryRaw<{ n: number }[]>`
    SELECT count(DISTINCT w.provider_reference)::int AS n FROM (${WAAFI_ROWS}) w WHERE ${unconfirmedSql("w")}`;
  return { locks_released: locksReleased, unconfirmed: n };
}
