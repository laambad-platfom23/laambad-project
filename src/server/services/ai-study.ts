/**
 * A40 — AI for learning (provider: server/ai/provider.ts — Qwen through an OpenAI-compatible API, or Claude):
 *  - askBook: "Ask AI" in the book reader — explains the page being read or answers a question about it.
 *  - quizQuestions: "Write with AI" in the course quiz editor — draft questions from a lesson, book pages or
 *    pasted text, in the editor's own format; nothing is saved until the instructor presses Save.
 */
import { prisma } from "@/lib/db";
import { ApiError, Err } from "@/lib/api/errors";
import { isContentAdmin, type AuthUser } from "@/lib/auth/request";
import { assertUuid, isUuid } from "@/lib/uuid";
import { plain } from "@/lib/plain-text";
import { aiJson, aiProvider, aiText, compatModels } from "@/server/ai/provider";
import { pagesForPrompt, pdfPageTexts } from "@/server/ai/pdf-text";
import * as books from "./books";
import { rateLimit, type RateLimitOptions } from "@/server/rate-limit";
import { synthesize, ttsConfigured, voiceNames, type TtsGender, type TtsLang } from "@/server/ai/tts";

/** status for the UI: is AI on, and which service */
export function status() {
  const provider = aiProvider();
  return {
    available: !!provider,
    provider,
    vision: provider === "openai-compatible" ? !!compatModels().vision : provider === "anthropic",
    // A73: the AI voice for "Listen" (Azure Speech: Somali, English, Arabic)
    tts: ttsConfigured(),
    tts_voices: ttsConfigured() ? voiceNames() : null,
  };
}

/** C4: the longest piece read aloud in one request (a sentence or two) */
const READ_ALOUD_MAX_CHARS = 700;

/**
 * C4: what must match between a piece the reader sends and the page: its letters and digits only. The reader
 * cuts the page into sentences at every "." (also inside links) and joins words broken at a line end, so
 * spacing and punctuation differ from the PDF's text; the words themselves must be on the page.
 */
const onPageKey = (s: string) => s.normalize("NFC").replace(/[^\p{L}\p{M}\p{N}]+/gu, "");

/**
 * C4: a page's text as onPageKey. Kept a few minutes in memory because the reader asks for one page's
 * sentences one after another (only a cache: every instance can read the PDF).
 */
const PAGE_TEXT_TTL_MS = 10 * 60_000;
const PAGE_TEXT_MAX = 200;
const pageTextCache = new Map<string, { key: string; at: number }>();
async function pageKey(fileUrl: string, page: number): Promise<string> {
  const cacheKey = `${fileUrl}#${page}`;
  const hit = pageTextCache.get(cacheKey);
  if (hit && Date.now() - hit.at < PAGE_TEXT_TTL_MS) return hit.key;
  let key = "";
  try {
    key = onPageKey((await pdfPageTexts(fileUrl, page, page)).pages[0]?.text ?? "");
  } catch (e) {
    // a page after the book's last page has no text
    if (!(e instanceof ApiError && e.status === 400)) throw e;
  }
  pageTextCache.delete(cacheKey);
  pageTextCache.set(cacheKey, { key, at: Date.now() });
  if (pageTextCache.size > PAGE_TEXT_MAX) pageTextCache.delete(pageTextCache.keys().next().value as string);
  return key;
}

/**
 * POST v1/books/:id/tts {page, text, gender?, rate?, lang?} — one piece of the page the reader is on, as MP3.
 * C4: the text must be on that page of this book (else 422), so the voice only ever reads the book. The
 * piece is charged to the hour's budget before the page is read, so refused text is not free either.
 */
export async function readAloud(user: AuthUser, bookId: string, input: { page?: unknown; text?: unknown; gender?: unknown; rate?: unknown; lang?: unknown }) {
  assertUuid(bookId, "book not found");
  const b = await prisma.book.findFirst({ where: { id: bookId, deletedAt: null } });
  if (!b || !b.fileUrl) throw Err.notFound("book not found");
  if (!(await books.hasAccess(user, b))) throw Err.forbidden();
  const text = String(input.text ?? "").trim();
  if (!text) throw new ApiError(422, "empty", "Nothing to read.");
  if (text.length > READ_ALOUD_MAX_CHARS) throw new ApiError(422, "too_long", "Send one sentence or two at a time.");
  const page = Number(input.page);
  if (!Number.isInteger(page) || page < 1) throw new ApiError(422, "page_required", "Say which page this text is on.");
  await limitReadAloud(user.user_id, text.length);
  const wanted = onPageKey(text);
  if (!wanted || !(await pageKey(b.fileUrl, page)).includes(wanted)) {
    throw new ApiError(422, "not_on_page", "This text is not on that page of the book.");
  }
  const gender: TtsGender = input.gender === "male" ? "male" : "female";
  const lang = (["so", "en", "ar"] as const).includes(input.lang as TtsLang) ? (input.lang as TtsLang) : undefined;
  return synthesize({ text, gender, rate: Number(input.rate) || 1, lang });
}

