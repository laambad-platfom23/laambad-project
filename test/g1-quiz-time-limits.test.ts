import { describe, expect, it } from "vitest";
import { api, json } from "./harness/api";
import { prisma, newId } from "@/lib/db";
import { createCourse, createEnrollment, createUser } from "./harness/fixtures";
import { tokensFor } from "./harness/tokens";
import { requirements } from "@/server/services/certificate-rules";
import { closeExpiredQuizAttempts } from "@/server/services/quiz-taking";

const MIN = 60_000;

/** A published 10-minute quiz with one single-choice question (option "0" is right), and an enrolled student. */
async function timedQuiz(opts: { timeLimitSecs?: number } = {}) {
  const instructor = await createUser({ role: "instructor" });
  const student = await createUser();
  const course = await createCourse({ owner: instructor });
  await createEnrollment({ user: student, course });
  const t = new Date();
  const quiz = await prisma.quiz.create({
    data: {
      id: newId(),
      courseId: course.id,
      title: "Timed quiz",
      timeLimitSecs: BigInt(opts.timeLimitSecs ?? 600),
      passPercent: 60,
      published: true,
      createdAt: t,
      updatedAt: t,
    },
  });
  const question = await prisma.quizQuestion.create({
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
  const { accessToken } = await tokensFor(student);
  return { student, course, quiz, question, token: accessToken };
}

async function startQuiz(quizId: string, token: string) {
  const res = await api("POST", `v1/quizzes/${quizId}/attempts`, { token });
  expect(res.status).toBe(201);
  return json<{ attempt_id: string }>(res);
}

/** The attempt started `ms` ago (fixtures move the clock instead of sleeping). */
async function backdateQuizAttempt(attemptId: string, ms: number) {
  await prisma.quizAttempt.update({ where: { id: attemptId }, data: { startedAt: new Date(Date.now() - ms) } });
}

async function submitRightAnswer(attemptId: string, questionId: string, token: string) {
  return api("POST", `v1/attempts/${attemptId}/submit`, { token, body: { answers: [{ question_id: questionId, keys: ["0"] }] } });
}

describe("G1: quiz time limits are enforced by the server", () => {
  it("a quiz submitted 5 minutes after a 10-minute limit is stored as timed out: score kept, not passed, no certificate", async () => {
    const { student, course, quiz, question, token } = await timedQuiz();
    const { attempt_id } = await startQuiz(quiz.id, token);
    await backdateQuizAttempt(attempt_id, 15 * MIN);

    const res = await submitRightAnswer(attempt_id, question.id, token);

    expect(res.status).toBe(200);
    const body = await json<{ passed: boolean; percent: number; timed_out: boolean; certificate_id: string | null }>(res);
    expect(body).toMatchObject({ passed: false, percent: 100, timed_out: true, certificate_id: null });
    const row = await prisma.quizAttempt.findUniqueOrThrow({ where: { id: attempt_id } });
    expect(row).toMatchObject({ attemptStatus: "attempt_timeout", result: "fail", passed: false });
    expect(Number(row.percent)).toBe(100);
    expect(row.finishedAt).not.toBeNull();
    expect((await requirements(student.id, course.id)).quizzes.left.map((q) => q.id)).toEqual([quiz.id]);
    expect(await prisma.certificate.count({ where: { userId: student.id } })).toBe(0);
  });

  it("a quiz submitted inside the limit is scored and passed normally", async () => {
    const { student, course, quiz, question, token } = await timedQuiz();
    const { attempt_id } = await startQuiz(quiz.id, token);
    await backdateQuizAttempt(attempt_id, 5 * MIN);

    const res = await submitRightAnswer(attempt_id, question.id, token);

    expect(res.status).toBe(200);
    expect(await json(res)).toMatchObject({ passed: true, percent: 100, timed_out: false });
    const row = await prisma.quizAttempt.findUniqueOrThrow({ where: { id: attempt_id } });
    expect(row).toMatchObject({ attemptStatus: "attempt_ended", result: "pass", passed: true });
    expect((await requirements(student.id, course.id)).quizzes.left).toEqual([]);
  });

  it("a quiz submitted inside the 60-second grace after the limit still passes", async () => {
    const { quiz, question, token } = await timedQuiz();
    const { attempt_id } = await startQuiz(quiz.id, token);
    await backdateQuizAttempt(attempt_id, 10 * MIN + 30_000);

    const res = await submitRightAnswer(attempt_id, question.id, token);

    expect(res.status).toBe(200);
    expect(await json(res)).toMatchObject({ passed: true, timed_out: false });
  });

  it("the result of a timed-out attempt says the time ran out when opened again", async () => {
    const { quiz, question, token } = await timedQuiz();
    const { attempt_id } = await startQuiz(quiz.id, token);
    await backdateQuizAttempt(attempt_id, 15 * MIN);
    await submitRightAnswer(attempt_id, question.id, token);

    const res = await api("GET", `v1/attempts/${attempt_id}`, { token });

    expect(res.status).toBe(200);
    expect(await json(res)).toMatchObject({ passed: false, timed_out: true });
  });

  it("an expired open attempt is closed as timed out when the quiz is started again", async () => {
    const { quiz, token } = await timedQuiz();
    const first = await startQuiz(quiz.id, token);
    await backdateQuizAttempt(first.attempt_id, 20 * MIN);

    const second = await startQuiz(quiz.id, token);

    expect(second.attempt_id).not.toBe(first.attempt_id);
    const old = await prisma.quizAttempt.findUniqueOrThrow({ where: { id: first.attempt_id } });
    expect(old).toMatchObject({ attemptStatus: "attempt_timeout", result: "fail", passed: false });
    expect(old.finishedAt).not.toBeNull();
  });

  it("the daily job closes expired open attempts of timed quizzes and leaves the others open", async () => {
    const timed = await timedQuiz();
    const expired = await startQuiz(timed.quiz.id, timed.token);
    await backdateQuizAttempt(expired.attempt_id, 20 * MIN);
    const other = await timedQuiz();
    const running = await startQuiz(other.quiz.id, other.token);
    await backdateQuizAttempt(running.attempt_id, 5 * MIN);
    const untimed = await timedQuiz({ timeLimitSecs: 0 });
    const noLimit = await startQuiz(untimed.quiz.id, untimed.token);
    await backdateQuizAttempt(noLimit.attempt_id, 20 * MIN);

    const closed = await closeExpiredQuizAttempts();

    expect(closed).toBe(1);
    const rows = await prisma.quizAttempt.findMany({
      where: { id: { in: [expired.attempt_id, running.attempt_id, noLimit.attempt_id] } },
    });
    const byId = new Map(rows.map((r) => [r.id, r]));
    expect(byId.get(expired.attempt_id)).toMatchObject({ attemptStatus: "attempt_timeout", result: "fail", passed: false });
    expect(byId.get(expired.attempt_id)!.finishedAt).not.toBeNull();
    expect(byId.get(running.attempt_id)!.finishedAt).toBeNull();
    expect(byId.get(noLimit.attempt_id)!.finishedAt).toBeNull();
  });

  it("a timed-out attempt cannot be submitted afterwards", async () => {
    const { quiz, question, token } = await timedQuiz();
    const { attempt_id } = await startQuiz(quiz.id, token);
    await backdateQuizAttempt(attempt_id, 20 * MIN);
    await closeExpiredQuizAttempts();

    const res = await submitRightAnswer(attempt_id, question.id, token);

    expect(res.status).toBe(409);
  });
});

/** A free, published 10-minute exam prep with one true/false question (answer: true). */
async function timedExamPrep() {
  const instructor = await createUser({ role: "instructor" });
  const student = await createUser();
  const t = new Date();
  const exam = await prisma.examPrep.create({
    data: {
      id: newId(),
      title: "Timed exam",
      slug: `timed-exam-${newId().slice(0, 8)}`,
      instructorId: instructor.id,
      isFree: true,
      timeLimitMinutes: 10,
      passPercent: 50,
      shuffleQuestions: false,
      status: "published",
      createdAt: t,
      updatedAt: t,
    },
  });
  const question = await prisma.examPrepQuestion.create({
    data: { id: newId(), examId: exam.id, type: "true_false", prompt: "The sky is blue.", data: { answer: true }, points: 1 },
  });
  const { accessToken } = await tokensFor(student);
  return { exam, question, token: accessToken };
}

async function examAttemptStartedAgo(ms: number) {
  const { exam, question, token } = await timedExamPrep();
  const res = await api("POST", `v1/exam-preps/${exam.id}/attempts`, { token });
  expect(res.status).toBe(201);
  const { attempt_id } = await json<{ attempt_id: string }>(res);
  await prisma.examPrepAttempt.update({ where: { id: attempt_id }, data: { startedAt: new Date(Date.now() - ms) } });
  const submit = () =>
    api("POST", `v1/exam-prep-attempts/${attempt_id}/submit`, { token, body: { answers: { [question.id]: true } } });
  return { attempt_id, token, submit };
}

describe("G1: exam-prep time limits are enforced by the server", () => {
  it("an exam submitted 5 minutes after a 10-minute limit keeps its score but is not passed", async () => {
    const { attempt_id, submit } = await examAttemptStartedAgo(15 * MIN);

    const res = await submit();

    expect(res.status).toBe(200);
    expect(await json(res)).toMatchObject({ passed: false, percent: 100, timed_out: true });
    const row = await prisma.examPrepAttempt.findUniqueOrThrow({ where: { id: attempt_id } });
    expect(row).toMatchObject({ passed: false, percent: 100 });
    expect(row.submittedAt).not.toBeNull();
  });

  it("an exam submitted inside the limit passes normally", async () => {
    const { submit } = await examAttemptStartedAgo(5 * MIN);

    const res = await submit();

    expect(res.status).toBe(200);
    expect(await json(res)).toMatchObject({ passed: true, percent: 100, timed_out: false });
  });

  it("an exam submitted inside the 60-second grace still passes", async () => {
    const { submit } = await examAttemptStartedAgo(10 * MIN + 30_000);

    const res = await submit();

    expect(res.status).toBe(200);
    expect(await json(res)).toMatchObject({ passed: true, timed_out: false });
  });

  it("the review of a late exam says the time ran out", async () => {
    const { attempt_id, token, submit } = await examAttemptStartedAgo(15 * MIN);
    await submit();

    const res = await api("GET", `v1/exam-prep-attempts/${attempt_id}`, { token });

    expect(await json(res)).toMatchObject({ passed: false, timed_out: true });
  });
});
