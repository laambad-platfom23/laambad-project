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
import { aiJson, requireAi, type AiProvider } from "@/server/ai/provider";
import { pagesForPrompt, pdfPageTexts } from "@/server/ai/pdf-text";
import { readBookPdf } from "@/server/services/books";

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

/** A40: fill the fields a model left out (so a good question is not lost over an empty list) */
function normalizeGenerated(raw: unknown) {
  const list = Array.isArray((raw as { questions?: unknown })?.questions) ? (raw as { questions: Record<string, unknown>[] }).questions : [];
  return {
    questions: list.map((q) => ({
      type: String(q?.type ?? "").toLowerCase().replace(/[^a-z_]/g, ""),
      prompt: String(q?.prompt ?? q?.question ?? ""),
      book_page: Math.round(Number(q?.book_page ?? q?.page ?? 0)) || 0,
      explanation: String(q?.explanation ?? ""),
      options: Array.isArray(q?.options) ? (q.options as unknown[]).map(String) : [],
      correct_options: Array.isArray(q?.correct_options) ? (q.correct_options as unknown[]).map((x) => Math.round(Number(x))).filter((x) => Number.isFinite(x)) : [],
      true_false_answer: q?.true_false_answer === true || q?.true_false_answer === "true",
      blank_answers: Array.isArray(q?.blank_answers) ? (q.blank_answers as unknown[]).map((b) => (Array.isArray(b) ? b.map(String) : [String(b)])) : [],
      pairs: Array.isArray(q?.pairs) ? (q.pairs as { left?: unknown; right?: unknown }[]).map((p) => ({ left: String(p?.left ?? ""), right: String(p?.right ?? "") })) : [],
    })),
  };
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
  const book = await prisma.book.findFirst({ where: { id: exam.bookId, deletedAt: null }, select: { title: true, fileUrl: true } });
  if (!book?.fileUrl) throw Err.invalidInput("upload the book's PDF first");
  // A40: Claude reads the PDF itself; an OpenAI-compatible model (e.g. Qwen) gets the pages as text
  const provider = requireAi(); // a clear 503 when no AI is switched on
  const ai = provider === "anthropic" ? anthropic() : null;
  // one run at a time per section (a double click must not write the questions twice)
  const claimed = await prisma.examPrepSection.updateMany({
    where: { id: sectionId, OR: [{ generatedAt: null }, { generatedAt: { lt: new Date(Date.now() - 6 * 60_000) } }] },
    data: { generatedAt: now() },
  });
  if (!claimed.count) throw Err.conflict("ai_running", "Questions for this section were just written — wait a moment, then try again.");
  try {
    return await runSection(provider, ai, sec, exam.id, book.title, book.fileUrl);
  } catch (e) {
    // a failed run frees the section so it can be tried again at once
    await prisma.examPrepSection.update({ where: { id: sectionId }, data: { generatedAt: null } }).catch(() => undefined);
    throw e;
  }
}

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
    const obj = await aiJson({
      system,
      user: `${instructions}\n\nAnswer with ONE JSON object: {"questions": [ ... ]}. Every question has ALL these fields: ${FIELD_HELP}\n\n${pagesForPrompt(pageText!.pages)}`,
      maxTokens: 6000,
    });
    try {
      parsed = Generated.parse(normalizeGenerated(obj));
    } catch {
      throw new ApiError(502, "ai_bad_output", "The AI answer could not be read — try again.");
    }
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
    /** the API's own words, for the staff toast and the log (never contains the key) */
    const detail = (e: unknown) => {
      const err = e as { status?: number; error?: { error?: { message?: string } }; message?: string };
      return `${err.status ?? "network"}: ${String(err.error?.error?.message ?? err.message ?? "unknown error").slice(0, 220)}`;
    };
    let answer: Answer | null = null;
    let lastError: unknown = null;
    for (const a of attempts) {
      try {
        answer = await a.run();
        break;
      } catch (e) {
        lastError = e;
        if (e instanceof Anthropic.RateLimitError) throw new ApiError(429, "ai_busy", "The AI is busy — try again in a minute.");
        if (e instanceof Anthropic.AuthenticationError || e instanceof Anthropic.PermissionDeniedError) {
          throw new ApiError(503, "ai_not_configured", `The AI key was refused (${detail(e)}) — check ANTHROPIC_API_KEY on Vercel.`);
        }
        console.error(`[exam-ai] ${a.name} failed ${detail(e)}`);
        if (e instanceof Anthropic.BadRequestError) continue; // try the next, simpler way
        if (e instanceof Anthropic.APIError) throw new ApiError(502, "ai_failed", `The AI could not write the questions (${detail(e)}). Try again in a moment.`);
        throw e;
      }
    }
    if (!answer) throw new ApiError(502, "ai_failed", `The AI could not write the questions (${detail(lastError)}).`);
    if (answer.stop === "refusal") {
      throw new ApiError(422, "ai_refused", "The AI declined these pages — write the questions by hand.");
    }
    try {
      // plain-JSON answers may come in a ```json block: take the outer object
      const raw = answer.text.trim();
      const json = raw.startsWith("{") ? raw : raw.slice(raw.indexOf("{"), raw.lastIndexOf("}") + 1);
      parsed = Generated.parse(JSON.parse(json));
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
  await prisma.examPrepSection.update({ where: { id: sectionId }, data: { generatedAt: now() } });
  await prisma.examPrep.update({ where: { id: examId }, data: { updatedAt: now() } });
  return { ok: true, created, skipped, requested: want };
}
