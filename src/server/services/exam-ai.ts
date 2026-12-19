/**
 * A24 — Exam Prep: "Write with AI". For one section, the pages of the reference book (page_from..page_to) are
 * cut out of the PDF and sent to Claude, which writes the section's questions (the kinds the section asks
 * for) — each with its answer key, a short explanation and the book page it comes from. The questions are
 * saved like hand-written ones (checked by the same rules) so the instructor reviews and edits them before
 * the exam is published.
 *
 * Needs ANTHROPIC_API_KEY on the server. Model: Claude Opus 5.5, with the server-side refusal fallback.
 */
import Anthropic from "@anthropic-ai/sdk";
import { PDFDocument } from "pdf-lib";
import { z } from "zod";
import { prisma, newId, now } from "@/lib/db";
import { ApiError, Err } from "@/lib/api/errors";
import type { AuthUser } from "@/lib/auth/request";
import { assertUuid } from "@/lib/uuid";
import { checkQuestion, examForStaffById, QUESTION_TYPES } from "@/server/services/exam-prep";
import { aiJson, parseJsonLoose, requireAi, type AiProvider } from "@/server/ai/provider";
import { pagesForPrompt, pdfPageTexts } from "@/server/ai/pdf-text";
import { mayWriteQuestionsFrom, readBookPdf } from "@/server/services/books";

const MODEL = "claude-opus-5-5";
// A38: 10 per run keeps one run near a minute (well inside the server limit); press again for the rest
const MAX_PER_RUN = 10;

let client: Anthropic | null = null;
function anthropic() {
  if (!process.env.ANTHROPIC_API_KEY?.trim()) throw new ApiError(503, "ai_not_configured", "AI question writing is not switched on (ANTHROPIC_API_KEY).");
  // the API request must finish inside the server's time limit (the catch-all route allows 300 s)
  if (!client) client = new Anthropic({ timeout: 270_000, maxRetries: 1 });
  return client;
}

/** what Claude must return: a list of questions (every field present, unused ones empty) */
const Generated = z.object({
  questions: z.array(
    z.object({
      type: z.enum(QUESTION_TYPES),
      prompt: z.string(),
      book_page: z.number().int(),
      explanation: z.string(),
      options: z.array(z.string()),
      correct_options: z.array(z.number().int()),
      true_false_answer: z.boolean(),
      blank_answers: z.array(z.array(z.string())),
      pairs: z.array(z.object({ left: z.string(), right: z.string() })),
    })
  ),
});
type GeneratedQuestion = z.infer<typeof Generated>["questions"][number];

const SCHEMA = {
  type: "object",
  additionalProperties: false,
  required: ["questions"],
  properties: {
    questions: {
      type: "array",
      items: {
        type: "object",
        additionalProperties: false,
        required: ["type", "prompt", "book_page", "explanation", "options", "correct_options", "true_false_answer", "blank_answers", "pairs"],
        properties: {
          type: { type: "string", enum: [...QUESTION_TYPES] },
          prompt: { type: "string" },
          book_page: { type: "integer" },
          explanation: { type: "string" },
          options: { type: "array", items: { type: "string" } },
          correct_options: { type: "array", items: { type: "integer" } },
          true_false_answer: { type: "boolean" },
          blank_answers: { type: "array", items: { type: "array", items: { type: "string" } } },
          pairs: {
            type: "array",
            items: { type: "object", additionalProperties: false, required: ["left", "right"], properties: { left: { type: "string" }, right: { type: "string" } } },
          },
        },
      },
    },
  },
} as const;

const KIND_RULES: Record<string, string> = {
  mcq: 'mcq — 4 options in "options"; the index(es) of the right option(s) in "correct_options" (one right option unless the question says "choose all that apply").',
  true_false: 'true_false — a statement; the answer in "true_false_answer".',
  fill_blank: 'fill_blank — the sentence in "prompt" with ___ (three underscores) for each missing word; for each blank, the accepted answers in "blank_answers" (main spelling first).',
  matching: 'matching — 3 to 6 pairs in "pairs" (left item, the item it matches); every right-hand item different.',
};

/** the PDF of the reference book, only the pages of the section */
async function sectionPdf(fileUrl: string, from: number, to: number) {
  const unreadable = () => new ApiError(502, "book_unreadable", "The book's PDF could not be read — upload it again.");
  let src: PDFDocument;
  try {
    src = await PDFDocument.load(await readBookPdf(fileUrl), { ignoreEncryption: true });
  } catch (e) {
    if (e instanceof ApiError) throw e;
    throw unreadable();
  }
  const total = src.getPageCount();
  if (from > total) throw Err.invalidInput(`the book has only ${total} pages`);
  const last = Math.min(to, total);
  const out = await PDFDocument.create();
  const pages = await out.copyPages(src, Array.from({ length: last - from + 1 }, (_, i) => from - 1 + i));
  for (const p of pages) out.addPage(p);
  return { base64: Buffer.from(await out.save()).toString("base64"), last };
}

