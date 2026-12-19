import { createHash } from "node:crypto";
import { mkdir, writeFile } from "node:fs/promises";
import path from "node:path";
import { PrismaClient } from "@prisma/client";
import { PDFDocument, StandardFonts } from "pdf-lib";
import { describe, expect, it, vi } from "vitest";
import { prisma, newId } from "@/lib/db";
import { ASK_PER_HOUR, READ_ALOUD_CHARS_PER_HOUR, READ_ALOUD_MIN_CHARGE, limitAsk, limitReadAloud } from "@/server/services/ai-study";
import { installAiStub } from "./harness/ai-stub";
import { api, json } from "./harness/api";
import { createCourse, createUser, type RoleSlug, type TestUser } from "./harness/fixtures";
import { tokensFor } from "./harness/tokens";

const ai = installAiStub();

const PAGE_1 = "The heart pumps blood through the body. Arteries carry blood away from the heart.";
const PAGE_2 = "Plants make food from sunlight. This process is called photosynthesis.";
/** page 4: a link and a word broken at the end of a line, as real book pages have */
const PAGE_4 = ["See https://example.com/notes.html for more. The sun gives the ener-", "gy that plants need to grow."];

/** A real PDF on the local book store: pages 1, 2 and 4 hold text, page 3 is blank (a picture page). */
async function bookPdf() {
  const doc = await PDFDocument.create();
  const font = await doc.embedFont(StandardFonts.Helvetica);
  for (const text of [PAGE_1, PAGE_2]) doc.addPage([600, 400]).drawText(text, { x: 20, y: 350, size: 10, font });
  doc.addPage([600, 400]);
  const p4 = doc.addPage([600, 400]);
  PAGE_4.forEach((line, i) => p4.drawText(line, { x: 20, y: 350 - i * 14, size: 10, font }));
  const bytes = await doc.save();
  const name = `${createHash("sha256").update(bytes).digest("hex")}.pdf`;
  const dir = path.join(process.cwd(), ".private-uploads", "books");
  await mkdir(dir, { recursive: true });
  await writeFile(path.join(dir, name), bytes);
  return `local:${name}`;
}

async function createBook(opts: { owner: { id: string }; status?: string }) {
  return prisma.book.create({
    data: { id: newId(), title: "Biology", slug: `book-${newId()}`, fileUrl: await bookPdf(), isFree: true, status: opts.status ?? "published", createdBy: opts.owner.id },
  });
}

async function signedIn(role: RoleSlug) {
  const user = await createUser({ role });
  return { user, token: (await tokensFor(user)).accessToken };
}

const ask = (token: string, bookId: string, page = 1) => api("POST", `v1/books/${bookId}/ai`, { token, body: { page } });
const readAloud = (token: string, bookId: string, body: Record<string, unknown>) => api("POST", `v1/books/${bookId}/tts`, { token, body });

describe("C4: Ask is limited to 40 an hour per user, in the shared limiter", () => {
  it("the 41st Ask in an hour is refused with 429, counted across two server instances", async () => {
    const book = await createBook({ owner: await createUser({ role: "instructor" }) });
    const { user, token } = await signedIn("user");
    const second = new PrismaClient({ datasourceUrl: process.env.DATABASE_URL });
    try {
      // half the hour's Asks counted by another server instance (its own Prisma client)
      expect(ASK_PER_HOUR).toBe(40);
      for (let i = 0; i < 20; i++) await limitAsk(user.id, { db: second });

      for (let i = 0; i < 20; i++) expect((await ask(token, book.id)).status).toBe(200);
      const res = await ask(token, book.id);

      expect(res.status).toBe(429);
      expect((await json<{ error: { code: string } }>(res)).error.code).toBe("too_many_requests");
    } finally {
      await second.$disconnect();
    }
  });
});

