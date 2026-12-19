/**
 * F8 + G4 + G5 + G6 (Phase 2, P2-7 / P2-9): one pending withdrawal per instructor, one open attempt per
 * (user, quiz), one live certificate per (user, course), one live submission per (assignment, student).
 * The database enforces each with a partial unique index; the code turns the unique error into the answer a
 * second, sequential request would get. The migration's clean-up keeps the row Decision 8 names.
 */
import { readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { Prisma } from "@prisma/client";
import { prisma, newId, isUniqueViolation } from "@/lib/db";
import { api, json } from "./harness/api";
import { createCourse, createEnrollment, createLesson, createUser, type TestUser } from "./harness/fixtures";
import { tokensFor } from "./harness/tokens";

const MIGRATION = path.resolve(__dirname, "../prisma/migrations/20261219160000_f8_g4_g6_one_row_per_thing/migration.sql");
const INDEXES = [
  "instructor_withdrawals_one_pending_per_user",
  "quiz_attempts_one_open_per_user_quiz",
  "certificates_one_live_per_user_course",
  "submissions_one_live_per_assignment_student",
];
const MIN = 60_000;

async function tokenOf(user: TestUser) {
  return (await tokensFor(user)).accessToken;
}

/** An instructor with $100 of completed (Tutor) earnings to withdraw from. */
async function instructorWithBalance() {
  const instructor = await createUser({ role: "instructor" });
  await prisma.instructorEarning.create({
    data: { id: newId(), userId: instructor.id, orderStatus: "completed", grandTotal: 125, instructorAmount: 100, createdAt: new Date() },
  });
  return instructor;
}

const WITHDRAWAL = { amount: 20, method: "evc", account: "615000000", account_name: "Test Instructor" };

/** A published quiz with one question and an enrolled student. */
async function quizWithStudent() {
  const instructor = await createUser({ role: "instructor" });
  const student = await createUser();
  const course = await createCourse({ owner: instructor });
  await createEnrollment({ user: student, course });
  const t = new Date();
  const quiz = await prisma.quiz.create({
    data: { id: newId(), courseId: course.id, title: "Quiz", passPercent: 60, published: true, createdAt: t, updatedAt: t },
  });
  await prisma.quizQuestion.create({
    data: {
      id: newId(),
      quizId: quiz.id,
      type: "single_choice",
      text: "2 + 2 = ?",
      optionsJson: [
        { text: "4", correct: true },
        { text: "5", correct: false },
      ],
      createdAt: t,
      updatedAt: t,
    },
  });
  return { instructor, student, course, quiz };
}

/** A published assignment placed in a section, and an enrolled student. */
async function assignmentWithStudent() {
  const instructor = await createUser({ role: "instructor" });
  const student = await createUser();
  const course = await createCourse({ owner: instructor });
  await createEnrollment({ user: student, course });
  const t = new Date();
  const section = await prisma.section.create({ data: { id: newId(), courseId: course.id, title: "Section 1", createdAt: t, updatedAt: t } });
  const assignment = await prisma.assignment.create({
    data: { id: newId(), courseId: course.id, sectionId: section.id, title: "Essay", published: true, createdAt: t, updatedAt: t },
  });
  return { instructor, student, course, assignment };
}

/** A course with one lesson, and an enrolled student who has completed it (ready for the certificate). */
async function courseReadyForCertificate() {
  const instructor = await createUser({ role: "instructor" });
  const student = await createUser();
  const course = await createCourse({ owner: instructor });
  const enrollment = await createEnrollment({ user: student, course });
  const lesson = await createLesson({ course });
  const t = new Date();
  await prisma.lessonProgress.create({
    data: { id: newId(), enrollmentId: enrollment.id, lessonId: lesson.id, userId: student.id, completed: true, completedPercent: 100, completedAt: t, createdAt: t, updatedAt: t },
  });
  return { instructor, student, course };
}

/**
 * The losing interleaving of two parallel requests, made certain. A test trigger makes the request's INSERT into
 * `table` wait on an advisory lock the test holds; the request has already read "no row". While it waits, the test
 * commits the winner's row (the trigger lets that id through), then lets go: the request's INSERT meets the
 * winner on the unique index.
 */
async function loseRaceTo(table: string, winnerId: string, request: () => Promise<Response>, insertWinner: () => Promise<unknown>) {
  const LOCK = 1_212_121;
  await prisma.$executeRawUnsafe(`
    CREATE OR REPLACE FUNCTION test_wait_for_winner() RETURNS trigger LANGUAGE plpgsql AS $$
    BEGIN
      IF NEW.id <> '${winnerId}'::uuid THEN PERFORM pg_advisory_xact_lock(${LOCK}); END IF;
      RETURN NEW;
    END $$`);
  await prisma.$executeRawUnsafe(`CREATE TRIGGER test_wait_for_winner BEFORE INSERT ON ${table} FOR EACH ROW EXECUTE FUNCTION test_wait_for_winner()`);
  let release!: () => void;
  const released = new Promise<void>((r) => (release = r));
  let holding!: () => void;
  const held = new Promise<void>((r) => (holding = r));
  const lockHolder = prisma.$transaction(
    async (tx) => {
      await tx.$executeRawUnsafe(`SELECT pg_advisory_xact_lock(${LOCK})`);
      holding();
      await released;
    },
    { timeout: 15_000 },
  );
  try {
    await held;
    const pending = request();
    for (let i = 0; ; i++) {
      const [{ n }] = await prisma.$queryRawUnsafe<{ n: number }[]>(
        `SELECT count(*)::int AS n FROM pg_locks WHERE locktype = 'advisory' AND objid = ${LOCK} AND NOT granted`,
      );
      if (n > 0) break;
      if (i > 200) throw new Error(`the request never reached its INSERT into ${table}`);
      await new Promise((r) => setTimeout(r, 25));
    }
    await insertWinner();
    release();
    await lockHolder;
    return await pending;
  } finally {
    release();
    await lockHolder.catch(() => undefined);
    await prisma.$executeRawUnsafe(`DROP TRIGGER IF EXISTS test_wait_for_winner ON ${table}`);
    await prisma.$executeRawUnsafe(`DROP FUNCTION IF EXISTS test_wait_for_winner()`);
  }
}

describe("F8: one pending instructor withdrawal", () => {
  it("two parallel requests → one 201, one 409 withdrawal_pending, one pending row", async () => {
    const instructor = await instructorWithBalance();
    const token = await tokenOf(instructor);
    const res = await Promise.all([1, 2].map(() => api("POST", "v1/my/withdrawals", { token, body: WITHDRAWAL })));
    expect(res.map((r) => r.status).sort()).toEqual([201, 409]);
    const refused = res.find((r) => r.status === 409)!;
    expect(await json(refused)).toMatchObject({ error: { code: "withdrawal_pending" } });
    expect(await prisma.instructorWithdrawal.count({ where: { userId: instructor.id, status: "pending" } })).toBe(1);
  });

  it("the insert's unique error (another request's insert landed after our check) becomes 409 withdrawal_pending", async () => {
    const instructor = await instructorWithBalance();
    const token = await tokenOf(instructor);
    // the losing interleaving, made certain: right before our insert, a test trigger inserts the other request's row
    await prisma.$executeRawUnsafe(`
      CREATE OR REPLACE FUNCTION test_withdrawal_race() RETURNS trigger LANGUAGE plpgsql AS $$
      BEGIN
        IF NEW.note = 'lose the race' THEN
          INSERT INTO instructor_withdrawals (id, user_id, amount, status, created_at, updated_at)
          VALUES (gen_random_uuid(), NEW.user_id, NEW.amount, 'pending', now(), now());
        END IF;
        RETURN NEW;
      END $$`);
    await prisma.$executeRawUnsafe(
      `CREATE TRIGGER test_withdrawal_race BEFORE INSERT ON instructor_withdrawals FOR EACH ROW EXECUTE FUNCTION test_withdrawal_race()`,
    );
    try {
      const res = await api("POST", "v1/my/withdrawals", { token, body: { ...WITHDRAWAL, note: "lose the race" } });
      expect(res.status).toBe(409);
      expect(await json(res)).toMatchObject({ error: { code: "withdrawal_pending" } });
    } finally {
      await prisma.$executeRawUnsafe(`DROP TRIGGER IF EXISTS test_withdrawal_race ON instructor_withdrawals`);
      await prisma.$executeRawUnsafe(`DROP FUNCTION IF EXISTS test_withdrawal_race()`);
    }
    // the refused insert left nothing behind (the trigger's stand-in row went with it)
    expect(await prisma.instructorWithdrawal.count({ where: { userId: instructor.id } })).toBe(0);
  });

  it("a cancelled request leaves room for a new one", async () => {
    const instructor = await instructorWithBalance();
    const token = await tokenOf(instructor);
    const first = await json<{ id: string }>(await api("POST", "v1/my/withdrawals", { token, body: WITHDRAWAL }));
    expect((await api("DELETE", `v1/my/withdrawals/${first.id}`, { token })).status).toBe(200);
    expect((await api("POST", "v1/my/withdrawals", { token, body: WITHDRAWAL })).status).toBe(201);
  });
});

describe("G4: one open attempt per (user, quiz)", () => {
  it("10 parallel starts → all 201 with the same attempt, one open attempt", async () => {
    const { student, quiz } = await quizWithStudent();
    const token = await tokenOf(student);
    const res = await Promise.all(Array.from({ length: 10 }, () => api("POST", `v1/quizzes/${quiz.id}/attempts`, { token })));
    expect(res.map((r) => r.status)).toEqual(Array(10).fill(201));
    const ids = new Set(await Promise.all(res.map(async (r) => (await json<{ attempt_id: string }>(r)).attempt_id)));
    expect(ids.size).toBe(1);
    expect(await prisma.quizAttempt.count({ where: { quizId: quiz.id, userId: student.id, finishedAt: null, deletedAt: null } })).toBe(1);
  });

  it("the database refuses a second open attempt; a finished one may sit beside it", async () => {
    const { student, quiz } = await quizWithStudent();
    const attempt = (finishedAt: Date | null) =>
      prisma.quizAttempt.create({ data: { id: newId(), quizId: quiz.id, userId: student.id, startedAt: new Date(), finishedAt } });
    await attempt(new Date());
    await attempt(null);
    await expect(attempt(null)).rejects.toSatisfy(isUniqueViolation);
  });
});

describe("G5: one live certificate per (user, course)", () => {
  it("10 parallel issues → all 201 with the same certificate, one row", async () => {
    const { student, course } = await courseReadyForCertificate();
    const token = await tokenOf(student);
    const res = await Promise.all(Array.from({ length: 10 }, () => api("POST", `v1/courses/${course.id}/certificate`, { token })));
    expect(res.map((r) => r.status)).toEqual(Array(10).fill(201));
    const ids = new Set(await Promise.all(res.map(async (r) => (await json<{ id: string }>(r)).id)));
    expect(ids.size).toBe(1);
    expect(await prisma.certificate.count({ where: { userId: student.id, courseId: course.id } })).toBe(1);
  });
});

describe("G6: one live submission per (assignment, student)", () => {
  it("10 parallel submits → all 201, one submission", async () => {
    const { student, assignment } = await assignmentWithStudent();
    const token = await tokenOf(student);
    const res = await Promise.all(
      Array.from({ length: 10 }, (_, i) => api("POST", `v1/assignments/${assignment.id}/submissions`, { token, body: { body: `answer ${i}` } })),
    );
    expect(res.map((r) => r.status)).toEqual(Array(10).fill(201));
    const rows = await prisma.submission.findMany({ where: { assignmentId: assignment.id, studentId: student.id } });
    expect(rows).toHaveLength(1);
    expect(rows[0].body).toMatch(/^answer \d$/);
  });
});

describe("a request that loses the race returns the winner's row (the unique error is caught)", () => {
  it("quiz start resumes the attempt a parallel start opened", async () => {
    const { student, quiz } = await quizWithStudent();
    const token = await tokenOf(student);
    const winner = newId();
    const res = await loseRaceTo(
      "quiz_attempts",
      winner,
      () => api("POST", `v1/quizzes/${quiz.id}/attempts`, { token }),
      () => prisma.quizAttempt.create({ data: { id: winner, quizId: quiz.id, userId: student.id, startedAt: new Date(), attemptStatus: "attempt_started" } }),
    );
    expect(res.status).toBe(201);
    expect((await json<{ attempt_id: string }>(res)).attempt_id).toBe(winner);
    expect(await prisma.quizAttempt.count({ where: { quizId: quiz.id, userId: student.id } })).toBe(1);
  });

  it("certificate issue returns the certificate a parallel issue made", async () => {
    const { student, course } = await courseReadyForCertificate();
    const token = await tokenOf(student);
    const winner = newId();
    const res = await loseRaceTo(
      "certificates",
      winner,
      () => api("POST", `v1/courses/${course.id}/certificate`, { token }),
      () => prisma.certificate.create({ data: { id: winner, userId: student.id, courseId: course.id, verificationId: winner.slice(0, 16), issuedAt: new Date() } }),
    );
    expect(res.status).toBe(201);
    expect((await json<{ id: string }>(res)).id).toBe(winner);
    expect(await prisma.certificate.count({ where: { userId: student.id, courseId: course.id } })).toBe(1);
  });

  it("submit keeps the submission a parallel submit made", async () => {
    const { student, assignment } = await assignmentWithStudent();
    const token = await tokenOf(student);
    const winner = newId();
    const res = await loseRaceTo(
      "submissions",
      winner,
      () => api("POST", `v1/assignments/${assignment.id}/submissions`, { token, body: { body: "late answer" } }),
      () => prisma.submission.create({ data: { id: winner, assignmentId: assignment.id, studentId: student.id, submittedAt: new Date(), body: "first answer" } }),
    );
    expect(res.status).toBe(201);
    const rows = await prisma.submission.findMany({ where: { assignmentId: assignment.id, studentId: student.id } });
    expect(rows.map((r) => [r.id, r.body])).toEqual([[winner, "first answer"]]);
  });
});

// ───────────────────────── the migration's clean-up (Decision 8) ─────────────────────────

/** The migration's statements, one by one (it is plain SQL: no functions, no `;` inside a statement). */
function migrationStatements() {
  return readFileSync(MIGRATION, "utf8")
    .split("\n")
    .filter((l) => !l.trim().startsWith("--"))
    .join("\n")
    .split(/;\s*(?:\n|$)/)
    .map((s) => s.trim())
    .filter(Boolean);
}

class Rollback extends Error {}

/**
 * Runs `load` and the migration on a database without the new indexes, then `check`, all in one transaction
 * that is rolled back, so the test database keeps its indexes.
 */
async function migrateWithDuplicates(load: (tx: Prisma.TransactionClient) => Promise<void>, check: (tx: Prisma.TransactionClient) => Promise<void>) {
  await prisma
    .$transaction(
      async (tx) => {
        for (const name of INDEXES) await tx.$executeRawUnsafe(`DROP INDEX public.${name}`);
        await load(tx);
        for (const sql of migrationStatements()) await tx.$executeRawUnsafe(sql);
        await check(tx);
        throw new Rollback();
      },
      { timeout: 20_000 },
    )
    .catch((e) => {
      if (!(e instanceof Rollback)) throw e;
    });
}

describe("the migration keeps the row Decision 8 names and only soft-deletes", () => {
  it("open attempts: the newest stays open, the others are closed as timed out; finished and deleted rows untouched", async () => {
    const { student, quiz } = await quizWithStudent();
    const other = await createUser();
    await createEnrollment({ user: other, course: { id: quiz.courseId } });
    const t = Date.now();
    const ids = { oldest: newId(), middle: newId(), newest: newId(), finished: newId(), deleted: newId(), otherUser: newId() };
    await migrateWithDuplicates(
      async (tx) => {
        const row = (id: string, ago: number, extra: Partial<Prisma.QuizAttemptUncheckedCreateInput> = {}) =>
          tx.quizAttempt.create({ data: { id, quizId: quiz.id, userId: student.id, startedAt: new Date(t - ago), attemptStatus: "attempt_started", ...extra } });
        await row(ids.oldest, 30 * MIN);
        await row(ids.middle, 20 * MIN);
        await row(ids.newest, 10 * MIN);
        await row(ids.finished, 40 * MIN, { finishedAt: new Date(t - 35 * MIN), attemptStatus: "attempt_ended", passed: true, result: "pass" });
        await row(ids.deleted, 5 * MIN, { deletedAt: new Date(t - MIN) });
        await row(ids.otherUser, 50 * MIN, { userId: other.id });
      },
      async (tx) => {
        const rows = new Map((await tx.quizAttempt.findMany({ where: { quizId: quiz.id } })).map((r) => [r.id, r]));
        expect(rows.size).toBe(6);
        expect(rows.get(ids.newest)).toMatchObject({ finishedAt: null, deletedAt: null, attemptStatus: "attempt_started" });
        for (const id of [ids.oldest, ids.middle]) {
          expect(rows.get(id)).toMatchObject({ attemptStatus: "attempt_timeout", result: "fail", passed: false, deletedAt: null });
          expect(rows.get(id)!.finishedAt).toBeInstanceOf(Date);
        }
        expect(rows.get(ids.finished)).toMatchObject({ attemptStatus: "attempt_ended", passed: true, result: "pass" });
        expect(rows.get(ids.deleted)).toMatchObject({ finishedAt: null, attemptStatus: "attempt_started" });
        expect(rows.get(ids.otherUser)).toMatchObject({ finishedAt: null, deletedAt: null });
      },
    );
  });

  it("certificates: the oldest stays, the others get deleted_at; nothing is hard-deleted", async () => {
    const instructor = await createUser({ role: "instructor" });
    const student = await createUser();
    const course = await createCourse({ owner: instructor });
    const t = Date.now();
    const ids = { oldest: newId(), newer: newId(), newest: newId(), alreadyDeleted: newId() };
    const deletedAt = new Date(t - 365 * 24 * 60 * MIN);
    await migrateWithDuplicates(
      async (tx) => {
        const row = (id: string, ago: number, extra: Partial<Prisma.CertificateUncheckedCreateInput> = {}) =>
          tx.certificate.create({ data: { id, userId: student.id, courseId: course.id, verificationId: id.slice(0, 16), issuedAt: new Date(t - ago), ...extra } });
        await row(ids.newer, 20 * MIN);
        await row(ids.oldest, 30 * MIN);
        await row(ids.newest, 10 * MIN);
        await row(ids.alreadyDeleted, 60 * MIN, { deletedAt });
      },
      async (tx) => {
        const rows = new Map((await tx.certificate.findMany({ where: { courseId: course.id } })).map((r) => [r.id, r]));
        expect(rows.size).toBe(4);
        expect(rows.get(ids.oldest)!.deletedAt).toBeNull();
        expect(rows.get(ids.newer)!.deletedAt).toBeInstanceOf(Date);
        expect(rows.get(ids.newest)!.deletedAt).toBeInstanceOf(Date);
        expect(rows.get(ids.alreadyDeleted)!.deletedAt).toEqual(deletedAt);
      },
    );
  });

  it("submissions: the graded one stays even when older (the newest graded of several); without a graded one the newest stays", async () => {
    const { student, assignment } = await assignmentWithStudent();
    const second = await createUser();
    const t = Date.now();
    const graded = { older: newId(), olderGraded: newId(), gradedOne: newId(), newest: newId() };
    const ungraded = { older: newId(), newest: newId() };
    await migrateWithDuplicates(
      async (tx) => {
        const row = (id: string, studentId: string, ago: number, extra: Partial<Prisma.SubmissionUncheckedCreateInput> = {}) =>
          tx.submission.create({ data: { id, assignmentId: assignment.id, studentId, submittedAt: new Date(t - ago), body: id, ...extra } });
        await row(graded.older, student.id, 30 * MIN);
        await row(graded.olderGraded, student.id, 40 * MIN, { grade: 50, gradedAt: new Date(t - 35 * MIN) });
        await row(graded.gradedOne, student.id, 20 * MIN, { grade: 80, gradedAt: new Date(t - 15 * MIN) });
        await row(graded.newest, student.id, 10 * MIN);
        await row(ungraded.older, second.id, 30 * MIN);
        await row(ungraded.newest, second.id, 10 * MIN);
      },
      async (tx) => {
        const rows = new Map((await tx.submission.findMany({ where: { assignmentId: assignment.id } })).map((r) => [r.id, r]));
        expect(rows.size).toBe(6);
        expect(rows.get(graded.gradedOne)!.deletedAt).toBeNull();
        expect(rows.get(graded.olderGraded)!.deletedAt).toBeInstanceOf(Date);
        expect(rows.get(graded.older)!.deletedAt).toBeInstanceOf(Date);
        expect(rows.get(graded.newest)!.deletedAt).toBeInstanceOf(Date);
        expect(rows.get(ungraded.newest)!.deletedAt).toBeNull();
        expect(rows.get(ungraded.older)!.deletedAt).toBeInstanceOf(Date);
      },
    );
  });

  it("two pending withdrawals for one user stop the migration (an admin resolves them first)", async () => {
    const instructor = await createUser({ role: "instructor" });
    const run = migrateWithDuplicates(
      async (tx) => {
        for (let i = 0; i < 2; i++) {
          await tx.instructorWithdrawal.create({ data: { id: newId(), userId: instructor.id, amount: 10, status: "pending" } });
        }
      },
      async () => undefined,
    );
    await expect(run).rejects.toThrow(/Code: `23505`[\s\S]*Key \(user_id\)=\(.*\) is duplicated/);
    // rolled back: the index is still there
    const [{ n }] = await prisma.$queryRaw<{ n: number }[]>`
      SELECT count(*)::int AS n FROM pg_indexes WHERE schemaname = 'public' AND indexname = ANY(${INDEXES})`;
    expect(n).toBe(4);
  });
});