/** A40: the JSON fields, explained for models without structured output */
const FIELD_HELP = [
  '"type" (one of: ' + QUESTION_TYPES.join(", ") + ')',
  '"prompt" (the question)',
  '"book_page" (number)',
  '"explanation" (one or two sentences)',
  '"options" (list of texts; mcq only, else [])',
  '"correct_options" (list of option indexes, 0 = first; mcq only, else [])',
  '"true_false_answer" (true or false; true_false only, else false)',
  '"blank_answers" (one list of accepted answers per ___; fill_blank only, else [])',
  '"pairs" (list of {"left": …, "right": …}; matching only, else [])',
].join(", ");

/** A52: the many ways models name a question kind → ours */
function kindOf(v: unknown): string {
  const k = String(v ?? "").toLowerCase().replace(/[^a-z]/g, "");
  if (["mcq", "multiplechoice", "multiplechoicequestion", "choice", "singlechoice", "multipleanswer"].includes(k)) return "mcq";
  if (["truefalse", "tf", "trueorfalse", "boolean", "yesno"].includes(k)) return "true_false";
  if (["fillblank", "fillintheblank", "fillintheblanks", "fillblanks", "blank", "cloze", "fill"].includes(k)) return "fill_blank";
  if (["matching", "match", "matchingpairs", "pairs", "matchthefollowing"].includes(k)) return "matching";
  return k;
}

/** "B" / "b)" / 1 / "1" / the option's own text → its index in options */
function optionIndex(v: unknown, options: string[]): number | null {
  if (typeof v === "number" && Number.isFinite(v)) return Math.round(v);
  const s = String(v ?? "").trim();
  if (/^\d+$/.test(s)) return Number(s);
  const letter = /^([a-h])(?:[).:\s]|$)/i.exec(s);
  if (letter) return letter[1].toLowerCase().charCodeAt(0) - 97;
  const i = options.findIndex((o) => o.trim().toLowerCase() === s.toLowerCase());
  return i >= 0 ? i : null;
}

const asList = (v: unknown): unknown[] => (Array.isArray(v) ? v : v === undefined || v === null || v === "" ? [] : [v]);

/** A40 / A52: fill the fields a model left out or named differently (so a good question is not lost) */
function normalizeGenerated(raw: unknown) {
  const top = raw as { questions?: unknown } | unknown[];
  const list = (Array.isArray(top) ? top : Array.isArray(top?.questions) ? top.questions : []) as Record<string, unknown>[];
  return {
    questions: list.map((q) => {
      // options may come as a list or as {"A": "...", "B": "..."}; strip "A) " prefixes
      const rawOptions = Array.isArray(q?.options) ? (q.options as unknown[]) : q?.options && typeof q.options === "object" ? Object.values(q.options as object) : [];
      const options = rawOptions.map((o) => String((o as { text?: unknown })?.text ?? o).replace(/^\s*[A-Ha-h][).:]\s+/, "").trim());
      const correctRaw = q?.correct_options ?? q?.correct_option ?? q?.correct_answer ?? q?.answer ?? q?.correct;
      const tfRaw = q?.true_false_answer ?? q?.answer ?? q?.correct_answer ?? q?.correct;
      const type = kindOf(q?.type ?? q?.kind ?? q?.question_type);
      const pairsRaw = q?.pairs ?? q?.matches;
      const pairList: unknown[] = Array.isArray(pairsRaw)
        ? pairsRaw
        : pairsRaw && typeof pairsRaw === "object"
          ? Object.entries(pairsRaw as object).map(([left, right]) => ({ left, right }))
          : [];
      return {
        type,
        prompt: String(q?.prompt ?? q?.question ?? q?.text ?? ""),
        book_page: Math.round(Number(String(q?.book_page ?? q?.page ?? 0).replace(/[^0-9.]/g, ""))) || 0,
        explanation: String(q?.explanation ?? q?.reason ?? ""),
        options,
        correct_options:
          type === "mcq"
            ? asList(correctRaw)
                .map((x) => optionIndex(x, options))
                .filter((x): x is number => x !== null && x >= 0 && x < Math.max(1, options.length))
            : [],
        true_false_answer: tfRaw === true || /^(true|yes|correct|run|haa)$/i.test(String(tfRaw ?? "").trim()),
        blank_answers: asList(q?.blank_answers ?? q?.answers ?? (type === "fill_blank" ? q?.answer : undefined)).map((b) =>
          Array.isArray(b) ? b.map(String) : String(b).split(/\s*[|/]\s*/).filter(Boolean)
        ),
        pairs: pairList.map((p) => {
          const o = p as Record<string, unknown>;
          return { left: String(o?.left ?? o?.term ?? o?.a ?? o?.question ?? ""), right: String(o?.right ?? o?.definition ?? o?.b ?? o?.answer ?? "") };
        }),
      };
    }),
  };
}