// C4: AI requests per user per hour, counted in the shared limiter (rate_limits), so the limit holds across
// server instances (free models have limits, and every answer costs)
const HOUR_MS = 3_600_000;
export const ASK_PER_HOUR = 40;
const QUIZ_QUESTIONS_PER_HOUR = 60;
/** C4: the characters one user may have read aloud per hour (about 10 pages), on top of the per-request cap */
export const READ_ALOUD_CHARS_PER_HOUR = 20_000;
/** C4: a piece costs at least this much, so tiny pieces cannot make the server read PDFs 20,000 times an hour */
export const READ_ALOUD_MIN_CHARGE = 50;

/** A 429 from the limiter, with words for this feature (code, Retry-After and the rest kept). */
async function limited(check: Promise<void>, message: string) {
  try {
    await check;
  } catch (e) {
    if (e instanceof ApiError && e.status === 429) throw new ApiError(429, e.code, message, e.details, e.headers);
    throw e;
  }
}

/** Count one "Ask AI" for this user; 429 from the 41st in the hour. */
export function limitAsk(userId: string, opts?: RateLimitOptions) {
  return limited(rateLimit(`ai-ask:${userId}`, ASK_PER_HOUR, HOUR_MS, opts), `You can ask the AI ${ASK_PER_HOUR} times an hour — try again later.`);
}

/** Count one "Write with AI" run of the course quiz editor for this user; 429 from the 61st in the hour. */
function limitQuizQuestions(userId: string) {
  return limited(rateLimit(`ai-quiz-questions:${userId}`, QUIZ_QUESTIONS_PER_HOUR, HOUR_MS), `The AI can write questions ${QUIZ_QUESTIONS_PER_HOUR} times an hour — try again later.`);
}

/** Charge `chars` read-aloud characters (at least READ_ALOUD_MIN_CHARGE) to this user; 429 once the hour's total is over the budget. */
export function limitReadAloud(userId: string, chars: number, opts?: RateLimitOptions) {
  return limited(
    rateLimit(`ai-read-aloud-chars:${userId}`, READ_ALOUD_CHARS_PER_HOUR, HOUR_MS, { ...opts, amount: Math.max(READ_ALOUD_MIN_CHARGE, chars) }),
    "You have listened a lot this hour — the AI voice is back soon (the device voice still works)."
  );
}

const IMAGE = /^data:image\/(png|jpeg|webp);base64,[A-Za-z0-9+/=]+$/;

/** POST v1/books/:id/ai {page, question?, image?} — explain the page / answer about it */
export async function askBook(user: AuthUser, bookId: string, input: { page?: unknown; question?: unknown; image?: unknown }) {
  assertUuid(bookId, "book not found");
  const b = await prisma.book.findFirst({ where: { id: bookId, deletedAt: null } });
  if (!b || !b.fileUrl) throw Err.notFound("book not found");
  if (!(await books.hasAccess(user, b))) throw Err.forbidden(); // admin, the book's instructor, or a reader who has it
  await limitAsk(user.user_id);
  const page = Math.max(1, Math.round(Number(input.page) || 1));
  const question = String(input.question ?? "").trim().slice(0, 1000);
  const image = typeof input.image === "string" && input.image.length < 5_000_000 && IMAGE.test(input.image) ? input.image : null;

  let text = "";
  try {
    text = (await pdfPageTexts(b.fileUrl, page, page)).pages[0]?.text ?? "";
  } catch (e) {
    if (!image) throw e;
  }
  const useImage = text.replace(/\s/g, "").length < 40;
  if (useImage && !image) throw new ApiError(422, "no_text", "This page is a picture (no text) — reopen the page and ask again.");
  const system = [
    "You are Laambad's study helper for students in Somalia.",
    "Answer in the same language as the student's question; if there is no question, use the language of the page (Somali, English or Arabic).",
    "Be clear and short: small paragraphs or a list, simple words, and explain key terms. Use only what the page says;",
    "if the question is not about this page, say so in one sentence and answer briefly from general knowledge.",
  ].join(" ");
  const ask = question || "Explain this page: the main idea, the key terms with a short meaning, and one simple example.";
  const answer = await aiText({
    system,
    user: useImage
      ? `Book: "${b.title}", page ${page} (the page is the image).\n\n${ask}`
      : `Book: "${b.title}", page ${page}.\n\n--- Page ${page} ---\n${text}\n\n${ask}`,
    images: useImage && image ? [image] : undefined,
    maxTokens: 1500,
  });
  return { answer: answer.trim(), page, read_as: useImage ? "image" : "text" };
}

