/**
 * A20 — Exam Prep: a practice exam sold like a course or a book.
 *
 * Staff (an instructor for their own, an admin for all) build it: title, price, time limit, pass mark and
 * questions of four kinds — multiple choice (one or more right options), true / false, fill in the blank(s)
 * ("___" in the question) and matching (pairs). An instructor sends it for review; an admin publishes it
 * (the team reviews before it is sold). Students buy it (free, WaafiPay or account balance; the students of
 * a linked course get it free), take it as many times as they like and see the right answers + explanations.
 *
 * The answer key never leaves the server before an attempt is submitted.
 */
import { examAiProvider } from "@/server/ai/provider";
import { recordLearningActivity } from "./learning";
import { isPastTimeLimit } from "./time-limits";
import { Prisma } from "@prisma/client";
import { prisma, newId, now } from "@/lib/db";
import { ApiError, Err } from "@/lib/api/errors";
import { can, type AuthUser } from "@/lib/auth/request";
import { assertUuid } from "@/lib/uuid";
import { fromMinor, toMinor } from "@/server/money";
import { toSlug } from "@/server/serialize";
import { findBestEnrollment, hasCourseAccess } from "@/server/enrollment-status";
import { isWaafiPayConfigured, normalizeSomaliMobile } from "@/server/waafipay";
import { settlePaid } from "./settle";
import { UNCONFIRMED_AFTER_MINUTES } from "./unconfirmed-payments";
import { waafiCheckout } from "./waafi-checkout";
import { spend } from "@/server/services/wallet";

export const QUESTION_TYPES = ["mcq", "true_false", "fill_blank", "matching"] as const;
type QType = (typeof QUESTION_TYPES)[number];
const PAID = "paid";
const BLANK = /_{3,}/g;

type ExamRow = Awaited<ReturnType<typeof prisma.examPrep.findFirst>> & {};
type QuestionRow = Awaited<ReturnType<typeof prisma.examPrepQuestion.findFirst>> & {};

const isStaffOf = (user: AuthUser | null, e: { instructorId: string }) =>
  !!user && (can(user, "catalog") || (user.role === "instructor" && e.instructorId === user.user_id));
const requireStaff = (user: AuthUser) => {
  if (!can(user, "catalog") && user.role !== "instructor") throw Err.forbidden();
};
const text = (v: unknown, max: number) => String(v ?? "").trim().slice(0, max);
const norm = (v: unknown) => String(v ?? "").trim().toLowerCase().replace(/\s+/g, " ");

/** the price a student pays now (cents) */
function priceMinor(e: Pick<NonNullable<ExamRow>, "isFree" | "price" | "salePrice">) {
  if (e.isFree) return 0;
  const list = toMinor(e.price);
  const sale = e.salePrice != null ? toMinor(e.salePrice) : null;
  return sale != null && sale > 0 && sale < list ? sale : list;
}

async function hasAccess(user: AuthUser | null, e: NonNullable<ExamRow>) {
  if (!user) return false;
  if (isStaffOf(user, e)) return true;
  if (priceMinor(e) === 0) return true;
  const bought = await prisma.examPrepPurchase.count({ where: { examId: e.id, userId: user.user_id, status: PAID } });
  if (bought) return true;
  if (e.courseId) {
    const en = await findBestEnrollment(user.user_id, e.courseId);
    if (en && hasCourseAccess(en)) return true;
  }
  return false;
}

/** A46: "one point per line" text → the points */
function lines(v: string | null | undefined) {
  return String(v ?? "")
    .split(/\r?\n/)
    .map((x) => x.replace(/^[\s•*–-]+/, "").trim())
    .filter(Boolean)
    .slice(0, 30);
}

function cardView(e: NonNullable<ExamRow>, extra: { questions: number; owned?: boolean; instructor?: string | null; types?: Record<string, number> }) {
  return {
    id: e.id,
    title: e.title,
    slug: e.slug,
    description: e.description,
    cover_url: e.coverUrl,
    is_free: priceMinor(e) === 0,
    price: toMinor(e.price),
    sale_price: e.salePrice != null ? toMinor(e.salePrice) : null,
    effective_price: priceMinor(e),
    currency: e.currency,
    time_limit_minutes: e.timeLimitMinutes,
    pass_percent: e.passPercent,
    // A46: questions in one practice (null = all), and "What you'll practise"
    questions_per_attempt: e.questionsPerAttempt,
    highlights: lines(e.highlights),
    course_id: e.courseId,
    status: e.status,
    question_count: extra.questions,
    question_types: extra.types ?? {},
    owned: extra.owned ?? false,
    instructor_name: extra.instructor ?? null,
    // A68: the name links to the instructor's profile
    instructor_id: e.instructorId,
    updated_at: e.updatedAt.toISOString(),
  };
}

async function questionCounts(ids: string[]) {
  if (!ids.length) return new Map<string, { total: number; types: Record<string, number> }>();
  const rows = await prisma.examPrepQuestion.groupBy({ by: ["examId", "type"], where: { examId: { in: ids }, deletedAt: null }, _count: { _all: true } });
  const out = new Map<string, { total: number; types: Record<string, number> }>();
  for (const r of rows) {
    const cur = out.get(r.examId) ?? { total: 0, types: {} };
    cur.total += r._count._all;
    cur.types[r.type] = r._count._all;
    out.set(r.examId, cur);
  }
  return out;
}

// ───────────────────────── public / students ─────────────────────────

/** GET exam-preps (public) — the published catalogue */
export async function listPublic(user: AuthUser | null) {
  const rows = await prisma.examPrep.findMany({
    where: { status: "published", deletedAt: null },
    orderBy: { updatedAt: "desc" },
    include: { instructor: { select: { name: true } } },
    take: 200,
  });
  const counts = await questionCounts(rows.map((r) => r.id));
  const owned = user
    ? new Set(
        (
          await prisma.examPrepPurchase.findMany({
            where: { userId: user.user_id, status: PAID, examId: { in: rows.map((r) => r.id) } },
            select: { examId: true },
          })
        ).map((p) => p.examId)
      )
    : new Set<string>();
  return {
    data: rows
      .filter((r) => (counts.get(r.id)?.total ?? 0) > 0)
      .map((r) => cardView(r, { questions: counts.get(r.id)?.total ?? 0, types: counts.get(r.id)?.types, owned: owned.has(r.id), instructor: r.instructor?.name })),
  };
}