/** A52: keep every question that is complete; one broken question no longer fails the whole answer */
function validQuestions(raw: unknown): GeneratedQuestion[] {
  const out: GeneratedQuestion[] = [];
  for (const q of normalizeGenerated(raw).questions) {
    const r = Generated.shape.questions.element.safeParse(q);
    if (r.success && r.data.prompt.trim()) out.push(r.data);
  }
  return out;
}

function toInput(q: GeneratedQuestion, sectionId: string, from: number, to: number) {
  const page = Math.min(to, Math.max(from, q.book_page || from));
  const base = { type: q.type, prompt: q.prompt, explanation: q.explanation || null, points: 1, section_id: sectionId, ref_page: page };
  if (q.type === "mcq") return { ...base, data: { options: q.options, correct: q.correct_options } };
  if (q.type === "true_false") return { ...base, data: { answer: q.true_false_answer } };
  if (q.type === "fill_blank") return { ...base, data: { answers: q.blank_answers } };
  return { ...base, data: { pairs: q.pairs } };
}

/** POST staff/exam-prep-sections/:id/generate — Claude writes the section's missing questions */
export async function generateSection(user: AuthUser, sectionId: string) {
  assertUuid(sectionId, "section not found");
  const sec = await prisma.examPrepSection.findFirst({ where: { id: sectionId, deletedAt: null } });
  if (!sec) throw Err.notFound("section not found");
  const exam = await examForStaffById(user, sec.examId);
  if (!exam.bookId) throw Err.invalidInput("add the reference book first");
  if (!sec.pageFrom) throw Err.invalidInput("set the section's pages first");
  const book = await prisma.book.findFirst({ where: { id: exam.bookId, deletedAt: null }, select: { title: true, fileUrl: true, createdBy: true } });
  if (!book?.fileUrl) throw Err.invalidInput("upload the book's PDF first");
  // D6: an exam may point at any published book, but only its owner or a catalog manager has the AI read it
  if (!mayWriteQuestionsFrom(user, book)) throw Err.forbidden();
  // A40: Claude reads the PDF itself; an OpenAI-compatible model (e.g. Qwen) gets the pages as text.
  // A52: EXAM_AI_PROVIDER can pick a stronger AI for question writing than for the book reader
  const provider = requireAi("exam"); // a clear 503 when no AI is switched on
  const ai = provider === "anthropic" ? anthropic() : null;
  // one run at a time per section (a double click must not write the questions twice).
  // generated_at = when the running write started; A52: it is moved back when the run ends, so the next
  // "Write with AI" (for the rest of the questions) can start at once — before, the section stayed locked 6 min
  const claimed = await prisma.examPrepSection.updateMany({
    where: { id: sectionId, OR: [{ generatedAt: null }, { generatedAt: { lt: new Date(Date.now() - RUN_LOCK_MS) } }] },
    data: { generatedAt: now() },
  });
  if (!claimed.count) throw Err.conflict("ai_running", "The AI is writing this section's questions right now — wait a minute, then try again.");
  try {
    return await runSection(provider, ai, sec, exam.id, book.title, book.fileUrl);
  } catch (e) {
    // a failed run frees the section so it can be tried again at once
    await prisma.examPrepSection.update({ where: { id: sectionId }, data: { generatedAt: null } }).catch(() => undefined);
    throw e;
  }
}

/** A52: a run counts as "running" this long (longer than the 300 s server limit) */
const RUN_LOCK_MS = 6 * 60_000;
/** A52: the lock time of a finished run: in the past, so the section is free again */
const finishedLock = () => new Date(Date.now() - RUN_LOCK_MS - 1000);

type SectionRow = NonNullable<Awaited<ReturnType<typeof prisma.examPrepSection.findFirst>>>;