// ───────────────────────── course quiz questions ─────────────────────────

const QUIZ_TYPES = ["single_choice", "multiple_choice", "true_false", "short_answer"] as const;
type QuizType = (typeof QUIZ_TYPES)[number];
const TYPE_RULES: Record<QuizType, string> = {
  single_choice: "single_choice — 4 options, exactly one correct",
  multiple_choice: "multiple_choice — 4 or 5 options, two or more correct (the question says to choose all that apply)",
  true_false: 'true_false — a statement; options exactly [{"text":"True"},{"text":"False"}] with the right one correct',
  short_answer: "short_answer — a question answered with one word or a short phrase; options = the accepted answers (all correct: true)",
};

export type DraftQuestion = {
  type: QuizType;
  text: string;
  explanation: string | null;
  points: number;
  reference_book_id: string | null;
  reference_page: number | null;
  options: { text: string; correct: boolean }[];
};

function cleanDraft(raw: unknown, types: QuizType[], ref: { bookId: string | null; from: number | null; to: number | null }): DraftQuestion | null {
  const q = raw as { type?: unknown; text?: unknown; question?: unknown; explanation?: unknown; page?: unknown; options?: unknown };
  const type = String(q?.type ?? "").toLowerCase().replace(/[^a-z_]/g, "") as QuizType;
  if (!types.includes(type)) return null;
  const text = String(q?.text ?? q?.question ?? "").trim().slice(0, 2000);
  if (!text) return null;
  const opts = (Array.isArray(q?.options) ? q.options : [])
    .map((o: unknown) => (typeof o === "string" ? { text: o, correct: false } : { text: String((o as { text?: unknown })?.text ?? ""), correct: (o as { correct?: unknown })?.correct === true || (o as { correct?: unknown })?.correct === "true" }))
    .map((o) => ({ text: o.text.trim().slice(0, 500), correct: o.correct }))
    .filter((o) => o.text);
  let options = opts;
  const right = opts.filter((o) => o.correct).length;
  if (type === "single_choice" && (opts.length < 2 || right !== 1)) return null;
  if (type === "multiple_choice" && (opts.length < 2 || right < 1)) return null;
  if (type === "true_false") {
    const t = opts.find((o) => /^(true|run|sax)$/i.test(o.text));
    const isTrue = t ? t.correct : opts[0]?.correct ?? true;
    options = [
      { text: "True", correct: isTrue },
      { text: "False", correct: !isTrue },
    ];
  }
  if (type === "short_answer") {
    options = opts.map((o) => ({ text: o.text, correct: true }));
    if (!options.length) return null;
  }
  const page = Math.round(Number(q?.page));
  const inRange = ref.from != null && Number.isFinite(page) && page >= ref.from && page <= (ref.to ?? ref.from);
  return {
    type,
    text,
    explanation: String(q?.explanation ?? "").trim().slice(0, 1000) || null,
    points: 1,
    reference_book_id: ref.bookId,
    reference_page: ref.bookId ? (inRange ? page : ref.from) : null,
    options,
  };
}