async function findBySlugOrId(slugOrId: string) {
  const isId = /^[0-9a-f-]{36}$/i.test(slugOrId);
  return prisma.examPrep.findFirst({
    where: { deletedAt: null, ...(isId ? { id: slugOrId } : { slug: slugOrId }) },
    include: { instructor: { select: { name: true } } },
  });
}

/** GET exam-preps/:slug — detail (+ access and my last attempts when signed in) */
export async function getPublic(user: AuthUser | null, slugOrId: string) {
  const e = await findBySlugOrId(slugOrId);
  if (!e || (e.status !== "published" && !isStaffOf(user, e))) throw Err.notFound("exam prep not found");
  const counts = await questionCounts([e.id]);
  const access = await hasAccess(user, e);
  const attempts = user
    ? await prisma.examPrepAttempt.findMany({
        where: { examId: e.id, userId: user.user_id, submittedAt: { not: null } },
        orderBy: { startedAt: "desc" },
        take: 10,
        select: { id: true, percent: true, passed: true, score: true, maxScore: true, submittedAt: true, sectionId: true },
      })
    : [];
  // A46: the units (sections) with their number of questions — a student can practise one unit
  const units = await prisma.examPrepSection.findMany({ where: { examId: e.id, deletedAt: null }, orderBy: [{ sortOrder: "asc" }, { createdAt: "asc" }] });
  const perUnit = new Map(
    (await prisma.examPrepQuestion.groupBy({ by: ["sectionId"], where: { examId: e.id, deletedAt: null, sectionId: { not: null } }, _count: { _all: true } })).map((r) => [
      r.sectionId as string,
      r._count._all,
    ])
  );
  const unitTitle = new Map(units.map((u) => [u.id, u.title]));
  const pendingRows = user
    ? await prisma.examPrepPurchase.findMany({ where: { examId: e.id, userId: user.user_id, status: "pending" }, select: { createdAt: true, providerReference: true } })
    : [];
  const pending = pendingRows.length;
  // F5: a WaafiPay payment with no clear answer after 10 minutes is being checked by an admin
  const checkingSince = new Date(Date.now() - UNCONFIRMED_AFTER_MINUTES * 60_000);
  const beingChecked = pendingRows.some((r) => r.providerReference && r.createdAt < checkingSince);
  return {
    ...cardView(e, { questions: counts.get(e.id)?.total ?? 0, types: counts.get(e.id)?.types, owned: access, instructor: e.instructor?.name }),
    has_access: access,
    enrolled: user ? (await prisma.examPrepPurchase.count({ where: { examId: e.id, userId: user.user_id, status: PAID } })) > 0 : false,
    book: e.bookId ? await bookRef(e.bookId) : null,
    sections: units.map((x) => ({
      id: x.id,
      title: x.title,
      page_from: x.pageFrom,
      page_to: x.pageTo,
      questions: perUnit.get(x.id) ?? 0,
    })),
    payment_pending: pending > 0,
    payment_being_checked: beingChecked,
    attempts: attempts.map((a) => ({
      id: a.id,
      percent: a.percent,
      passed: a.passed,
      score: a.score,
      max_score: a.maxScore,
      submitted_at: a.submittedAt?.toISOString() ?? null,
      unit: a.sectionId ? unitTitle.get(a.sectionId) ?? "Unit" : null,
    })),
  };
}

/** A22: a free exam prep is "enrolled" like a free course (a paid-at-0 row), so it shows in My exam prep */
async function enrollFree(userId: string, e: NonNullable<ExamRow>) {
  if (priceMinor(e) !== 0) return;
  const has = await prisma.examPrepPurchase.count({ where: { examId: e.id, userId, status: PAID } });
  if (has) return;
  const t = now();
  await prisma.examPrepPurchase.create({
    data: { id: newId(), examId: e.id, userId, amount: fromMinor(0), currency: e.currency, status: PAID, provider: "free", paidAt: t, createdAt: t, updatedAt: t },
  });
}

/** POST exam-preps/:id/enroll — enroll in a free exam prep */
export async function enroll(user: AuthUser, id: string) {
  assertUuid(id, "exam prep not found");
  const e = await prisma.examPrep.findFirst({ where: { id, deletedAt: null, status: "published" } });
  if (!e) throw Err.notFound("exam prep not found");
  if (priceMinor(e) !== 0 && !(await hasAccess(user, e))) throw new ApiError(402, "payment_required", "Buy this exam prep to take it.");
  await enrollFree(user.user_id, e);
  return { ok: true, enrolled: true };
}

/** GET me/exam-preps — what I can take */
export async function mine(user: AuthUser) {
  const bought = await prisma.examPrepPurchase.findMany({ where: { userId: user.user_id, status: PAID }, select: { examId: true } });
  const attempted = await prisma.examPrepAttempt.findMany({ where: { userId: user.user_id }, select: { examId: true }, distinct: ["examId"] });
  const ids = [...new Set([...bought.map((b) => b.examId), ...attempted.map((a) => a.examId)])];
  if (!ids.length) return { data: [] };
  const rows = await prisma.examPrep.findMany({ where: { id: { in: ids }, deletedAt: null }, include: { instructor: { select: { name: true } } } });
  const counts = await questionCounts(ids);
  return { data: rows.map((r) => cardView(r, { questions: counts.get(r.id)?.total ?? 0, owned: true, instructor: r.instructor?.name })) };
}