describe("C4: read-aloud reads only the book's own page", () => {
  it("reads a sentence that is on the given page (spacing does not matter)", async () => {
    const book = await createBook({ owner: await createUser({ role: "instructor" }) });
    const { token } = await signedIn("user");

    const res = await readAloud(token, book.id, { page: 1, text: "Arteries carry   blood\naway from the heart." });

    expect(res.status).toBe(200);
    expect(res.headers.get("content-type")).toBe("audio/mpeg");
    expect(ai.ttsCalls).toBe(1);
  });

  it("reads the pieces the reader cuts around links and words broken at a line end", async () => {
    const book = await createBook({ owner: await createUser({ role: "instructor" }) });
    const { token } = await signedIn("user");

    // the reader cuts sentences at every ".", so a link is split, and a long sentence may be cut inside "ener-gy"
    for (const text of ["com/notes.", "html for more.", "The sun gives the ener-", "gy that plants need to grow.", "The sun gives the energy that plants need to grow."]) {
      const res = await readAloud(token, book.id, { page: 4, text });
      expect(res.status, text).toBe(200);
    }
  });

  it("refuses text that is not on the given page with 422, without calling the voice service", async () => {
    const book = await createBook({ owner: await createUser({ role: "instructor" }) });
    const { token } = await signedIn("user");

    for (const body of [
      { page: 1, text: "Buy cheap watches at example.com today." },
      { page: 2, text: "Arteries carry blood away from the heart." }, // on page 1, not page 2
      { page: 3, text: "Arteries carry blood away from the heart." }, // a picture page
      { text: "Arteries carry blood away from the heart." }, // no page
    ]) {
      const res = await readAloud(token, book.id, body);
      expect(res.status, JSON.stringify(body)).toBe(422);
    }
    expect(ai.ttsCalls).toBe(0);
  });
});

describe("C4: read-aloud has a character budget of 20,000 an hour per user", () => {
  const sentence = "Plants make food from sunlight."; // 31 characters: charged as the minimum (50)

  it("reads within the budget and refuses with 429 once the hour's characters are spent, across instances", async () => {
    expect(READ_ALOUD_CHARS_PER_HOUR).toBe(20_000);
    const book = await createBook({ owner: await createUser({ role: "instructor" }) });
    const { user, token } = await signedIn("user");
    const second = new PrismaClient({ datasourceUrl: process.env.DATABASE_URL });
    try {
      // another server instance already used all but one request's worth of this user's hour
      await limitReadAloud(user.id, READ_ALOUD_CHARS_PER_HOUR - READ_ALOUD_MIN_CHARGE, { db: second });

      expect((await readAloud(token, book.id, { page: 2, text: sentence })).status).toBe(200);
      const res = await readAloud(token, book.id, { page: 2, text: sentence });

      expect(res.status).toBe(429);
      expect((await json<{ error: { code: string } }>(res)).error.code).toBe("too_many_requests");
      expect(ai.ttsCalls).toBe(1);
    } finally {
      await second.$disconnect();
    }
  });

  it("text that is refused (not on the page) uses the budget too, so it cannot make the server read PDFs for free", async () => {
    const book = await createBook({ owner: await createUser({ role: "instructor" }) });
    const { user, token } = await signedIn("user");
    await limitReadAloud(user.id, READ_ALOUD_CHARS_PER_HOUR - READ_ALOUD_MIN_CHARGE);

    expect((await readAloud(token, book.id, { page: 2, text: "x" })).status).toBe(422);

    expect((await readAloud(token, book.id, { page: 2, text: sentence })).status).toBe(429);
  });

  it("another user's budget is their own", async () => {
    const book = await createBook({ owner: await createUser({ role: "instructor" }) });
    const spent = await createUser();
    await limitReadAloud(spent.id, READ_ALOUD_CHARS_PER_HOUR);
    const { token } = await signedIn("user");

    expect((await readAloud(token, book.id, { page: 2, text: sentence })).status).toBe(200);
  });
});

const EXAM_ANSWER = JSON.stringify({
  questions: [
    { type: "mcq", prompt: "What pumps blood?", book_page: 1, explanation: "Page 1 says so.", options: ["The heart", "The lungs"], correct_options: [0], true_false_answer: false, blank_answers: [], pairs: [] },
  ],
});
const QUIZ_ANSWER = JSON.stringify({
  questions: [{ type: "single_choice", text: "What pumps blood?", explanation: "Page 1.", page: 1, options: [{ text: "The heart", correct: true }, { text: "The lungs", correct: false }] }],
});

/** An exam prep of `instructor` whose reference book is `book`, with one section on pages 1–2. */
async function examSection(instructor: { id: string }, book: { id: string }) {
  const exam = await prisma.examPrep.create({
    data: { id: newId(), title: "Biology exam", slug: `exam-${newId()}`, instructorId: instructor.id, bookId: book.id },
  });
  return prisma.examPrepSection.create({ data: { id: newId(), examId: exam.id, title: "Body", pageFrom: 1, pageTo: 2, questionCount: 1 } });
}