/** POST v1/staff/ai/quiz-questions — draft questions for the quiz editor (not saved) */
export async function quizQuestions(
  user: AuthUser,
  input: { course_id?: unknown; source?: unknown; lesson_id?: unknown; book_id?: unknown; page_from?: unknown; page_to?: unknown; text?: unknown; count?: unknown; types?: unknown }
) {
  if (!isContentAdmin(user) && user.role !== "instructor") throw Err.forbidden();
  const courseId = String(input.course_id ?? "");
  assertUuid(courseId, "course not found");
  const course = await prisma.course.findFirst({ where: { id: courseId, deletedAt: null }, select: { title: true, instructorId: true } });
  if (!course) throw Err.notFound("course not found");
  if (!isContentAdmin(user) && course.instructorId !== user.user_id) throw Err.forbidden();
  await limitQuizQuestions(user.user_id);
  const count = Math.min(15, Math.max(1, Math.round(Number(input.count) || 5)));
  const types = (Array.isArray(input.types) ? input.types.map(String) : []).filter((t): t is QuizType => (QUIZ_TYPES as readonly string[]).includes(t));
  if (!types.length) types.push("single_choice", "true_false");

  let material = "";
  let label = "";
  const ref = { bookId: null as string | null, from: null as number | null, to: null as number | null };
  const source = String(input.source ?? "");
  if (source === "lesson") {
    const lessonId = String(input.lesson_id ?? "");
    if (!isUuid(lessonId)) throw Err.invalidInput("choose a lesson");
    const l = await prisma.lesson.findFirst({ where: { id: lessonId, deletedAt: null, section: { courseId } }, select: { title: true, description: true, content: true } });
    if (!l) throw Err.notFound("lesson not found");
    label = `the lesson "${plain(l.title)}"`;
    material = [plain(l.title), plain(l.description), plain(l.content)].filter(Boolean).join("\n\n");
  } else if (source === "book") {
    const bookId = String(input.book_id ?? "");
    if (!isUuid(bookId)) throw Err.invalidInput("choose a book");
    const b = await prisma.book.findFirst({ where: { id: bookId, deletedAt: null }, select: { id: true, title: true, fileUrl: true, createdBy: true } });
    if (!b?.fileUrl) throw Err.invalidInput("this book has no PDF");
    if (!books.mayWriteQuestionsFrom(user, b)) throw Err.forbidden(); // D6
    const from = Math.max(1, Math.round(Number(input.page_from) || 1));
    const to = Math.max(from, Math.round(Number(input.page_to) || from));
    if (to - from > 40) throw Err.invalidInput("choose at most 40 pages at once");
    const r = await pdfPageTexts(b.fileUrl, from, to);
    Object.assign(ref, { bookId: b.id, from, to: r.last });
    label = `the book "${b.title}", pages ${from}–${r.last} (each page starts with "--- Page N ---"; put that N in "page")`;
    material = pagesForPrompt(r.pages);
    if (r.chars < 80) throw new ApiError(422, "no_text", "These book pages have no text (a scanned book) — paste the text instead.");
  } else if (source === "text") {
    material = String(input.text ?? "").trim().slice(0, 40_000);
    label = "the text below";
  } else throw Err.invalidInput("choose where the questions come from");
  if (material.replace(/\s/g, "").length < 80) throw Err.invalidInput("there is not enough text to write questions from");

  const system = [
    `You write quiz questions for the Laambad course "${plain(course.title)}" (an e-learning platform in Somalia).`,
    "Use only the given material; write in the same language as the material.",
    "Test understanding of the important ideas, not trivia. Each correct answer must be clearly right by the material, every wrong option clearly wrong.",
    "Explanations: one or two short sentences saying why the answer is right.",
  ].join(" ");
  const user_ = [
    `Write ${count} questions from ${label}, mixing these kinds:`,
    ...types.map((t) => `- ${TYPE_RULES[t]}`),
    'Answer with ONE JSON object: {"questions": [{"type": "...", "text": "the question", "explanation": "...", "page": number or null, "options": [{"text": "...", "correct": true or false}]}]}',
    "",
    "MATERIAL:",
    material,
  ].join("\n");
  // A52: question writing uses the question AI (EXAM_AI_PROVIDER / OPENAI_COMPATIBLE_EXAM_MODEL)
  const out = await aiJson<{ questions?: unknown[] }>({ system, user: user_, maxTokens: 6000, purpose: "exam" });
  const questions = (Array.isArray(out?.questions) ? out.questions : []).map((q) => cleanDraft(q, types, ref)).filter((q): q is DraftQuestion => !!q).slice(0, count);
  if (!questions.length) throw new ApiError(502, "ai_bad_output", "The AI did not write usable questions — try again or change the material.");
  return { questions, requested: count };
}