async function runSection(provider: AiProvider, ai: Anthropic | null, sec: SectionRow, examId: string, bookTitle: string, fileUrl: string) {
  const sectionId = sec.id;
  const pageFrom = sec.pageFrom!;

  const have = await prisma.examPrepQuestion.count({ where: { sectionId, deletedAt: null } });
  const want = Math.min(MAX_PER_RUN, Math.max(1, sec.questionCount - have));
  const kinds = sec.questionTypes.filter((t) => (QUESTION_TYPES as readonly string[]).includes(t));
  const to = sec.pageTo ?? pageFrom;
  const pdf = provider === "anthropic" ? await sectionPdf(fileUrl, pageFrom, to) : null;
  const pageText = pdf ? null : await pdfPageTexts(fileUrl, pageFrom, to);
  const lastPage = pdf?.last ?? pageText!.last;
  const existing = await prisma.examPrepQuestion.findMany({ where: { sectionId, deletedAt: null }, select: { prompt: true }, take: 60 });

  const system = [
    "You write practice-exam questions for students of Laambad, an e-learning platform in Somalia, from the pages of a book.",
    "Write every question, option, answer and explanation in the same language as the book pages.",
    "Base each question only on what these pages say, and give the book page it comes from. Test understanding of the important ideas, not trivia such as page headers.",
    "Each answer must be clearly right according to the pages, and every wrong option clearly wrong. Explanations are one or two short sentences that say why the answer is right.",
  ].join(" ");
  const instructions = [
    pdf
      ? `Book: "${bookTitle}". Section: "${sec.title}". The attached PDF is book pages ${pageFrom}–${lastPage}: its first page is book page ${pageFrom}.`
      : `Book: "${bookTitle}". Section: "${sec.title}". Book pages ${pageFrom}–${lastPage} are below as text; each page starts with "--- Page N ---" (N = the book page).`,
    `Write ${want} questions, mixing these kinds: ${kinds.join(", ")}.`,
    "Rules per kind:",
    ...kinds.map((k) => `- ${KIND_RULES[k]}`),
    'Fields a kind does not use stay empty ([] or false). "book_page" is the book page number (not the PDF page).',
    existing.length ? `Do not repeat these existing questions:\n${existing.map((e) => `- ${e.prompt.slice(0, 160)}`).join("\n")}` : "",
  ]
    .filter(Boolean)
    .join("\n");

  let parsed: z.infer<typeof Generated>;
  if (!pdf) {
    // A40: the OpenAI-compatible model reads the pages' text
    if (pageText!.chars < 40) {
      throw new ApiError(422, "no_text", "These pages have no text (a scanned book) — this AI cannot read them. Upload a PDF with text, or write the questions by hand.");
    }
    const user = `${instructions}\n\nAnswer with ONE JSON object: {"questions": [ ... ]}. Every question has ALL these fields: ${FIELD_HELP}\n\n${pagesForPrompt(pageText!.pages)}`;
    // A52: keep every complete question; when none came back readable, ask once more (stricter), then give up
    let got: GeneratedQuestion[] = [];
    for (let attempt = 0; attempt < 2 && !got.length; attempt++) {
      try {
        const obj = await aiJson({
          system:
            attempt === 0
              ? system
              : `${system} Reply with valid JSON only — no text before or after it, no comments, double quotes everywhere.`,
          user,
          maxTokens: 8000,
          purpose: "exam",
        });
        got = validQuestions(obj);
        if (!got.length) console.error(`[exam-ai] attempt ${attempt + 1}: no complete question in the answer`);
      } catch (e) {
        if (!(e instanceof ApiError) || e.code !== "ai_bad_output") throw e;
        console.error(`[exam-ai] attempt ${attempt + 1}: answer not readable`);
      }
    }
    if (!got.length) throw new ApiError(502, "ai_bad_output", "The AI answer could not be read twice — try again, or choose fewer questions for this section.");
    parsed = { questions: got };
  } else {
    const doc = { type: "document" as const, source: { type: "base64" as const, media_type: "application/pdf" as const, data: pdf.base64 } };
    const textOf = (content: { type: string; text?: string }[]) => content.map((b) => (b.type === "text" ? b.text ?? "" : "")).join("");
    type Answer = { stop: string | null; text: string };
    /**
     * A39: three ways to ask, simplest last. A 400 (the API refusing the request's shape, e.g. an option this
     * account or SDK does not accept) moves on to the next way instead of failing the whole run. All streamed
     * (recommended for long answers) and collected into one message.
     */
    const attempts: { name: string; run: () => Promise<Answer> }[] = [
      {
        name: "structured + refusal fallback",
        run: async () => {
          const m = await ai!.beta.messages
            .stream({
              model: MODEL,
              max_tokens: 16000,
              betas: ["server-side-fallback-2026-07-01"],
              fallbacks: "default",
              output_config: { effort: "medium", format: { type: "json_schema", schema: SCHEMA } },
              system,
              messages: [{ role: "user", content: [doc, { type: "text", text: instructions }] }],
            })
            .finalMessage();
          return { stop: m.stop_reason, text: textOf(m.content) };
        },
      },
      {
        name: "structured",
        run: async () => {
          const m = await ai!.messages
            .stream({
              model: MODEL,
              max_tokens: 16000,
              output_config: { effort: "medium", format: { type: "json_schema", schema: SCHEMA } },
              system,
              messages: [{ role: "user", content: [doc, { type: "text", text: instructions }] }],
            })
            .finalMessage();
          return { stop: m.stop_reason, text: textOf(m.content) };
        },
      },
      {
        name: "plain JSON",
        run: async () => {
          const m = await ai!.messages
            .stream({
              model: MODEL,
              max_tokens: 16000,
              output_config: { effort: "medium" },
              system: `${system} Answer with one JSON object only (no other text), matching this JSON schema: ${JSON.stringify(SCHEMA)}`,
              messages: [{ role: "user", content: [doc, { type: "text", text: instructions }] }],
            })
            .finalMessage();
          return { stop: m.stop_reason, text: textOf(m.content) };
        },
      },
    ];
    /** the API's own words, for the server log only (I5) */
    const detail = (e: unknown) => {
      const err = e as { status?: number; error?: { error?: { message?: string } }; message?: string };
      return `${err.status ?? "network"}: ${String(err.error?.error?.message ?? err.message ?? "unknown error").slice(0, 220)}`;
    };
    let answer: Answer | null = null;
    for (const a of attempts) {
      try {
        answer = await a.run();
        break;
      } catch (e) {
        if (e instanceof Anthropic.RateLimitError) throw new ApiError(429, "ai_busy", "The AI is busy — try again in a minute.");
        if (e instanceof Anthropic.AuthenticationError || e instanceof Anthropic.PermissionDeniedError) {
          // I5: the API's words go to the log only
          console.error(`[exam-ai] ${a.name} key refused ${detail(e)}`);
          throw new ApiError(503, "ai_not_configured", "The AI key was refused — check ANTHROPIC_API_KEY on Vercel.");
        }
        console.error(`[exam-ai] ${a.name} failed ${detail(e)}`);
        if (e instanceof Anthropic.BadRequestError) continue; // try the next, simpler way
        if (e instanceof Anthropic.APIError) throw new ApiError(502, "ai_failed", "The AI could not write the questions. Try again in a moment.");
        throw e;
      }
    }
    if (!answer) throw new ApiError(502, "ai_failed", "The AI could not write the questions. Try again in a moment.");
    if (answer.stop === "refusal") {
      throw new ApiError(422, "ai_refused", "The AI declined these pages — write the questions by hand.");
    }
    try {
      // plain-JSON answers may come in a ```json block: take the outer object
      // A52: tolerant reading (repairs a cut-off answer) and keep every complete question
      const got = validQuestions(parseJsonLoose(answer.text));
      if (!got.length) throw new Error("no complete question");
      parsed = { questions: got };
    } catch {
      throw new ApiError(502, "ai_bad_output", answer.stop === "max_tokens" ? "The answer was too long — lower the number of questions." : "The AI answer could not be read — try again.");
    }

  }
  // save the questions that pass the same checks as hand-written ones
  const last = await prisma.examPrepQuestion.aggregate({ where: { examId, deletedAt: null }, _max: { sortOrder: true } });
  let order = last._max.sortOrder ?? 0;
  let created = 0;
  let skipped = 0;
  const t = now();
  for (const g of parsed.questions.slice(0, want)) {
    let q: ReturnType<typeof checkQuestion>;
    try {
      q = checkQuestion(toInput(g, sectionId, pageFrom, lastPage));
    } catch {
      skipped++;
      continue;
    }
    order += 1;
    await prisma.examPrepQuestion.create({
      data: { id: newId(), examId, ...q, data: q.data as object, sortOrder: order, createdAt: t },
    });
    created++;
  }
  // A52: the run is over: free the section at once (the next run writes the rest)
  await prisma.examPrepSection.update({ where: { id: sectionId }, data: { generatedAt: finishedLock() } });
  await prisma.examPrep.update({ where: { id: examId }, data: { updatedAt: now() } });
  return { ok: true, created, skipped, requested: want };
}