const generate = (token: string, sectionId: string) => api("POST", `v1/staff/exam-prep-sections/${sectionId}/generate`, { token });

async function tokenOf(user: TestUser) {
  return (await tokensFor(user)).accessToken;
}

describe("D6: AI question writing only from a book the caller owns or manages (catalog)", () => {
  it("an exam owner gets 403 when the reference book is another instructor's, and the AI is not called", async () => {
    const examOwner = await createUser({ role: "instructor" });
    const book = await createBook({ owner: await createUser({ role: "instructor" }) }); // published, not theirs
    const section = await examSection(examOwner, book);
    ai.answer(EXAM_ANSWER);

    const res = await generate(await tokenOf(examOwner), section.id);

    expect(res.status).toBe(403);
    expect(ai.aiCalls).toBe(0);
  });

  it("the book's owner can write questions from it", async () => {
    const owner = await createUser({ role: "instructor" });
    const section = await examSection(owner, await createBook({ owner }));
    ai.answer(EXAM_ANSWER);

    const res = await generate(await tokenOf(owner), section.id);

    expect(res.status).toBe(200);
    expect((await json<{ created: number }>(res)).created).toBe(1);
  });

  it("a catalog holder (editor) can write questions from another instructor's book", async () => {
    const instructor = await createUser({ role: "instructor" });
    const section = await examSection(instructor, await createBook({ owner: await createUser({ role: "instructor" }) }));
    ai.answer(EXAM_ANSWER);

    const res = await generate(await tokenOf(await createUser({ role: "editor" })), section.id);

    expect(res.status).toBe(200);
  });

  it("linking a published book the instructor does not own stays allowed", async () => {
    const instructor = await createUser({ role: "instructor" });
    const exam = await prisma.examPrep.create({ data: { id: newId(), title: "Exam", slug: `exam-${newId()}`, instructorId: instructor.id } });
    const book = await createBook({ owner: await createUser({ role: "instructor" }) });

    const res = await api("PATCH", `v1/staff/exam-preps/${exam.id}`, { token: await tokenOf(instructor), body: { book_id: book.id } });

    expect(res.status).toBe(200);
  });

  it("course quiz \"Write with AI\" from a book: 403 for another instructor's book, allowed for the owner", async () => {
    const instructor = await createUser({ role: "instructor" });
    const course = await createCourse({ owner: instructor });
    const notTheirs = await createBook({ owner: await createUser({ role: "instructor" }) });
    const theirs = await createBook({ owner: instructor });
    ai.answer(QUIZ_ANSWER);
    const token = await tokenOf(instructor);
    const write = (bookId: string) =>
      api("POST", "v1/staff/ai/quiz-questions", { token, body: { course_id: course.id, source: "book", book_id: bookId, page_from: 1, page_to: 2, count: 1 } });

    expect((await write(notTheirs.id)).status).toBe(403);
    expect(ai.aiCalls).toBe(0);
    expect((await write(theirs.id)).status).toBe(200);
  });
});

describe("I5: the AI provider's error text is logged, never shown", () => {
  const SECRET = "org-7781 quota exceeded for key sk-live-abc";

  it.each([500, 429, 401])("Ask: a provider %i answers a fixed message and logs the provider's text", async (status) => {
    const book = await createBook({ owner: await createUser({ role: "instructor" }) });
    const { token } = await signedIn("user");
    ai.fail(status, SECRET);
    const logged = vi.spyOn(console, "error").mockImplementation(() => {});
    try {
      const res = await ask(token, book.id);

      expect(res.status).toBeGreaterThanOrEqual(429);
      expect(await res.text()).not.toContain("org-7781");
      expect(logged.mock.calls.flat().join(" ")).toContain(SECRET);
    } finally {
      logged.mockRestore();
    }
  });

  it("read-aloud: a voice service error answers a fixed message and logs the service's text", async () => {
    const book = await createBook({ owner: await createUser({ role: "instructor" }) });
    const { token } = await signedIn("user");
    ai.fail(500, SECRET);
    const logged = vi.spyOn(console, "error").mockImplementation(() => {});
    try {
      const res = await readAloud(token, book.id, { page: 1, text: "The heart pumps blood through the body." });

      expect(res.status).toBe(502);
      expect(await res.text()).not.toContain("org-7781");
      expect(logged.mock.calls.flat().join(" ")).toContain(SECRET);
    } finally {
      logged.mockRestore();
    }
  });
});