async function buyable(user: AuthUser, id: string) {
  assertUuid(id, "exam prep not found");
  const e = await prisma.examPrep.findFirst({ where: { id, deletedAt: null, status: "published" } });
  if (!e) throw Err.notFound("exam prep not found");
  if (await hasAccess(user, e)) throw Err.conflict("already_owned", "you already have this exam prep");
  return e;
}

/** POST exam-preps/:id/buy {method: wallet | waafi, phone} (a free one needs no purchase) */
export async function buy(user: AuthUser, id: string, input: { method?: unknown; phone?: unknown }) {
  const e = await buyable(user, id);
  const amount = priceMinor(e);
  const method = String(input.method ?? "");
  const t = now();
  if (amount === 0) return { outcome: "approved" as const, message: "This exam prep is free." };
  if (method === "wallet") {
    const pid = newId();
    const balance = await prisma.$transaction(async (tx) => {
      await tx.examPrepPurchase.create({
        data: { id: pid, examId: e.id, userId: user.user_id, amount: fromMinor(amount), currency: e.currency, status: PAID, provider: "wallet", paidAt: t, createdAt: t, updatedAt: t },
      });
      return spend(tx, user.user_id, amount, { examPrepPurchaseId: pid, reason: `Exam prep: ${e.title}` });
    });
    return { outcome: "approved" as const, message: "Paid with your Laambad balance.", balance };
  }
  if (method !== "waafi") throw Err.invalidInput("choose how to pay");
  if (!isWaafiPayConfigured()) throw new ApiError(503, "waafipay_not_configured", "WaafiPay is not available right now.");
  if (e.currency.toUpperCase() !== "USD") throw Err.invalidInput("WaafiPay accepts USD only");
  const msisdn = normalizeSomaliMobile(String(input.phone ?? ""));
  if (!msisdn) throw Err.invalidInput("enter a valid Somali mobile number (e.g. 61 234 5678)");
  const recent = await prisma.examPrepPurchase.findMany({
    where: { userId: user.user_id, provider: "waafi", createdAt: { gte: new Date(t.getTime() - 10 * 60_000) } },
    select: { examId: true, status: true, createdAt: true },
  });
  if (recent.length >= 5) throw new ApiError(429, "too_many_attempts", "Too many payment attempts. Please wait a few minutes.");
  if (recent.some((r) => r.examId === e.id && r.status === "pending" && r.createdAt >= new Date(t.getTime() - 3 * 60_000))) {
    throw Err.conflict("payment_in_progress", "A payment for this exam prep is already waiting for your PIN.");
  }
  const { outcome } = await waafiCheckout({
    userId: user.user_id,
    msisdn,
    currency: e.currency,
    description: `Laambad exam prep: ${e.title}`.slice(0, 100),
    lines: [{ kind: "exam_prep", productId: e.id, amountMinor: amount, currency: e.currency }],
  });
  if (outcome.kind === "approved") return { outcome: "approved" as const, message: "Payment received. You can start the exam." };
  if (outcome.kind === "declined") return { outcome: "declined" as const, message: outcome.message };
  return { outcome: "unknown" as const, message: "We could not confirm the payment yet. If money was taken, the exam opens after we verify it." };
}

function shuffle<T>(arr: T[]): T[] {
  const a = [...arr];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

type QData = {
  options?: string[];
  correct?: number[];
  answer?: boolean;
  answers?: string[][];
  pairs?: { left: string; right: string }[];
};

/** a question as the student sees it (no answer key) */
function studentQuestion(q: NonNullable<QuestionRow>) {
  const d = (q.data ?? {}) as QData;
  const base = { id: q.id, type: q.type as QType, prompt: q.prompt, points: q.points };
  if (q.type === "mcq") return { ...base, options: d.options ?? [], multiple: (d.correct?.length ?? 0) > 1 };
  if (q.type === "fill_blank") return { ...base, blanks: (q.prompt.match(BLANK) ?? []).length };
  if (q.type === "matching") {
    const pairs = d.pairs ?? [];
    return { ...base, lefts: pairs.map((p) => p.left), rights: shuffle(pairs.map((p) => p.right)) };
  }
  return base;
}

/**
 * POST exam-preps/:id/attempts {section_id?} — start (questions without the answers).
 * A46: whole exam = all questions, or the "questions per attempt" number drawn at random each time;
 * one unit (section_id) = that unit's questions only.
 */
export async function start(user: AuthUser, id: string, opts: { section_id?: unknown } = {}) {
  assertUuid(id, "exam prep not found");
  const e = await prisma.examPrep.findFirst({ where: { id, deletedAt: null } });
  if (!e || (e.status !== "published" && !isStaffOf(user, e))) throw Err.notFound("exam prep not found");
  if (!(await hasAccess(user, e))) throw new ApiError(402, "payment_required", "Buy this exam prep to take it.");
  if (!isStaffOf(user, e)) await enrollFree(user.user_id, e);
  const sectionId = opts.section_id ? String(opts.section_id) : null;
  let unit: { id: string; title: string } | null = null;
  if (sectionId) {
    assertUuid(sectionId, "unit not found");
    unit = await prisma.examPrepSection.findFirst({ where: { id: sectionId, examId: id, deletedAt: null }, select: { id: true, title: true } });
    if (!unit) throw Err.notFound("unit not found");
  }
  const qs = await prisma.examPrepQuestion.findMany({
    where: { examId: id, deletedAt: null, ...(unit ? { sectionId: unit.id } : {}) },
    orderBy: [{ sortOrder: "asc" }, { createdAt: "asc" }],
  });
  if (!qs.length) throw Err.invalidInput(unit ? "this unit has no questions yet" : "this exam prep has no questions yet");
  let ordered = e.shuffleQuestions ? shuffle(qs) : qs;
  // the whole exam can draw a set number of questions (a different mix each practice)
  if (!unit && e.questionsPerAttempt && e.questionsPerAttempt < ordered.length) {
    const picked = new Set(shuffle(qs).slice(0, e.questionsPerAttempt).map((q) => q.id));
    ordered = ordered.filter((q) => picked.has(q.id));
  }
  const t = now();
  const attempt = await prisma.examPrepAttempt.create({
    data: {
      id: newId(),
      examId: id,
      userId: user.user_id,
      sectionId: unit?.id ?? null,
      questionIds: ordered.map((q) => q.id),
      maxScore: ordered.reduce((s, q) => s + q.points, 0),
      startedAt: t,
    },
  });
  return {
    attempt_id: attempt.id,
    title: unit ? `${e.title} · ${unit.title}` : e.title,
    unit: unit?.title ?? null,
    started_at: t.toISOString(),
    ends_at: e.timeLimitMinutes ? new Date(t.getTime() + e.timeLimitMinutes * 60_000).toISOString() : null,
    pass_percent: e.passPercent,
    questions: ordered.map(studentQuestion),
  };
}

function grade(q: NonNullable<QuestionRow>, given: unknown) {
  const d = (q.data ?? {}) as QData;
  if (q.type === "mcq") {
    const want = [...new Set(d.correct ?? [])].sort();
    const got = Array.isArray(given) ? [...new Set(given.map(Number).filter(Number.isInteger))].sort() : [];
    return { correct: want.length > 0 && want.length === got.length && want.every((v, i) => v === got[i]), key: { correct: want, options: d.options ?? [] } };
  }
  if (q.type === "true_false") {
    return { correct: typeof given === "boolean" && given === d.answer, key: { answer: d.answer } };
  }
  if (q.type === "fill_blank") {
    const accepted = d.answers ?? [];
    const got = Array.isArray(given) ? given : [];
    const each = accepted.map((alts, i) => alts.map(norm).includes(norm(got[i])));
    return { correct: each.length > 0 && each.every(Boolean), key: { answers: accepted, each } };
  }
  if (q.type === "matching") {
    const pairs = d.pairs ?? [];
    const got = Array.isArray(given) ? given : [];
    const each = pairs.map((p, i) => norm(got[i]) === norm(p.right));
    return { correct: each.length > 0 && each.every(Boolean), key: { pairs, each } };
  }
  return { correct: false, key: {} };
}

/** POST exam-prep-attempts/:id/submit {answers: {questionId: value}} — grade and show the answers */
export async function submit(user: AuthUser, attemptId: string, input: { answers?: unknown }) {
  assertUuid(attemptId, "attempt not found");
  const a = await prisma.examPrepAttempt.findFirst({ where: { id: attemptId, userId: user.user_id } });
  if (!a) throw Err.notFound("attempt not found");
  if (a.submittedAt) return review(user, attemptId);
  const answers = input.answers && typeof input.answers === "object" ? (input.answers as Record<string, unknown>) : {};
  const e = await prisma.examPrep.findFirst({ where: { id: a.examId } });
  const qs = await prisma.examPrepQuestion.findMany({ where: { id: { in: a.questionIds } } });
  let score = 0;
  let max = 0;
  const kept: Record<string, unknown> = {};
  for (const q of qs) {
    max += q.points;
    const v = answers[q.id];
    if (v !== undefined) kept[q.id] = v;
    if (grade(q, v).correct) score += q.points;
  }
  const percent = max ? Math.round((score / max) * 100) : 0;
  const t = now();
  // G1: past the time limit + grace the score is kept, but the attempt never passes
  const late = timedOut(a.startedAt, e?.timeLimitMinutes, t);
  await prisma.examPrepAttempt.update({
    where: { id: a.id },
    data: { answers: kept as Prisma.InputJsonValue, score, maxScore: max, percent, passed: !late && percent >= (e?.passPercent ?? 50), submittedAt: t },
  });
  // A46: practising an exam counts as a learning day (streak, badges) and gives leaderboard points
  await recordLearningActivity(user.user_id);
  return review(user, attemptId);
}

/**
 * G1: an exam-prep attempt has no status column, so "timed out" is read from its times and the exam's
 * current limit. (If staff change the limit later, the flag follows it; `passed` stays as it was stored.)
 */
function timedOut(startedAt: Date, limitMinutes: number | null | undefined, submittedAt: Date) {
  return isPastTimeLimit(startedAt, limitMinutes ? limitMinutes * 60 : 0, submittedAt);
}

/** GET exam-prep-attempts/:id — a submitted attempt with the right answers and explanations */
export async function review(user: AuthUser, attemptId: string) {
  assertUuid(attemptId, "attempt not found");
  const a = await prisma.examPrepAttempt.findFirst({ where: { id: attemptId, userId: user.user_id } });
  if (!a) throw Err.notFound("attempt not found");
  if (!a.submittedAt) throw Err.conflict("not_submitted", "this attempt is not finished yet");
  const e = await prisma.examPrep.findFirst({ where: { id: a.examId }, select: { title: true, slug: true, passPercent: true, bookId: true, timeLimitMinutes: true } });
  const qs = await prisma.examPrepQuestion.findMany({ where: { id: { in: a.questionIds } } });
  const book = e?.bookId ? await bookRef(e.bookId) : null;
  const sectionTitles = new Map(
    (await prisma.examPrepSection.findMany({ where: { examId: a.examId }, select: { id: true, title: true } })).map((x) => [x.id, x.title])
  );
  const byId = new Map(qs.map((q) => [q.id, q]));
  const answers = (a.answers ?? {}) as Record<string, unknown>;
  return {
    attempt_id: a.id,
    title: e?.title ?? "",
    slug: e?.slug ?? "",
    score: a.score,
    max_score: a.maxScore,
    percent: a.percent,
    passed: a.passed,
    timed_out: timedOut(a.startedAt, e?.timeLimitMinutes, a.submittedAt),
    pass_percent: e?.passPercent ?? 50,
    submitted_at: a.submittedAt.toISOString(),
    book: book ? { title: book.title, slug: book.slug } : null,
    questions: a.questionIds
      .map((id) => byId.get(id))
      .filter((q): q is NonNullable<QuestionRow> => !!q)
      .map((q) => {
        const g = grade(q, answers[q.id]);
        return {
          id: q.id,
          type: q.type,
          prompt: q.prompt,
          points: q.points,
          explanation: q.explanation,
          given: answers[q.id] ?? null,
          correct: g.correct,
          key: g.key,
          section: q.sectionId ? sectionTitles.get(q.sectionId) ?? null : null,
          ref_page: q.refPage,
          // the page of the reference book this question comes from (opens the reader there)
          read_url: book && q.refPage ? `/books/${encodeURIComponent(book.slug)}/read?page=${q.refPage}` : null,
        };
      }),
  };
}

// ───────────────────────── staff ─────────────────────────

function cleanExam(input: Record<string, unknown>, isAdmin: boolean) {
  const title = text(input.title, 200);
  if (!title) throw Err.invalidInput("give the exam prep a title");
  const price = Math.max(0, Math.round(Number(input.price ?? 0)));
  const saleRaw = input.sale_price == null || input.sale_price === "" ? null : Math.round(Number(input.sale_price));
  const isFree = !!input.is_free || price === 0;
  if (!isFree && (!Number.isFinite(price) || price <= 0)) throw Err.invalidInput("enter a price or make it free");
  if (saleRaw != null && (!Number.isFinite(saleRaw) || saleRaw <= 0 || saleRaw >= price)) throw Err.invalidInput("the sale price must be lower than the price");
  const limit = input.time_limit_minutes == null || input.time_limit_minutes === "" ? null : Math.round(Number(input.time_limit_minutes));
  if (limit != null && (!Number.isFinite(limit) || limit < 1 || limit > 600)) throw Err.invalidInput("the time limit must be 1–600 minutes");
  const pass = Math.round(Number(input.pass_percent ?? 50));
  if (!Number.isFinite(pass) || pass < 1 || pass > 100) throw Err.invalidInput("the pass mark must be 1–100 %");
  const cover = text(input.cover_url, 1024);
  if (cover && !/^https:\/\//i.test(cover) && !cover.startsWith("/")) throw Err.invalidInput("the cover must be an uploaded image");
  const courseId = text(input.course_id, 40) || null;
  if (courseId) assertUuid(courseId, "course not found");
  // A46: questions in one practice of the whole exam (empty = all of them)
  const perRaw = input.questions_per_attempt == null || input.questions_per_attempt === "" ? null : Math.round(Number(input.questions_per_attempt));
  if (perRaw != null && (!Number.isFinite(perRaw) || perRaw < 1 || perRaw > 500)) throw Err.invalidInput("questions per practice must be 1–500 (or empty for all)");
  const highlights = (Array.isArray(input.highlights) ? input.highlights.map(String) : String(input.highlights ?? "").split(/\r?\n/))
    .map((x) => x.trim())
    .filter(Boolean)
    .slice(0, 30)
    .join("\n")
    .slice(0, 6000);
  void isAdmin;
  return {
    title,
    description: text(input.description, 8000) || null,
    coverUrl: cover || null,
    courseId,
    isFree,
    price: fromMinor(isFree ? 0 : price),
    salePrice: isFree || saleRaw == null ? null : fromMinor(saleRaw),
    currency: "USD",
    timeLimitMinutes: limit,
    passPercent: pass,
    shuffleQuestions: input.shuffle_questions === undefined ? true : !!input.shuffle_questions,
    questionsPerAttempt: perRaw,
    highlights: highlights || null,
  };
}

async function uniqueSlug(title: string, exceptId?: string) {
  const base = toSlug(title).slice(0, 200) || "exam-prep";
  let slug = base;
  for (let i = 2; i < 200; i++) {
    const hit = await prisma.examPrep.findFirst({ where: { slug, ...(exceptId ? { id: { not: exceptId } } : {}) }, select: { id: true } });
    if (!hit) return slug;
    slug = `${base}-${i}`;
  }
  return `${base}-${newId().slice(0, 8)}`;
}

async function examForStaff(user: AuthUser, id: string) {
  requireStaff(user);
  assertUuid(id, "exam prep not found");
  const e = await prisma.examPrep.findFirst({ where: { id, deletedAt: null } });
  if (!e || !isStaffOf(user, e)) throw Err.notFound("exam prep not found");
  return e;
}

/** GET staff/exam-preps */
export async function staffList(user: AuthUser) {
  requireStaff(user);
  const rows = await prisma.examPrep.findMany({
    where: { deletedAt: null, ...(can(user, "catalog") ? {} : { instructorId: user.user_id }) },
    orderBy: { updatedAt: "desc" },
    include: { instructor: { select: { name: true } } },
  });
  const ids = rows.map((r) => r.id);
  const [counts, sales, pendingPay] = await Promise.all([
    questionCounts(ids),
    ids.length ? prisma.examPrepPurchase.groupBy({ by: ["examId"], where: { examId: { in: ids }, status: PAID }, _count: { _all: true } }) : [],
    ids.length ? prisma.examPrepPurchase.count({ where: { examId: { in: ids }, status: "pending" } }) : 0,
  ]);
  const sold = new Map(sales.map((s) => [s.examId, s._count._all]));
  return {
    pending_payments: pendingPay,
    data: rows.map((r) => ({
      ...cardView(r, { questions: counts.get(r.id)?.total ?? 0, types: counts.get(r.id)?.types, instructor: r.instructor?.name }),
      sales: sold.get(r.id) ?? 0,
      review_note: r.reviewNote,
    })),
  };
}

/** pending review count (admin sidebar badge) */
export async function pendingCount(user: AuthUser) {
  if (!can(user, "catalog")) return { total: 0 };
  return { total: await prisma.examPrep.count({ where: { deletedAt: null, status: "pending" } }) };
}

function staffQuestion(q: NonNullable<QuestionRow>) {
  return {
    id: q.id,
    type: q.type,
    prompt: q.prompt,
    data: q.data,
    explanation: q.explanation,
    points: q.points,
    sort_order: q.sortOrder,
    section_id: q.sectionId,
    ref_page: q.refPage,
  };
}

/** the reference book in a few words (title, slug, pages, has a PDF) */
async function bookRef(bookId: string) {
  const b = await prisma.book.findFirst({ where: { id: bookId, deletedAt: null }, select: { id: true, title: true, slug: true, pageCount: true, fileUrl: true, status: true } });
  return b ? { id: b.id, title: b.title, slug: b.slug, page_count: b.pageCount, has_file: !!b.fileUrl, status: b.status } : null;
}

type SectionRow = Awaited<ReturnType<typeof prisma.examPrepSection.findMany>>[number];
function sectionView(x: SectionRow, questions: number) {
  return {
    id: x.id,
    title: x.title,
    page_from: x.pageFrom,
    page_to: x.pageTo,
    question_count: x.questionCount,
    question_types: x.questionTypes,
    sort_order: x.sortOrder,
    generated_at: x.generatedAt?.toISOString() ?? null,
    questions,
  };
}

/** GET staff/exam-preps/:id — with the questions and their answer keys */
export async function staffGet(user: AuthUser, id: string) {
  const e = await examForStaff(user, id);
  const [qs, sections] = await Promise.all([
    prisma.examPrepQuestion.findMany({ where: { examId: id, deletedAt: null }, orderBy: [{ sortOrder: "asc" }, { createdAt: "asc" }] }),
    prisma.examPrepSection.findMany({ where: { examId: id, deletedAt: null }, orderBy: [{ sortOrder: "asc" }, { createdAt: "asc" }] }),
  ]);
  const perSection = new Map<string, number>();
  for (const q of qs) if (q.sectionId) perSection.set(q.sectionId, (perSection.get(q.sectionId) ?? 0) + 1);
  return {
    ...cardView(e, { questions: qs.length }),
    description: e.description,
    review_note: e.reviewNote,
    shuffle_questions: e.shuffleQuestions,
    book_id: e.bookId,
    book: e.bookId ? await bookRef(e.bookId) : null,
    sections: sections.map((x) => sectionView(x, perSection.get(x.id) ?? 0)),
    ai_available: !!examAiProvider(), // A40/A52: the question-writing AI (EXAM_AI_PROVIDER, else AI_PROVIDER)
    questions: qs.map(staffQuestion),
  };
}

/** POST staff/exam-preps */
export async function create(user: AuthUser, input: Record<string, unknown>) {
  requireStaff(user);
  const data = cleanExam(input, can(user, "catalog"));
  const t = now();
  const row = await prisma.examPrep.create({
    data: { id: newId(), ...data, slug: await uniqueSlug(data.title), instructorId: user.user_id, status: "draft", createdAt: t, updatedAt: t },
  });
  return staffGet(user, row.id);
}

/** PATCH staff/exam-preps/:id */
export async function update(user: AuthUser, id: string, input: Record<string, unknown>) {
  const e = await examForStaff(user, id);
  const data = cleanExam({ ...staffInputOf(e), ...input }, can(user, "catalog"));
  // A22: the reference book — an admin may pick any book; an instructor their own or a published one
  let bookId = e.bookId;
  if (input.book_id !== undefined) {
    bookId = input.book_id ? String(input.book_id) : null;
    if (bookId) {
      assertUuid(bookId, "book not found");
      const b = await prisma.book.findFirst({ where: { id: bookId, deletedAt: null }, select: { createdBy: true, status: true } });
      if (!b) throw Err.notFound("book not found");
      if (!can(user, "catalog") && b.createdBy !== user.user_id && b.status !== "published") throw Err.forbidden();
    }
  }
  await prisma.examPrep.update({
    where: { id },
    data: { ...data, bookId, ...(data.title !== e.title ? { slug: await uniqueSlug(data.title, id) } : {}), updatedAt: now() },
  });
  return staffGet(user, id);
}

function staffInputOf(e: NonNullable<ExamRow>) {
  return {
    title: e.title,
    description: e.description,
    cover_url: e.coverUrl,
    course_id: e.courseId,
    is_free: e.isFree,
    price: toMinor(e.price),
    sale_price: e.salePrice != null ? toMinor(e.salePrice) : null,
    time_limit_minutes: e.timeLimitMinutes,
    pass_percent: e.passPercent,
    shuffle_questions: e.shuffleQuestions,
    questions_per_attempt: e.questionsPerAttempt,
    highlights: e.highlights,
  };
}

/** DELETE staff/exam-preps/:id */
export async function remove(user: AuthUser, id: string) {
  await examForStaff(user, id);
  await prisma.examPrep.update({ where: { id }, data: { deletedAt: now(), status: "draft" } });
  return { ok: true };
}

/** POST staff/exam-preps/:id/status {action: submit | publish | unpublish | reject, note} */
export async function setStatus(user: AuthUser, id: string, input: { action?: unknown; note?: unknown }) {
  const e = await examForStaff(user, id);
  const action = String(input.action ?? "");
  const count = await prisma.examPrepQuestion.count({ where: { examId: id, deletedAt: null } });
  const t = now();
  if (action === "submit") {
    if (!count) throw Err.invalidInput("add at least one question first");
    const status = can(user, "catalog") ? "published" : "pending";
    await prisma.examPrep.update({ where: { id }, data: { status, reviewNote: null, updatedAt: t } });
    return { ok: true, status };
  }
  if (action === "unpublish") {
    await prisma.examPrep.update({ where: { id }, data: { status: "draft", updatedAt: t } });
    return { ok: true, status: "draft" };
  }
  if (!can(user, "catalog")) throw Err.forbidden();
  if (action === "publish") {
    if (!count) throw Err.invalidInput("add at least one question first");
    await prisma.examPrep.update({ where: { id }, data: { status: "published", reviewNote: null, updatedAt: t } });
    return { ok: true, status: "published" };
  }
  if (action === "reject") {
    const note = text(input.note, 1000);
    if (!note) throw Err.invalidInput("write what must change");
    await prisma.examPrep.update({ where: { id }, data: { status: "rejected", reviewNote: note, updatedAt: t } });
    return { ok: true, status: "rejected" };
  }
  void e;
  throw Err.invalidInput("unknown action");
}

/** checks and normalises a question (the answer key per type) */
function cleanQuestion(input: Record<string, unknown>) {
  const type = String(input.type ?? "") as QType;
  if (!QUESTION_TYPES.includes(type)) throw Err.invalidInput("choose the question type");
  const prompt = text(input.prompt, 4000);
  if (!prompt) throw Err.invalidInput("write the question");
  const points = Math.round(Number(input.points ?? 1));
  if (!Number.isFinite(points) || points < 1 || points > 100) throw Err.invalidInput("points must be 1–100");
  const raw = (input.data && typeof input.data === "object" ? input.data : {}) as QData;
  let data: QData;
  if (type === "mcq") {
    const options = (raw.options ?? []).map((o) => text(o, 500)).filter(Boolean);
    if (options.length < 2 || options.length > 8) throw Err.invalidInput("a multiple choice question needs 2–8 options");
    const correct = [...new Set((raw.correct ?? []).map(Number))].filter((i) => Number.isInteger(i) && i >= 0 && i < options.length);
    if (!correct.length) throw Err.invalidInput("mark the right option");
    data = { options, correct };
  } else if (type === "true_false") {
    if (typeof raw.answer !== "boolean") throw Err.invalidInput("choose True or False as the answer");
    data = { answer: raw.answer };
  } else if (type === "fill_blank") {
    const blanks = (prompt.match(BLANK) ?? []).length;
    if (!blanks) throw Err.invalidInput("put ___ (three underscores) where the student writes the answer");
    if (blanks > 10) throw Err.invalidInput("at most 10 blanks in one question");
    const answers = (raw.answers ?? []).slice(0, blanks).map((alts) => (Array.isArray(alts) ? alts : [alts]).map((a) => text(a, 200)).filter(Boolean));
    if (answers.length !== blanks || answers.some((a) => !a.length)) throw Err.invalidInput("write the answer for every blank");
    data = { answers };
  } else {
    const pairs = (raw.pairs ?? []).map((p) => ({ left: text(p?.left, 300), right: text(p?.right, 300) })).filter((p) => p.left && p.right);
    if (pairs.length < 2 || pairs.length > 12) throw Err.invalidInput("a matching question needs 2–12 pairs");
    if (new Set(pairs.map((p) => norm(p.right))).size !== pairs.length) throw Err.invalidInput("every right-hand item must be different");
    data = { pairs };
  }
  const refPage = input.ref_page == null || input.ref_page === "" ? null : Math.round(Number(input.ref_page));
  if (refPage != null && (!Number.isFinite(refPage) || refPage < 1 || refPage > 5000)) throw Err.invalidInput("the page must be a page number of the book");
  const sectionId = input.section_id ? String(input.section_id) : null;
  if (sectionId) assertUuid(sectionId, "section not found");
  return { type, prompt, points, data, explanation: text(input.explanation, 4000) || null, refPage, sectionId };
}

async function assertSection(examId: string, sectionId: string | null) {
  if (!sectionId) return;
  const ok = await prisma.examPrepSection.count({ where: { id: sectionId, examId, deletedAt: null } });
  if (!ok) throw Err.notFound("section not found");
}

/** POST staff/exam-preps/:id/questions */
export async function addQuestion(user: AuthUser, examId: string, input: Record<string, unknown>) {
  await examForStaff(user, examId);
  const q = cleanQuestion(input);
  await assertSection(examId, q.sectionId);
  const last = await prisma.examPrepQuestion.aggregate({ where: { examId, deletedAt: null }, _max: { sortOrder: true } });
  const count = await prisma.examPrepQuestion.count({ where: { examId, deletedAt: null } });
  if (count >= 500) throw Err.invalidInput("at most 500 questions in one exam prep");
  const row = await prisma.examPrepQuestion.create({
    data: { id: newId(), examId, ...q, data: q.data as Prisma.InputJsonValue, sortOrder: (last._max.sortOrder ?? 0) + 1, createdAt: now() },
  });
  await prisma.examPrep.update({ where: { id: examId }, data: { updatedAt: now() } });
  return staffQuestion(row);
}

async function questionForStaff(user: AuthUser, id: string) {
  assertUuid(id, "question not found");
  const q = await prisma.examPrepQuestion.findFirst({ where: { id, deletedAt: null } });
  if (!q) throw Err.notFound("question not found");
  await examForStaff(user, q.examId);
  return q;
}

/** PATCH staff/exam-prep-questions/:id */
export async function updateQuestion(user: AuthUser, id: string, input: Record<string, unknown>) {
  const cur = await questionForStaff(user, id);
  if (input.sort_order !== undefined && Object.keys(input).length === 1) {
    const row = await prisma.examPrepQuestion.update({ where: { id }, data: { sortOrder: Math.round(Number(input.sort_order) || 0) } });
    return staffQuestion(row);
  }
  const q = cleanQuestion({ type: cur.type, prompt: cur.prompt, points: cur.points, data: cur.data, explanation: cur.explanation, ref_page: cur.refPage, section_id: cur.sectionId, ...input });
  await assertSection(cur.examId, q.sectionId);
  const row = await prisma.examPrepQuestion.update({ where: { id }, data: { ...q, data: q.data as Prisma.InputJsonValue } });
  return staffQuestion(row);
}

/** DELETE staff/exam-prep-questions/:id */
export async function deleteQuestion(user: AuthUser, id: string) {
  await questionForStaff(user, id);
  await prisma.examPrepQuestion.update({ where: { id }, data: { deletedAt: now() } });
  return { ok: true };
}

/** GET staff/exam-prep-payments — WaafiPay payments without a clear answer (admin marks them paid / failed) */
export async function pendingPayments(user: AuthUser) {
  if (!can(user, "catalog")) throw Err.forbidden();
  const rows = await prisma.examPrepPurchase.findMany({ where: { status: "pending" }, orderBy: { createdAt: "desc" }, take: 100, include: { exam: { select: { title: true } } } });
  const users = rows.length ? await prisma.user.findMany({ where: { id: { in: rows.map((r) => r.userId) } }, select: { id: true, name: true, email: true } }) : [];
  const u = new Map(users.map((x) => [x.id, x]));
  return {
    data: rows.map((r) => ({
      id: r.id,
      exam_title: r.exam.title,
      user_name: u.get(r.userId)?.name ?? "—",
      user_email: u.get(r.userId)?.email ?? "",
      amount: toMinor(r.amount),
      provider: r.provider,
      phone: r.providerRef,
      created_at: r.createdAt.toISOString(),
    })),
  };
}

/** POST staff/exam-prep-payments/:id {action: paid | failed} */
export async function settlePayment(user: AuthUser, id: string, input: { action?: unknown }) {
  if (!can(user, "catalog")) throw Err.forbidden();
  assertUuid(id, "payment not found");
  const action = String(input.action ?? "");
  if (action !== "paid" && action !== "failed") throw Err.invalidInput("action must be paid or failed");
  let changed: number;
  if (action === "paid") {
    changed = await settlePaid({ kind: "exam_prep", id }, { by: "admin" });
  } else {
    ({ count: changed } = await prisma.examPrepPurchase.updateMany({ where: { id, status: "pending" }, data: { status: "failed", updatedAt: now() } }));
  }
  if (!changed) throw Err.conflict("not_pending", "this payment is not pending");
  return { ok: true, status: action };
}

// ───────────────────────── A22: sections ─────────────────────────

function cleanSection(input: Record<string, unknown>) {
  const title = text(input.title, 200);
  if (!title) throw Err.invalidInput("give the section a title (e.g. Chapter 1)");
  const num = (v: unknown) => (v == null || v === "" ? null : Math.round(Number(v)));
  const pageFrom = num(input.page_from);
  const pageTo = num(input.page_to);
  if (pageFrom != null && (!Number.isFinite(pageFrom) || pageFrom < 1)) throw Err.invalidInput("the first page must be 1 or more");
  if (pageTo != null && (!Number.isFinite(pageTo) || pageTo < 1)) throw Err.invalidInput("the last page must be 1 or more");
  if (pageFrom != null && pageTo != null && pageTo < pageFrom) throw Err.invalidInput("the last page must come after the first page");
  if (pageFrom != null && pageTo != null && pageTo - pageFrom > 80) throw Err.invalidInput("a section can have at most 80 pages — split it in two");
  const count = Math.round(Number(input.question_count ?? 10));
  if (!Number.isFinite(count) || count < 1 || count > 50) throw Err.invalidInput("a section can have 1–50 questions");
  const types = (Array.isArray(input.question_types) ? input.question_types.map(String) : ["mcq", "true_false"]).filter((t) =>
    (QUESTION_TYPES as readonly string[]).includes(t)
  );
  if (!types.length) throw Err.invalidInput("choose at least one kind of question");
  return { title, pageFrom, pageTo, questionCount: count, questionTypes: [...new Set(types)] };
}

/** POST staff/exam-preps/:id/sections */
export async function addSection(user: AuthUser, examId: string, input: Record<string, unknown>) {
  const e = await examForStaff(user, examId);
  const data = cleanSection(input);
  if (e.bookId && data.pageTo != null) {
    const b = await prisma.book.findFirst({ where: { id: e.bookId }, select: { pageCount: true } });
    if (b?.pageCount && data.pageTo > b.pageCount) throw Err.invalidInput(`the book has ${b.pageCount} pages`);
  }
  const last = await prisma.examPrepSection.aggregate({ where: { examId, deletedAt: null }, _max: { sortOrder: true } });
  const row = await prisma.examPrepSection.create({ data: { id: newId(), examId, ...data, sortOrder: (last._max.sortOrder ?? 0) + 1, createdAt: now() } });
  return sectionView(row, 0);
}

async function sectionForStaff(user: AuthUser, id: string) {
  assertUuid(id, "section not found");
  const x = await prisma.examPrepSection.findFirst({ where: { id, deletedAt: null } });
  if (!x) throw Err.notFound("section not found");
  await examForStaff(user, x.examId);
  return x;
}

/** PATCH staff/exam-prep-sections/:id */
export async function updateSection(user: AuthUser, id: string, input: Record<string, unknown>) {
  const cur = await sectionForStaff(user, id);
  const data = cleanSection({
    title: cur.title,
    page_from: cur.pageFrom,
    page_to: cur.pageTo,
    question_count: cur.questionCount,
    question_types: cur.questionTypes,
    ...input,
  });
  const row = await prisma.examPrepSection.update({ where: { id }, data });
  const n = await prisma.examPrepQuestion.count({ where: { sectionId: id, deletedAt: null } });
  return sectionView(row, n);
}

/** DELETE staff/exam-prep-sections/:id — its questions stay, without a section */
export async function deleteSection(user: AuthUser, id: string) {
  await sectionForStaff(user, id);
  await prisma.$transaction([
    prisma.examPrepQuestion.updateMany({ where: { sectionId: id }, data: { sectionId: null } }),
    prisma.examPrepSection.update({ where: { id }, data: { deletedAt: now() } }),
  ]);
  return { ok: true };
}

/** A22: may this user read this book because an exam prep they have uses it as its reference? */
export async function examGrantsBook(user: AuthUser, bookId: string) {
  const exams = await prisma.examPrep.findMany({ where: { bookId, deletedAt: null, status: "published" } });
  for (const e of exams) if (await hasAccess(user, e)) return true;
  return false;
}

/** A24: the same checks for questions written by the AI (exam-ai.ts) */
export const checkQuestion = cleanQuestion;
/** A24: the exam, when this user may edit it */
export const examForStaffById = examForStaff;
