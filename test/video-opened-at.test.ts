import { describe, expect, it } from "vitest";
import { prisma } from "@/lib/db";
import { api } from "./harness/api";
import { createCourse, createEnrollment, createLesson, createUser, type TestUser } from "./harness/fixtures";
import { tokensFor } from "./harness/tokens";
import { installVdoCipherStub, TEST_VDOCIPHER_VIDEO_ID } from "./harness/vdocipher-stub";

const vdo = installVdoCipherStub();

/** A published course with one VdoCipher lesson, and an enrolled student. */
async function enrolledStudentWithVideoLesson(opts: { isPreview?: boolean } = {}) {
  const instructor = await createUser({ role: "instructor" });
  const course = await createCourse({ owner: instructor });
  const lesson = await createLesson({ course, isPreview: opts.isPreview, vdocipherVideoId: TEST_VDOCIPHER_VIDEO_ID });
  const student = await createUser();
  const enrollment = await createEnrollment({ user: student, course });
  return { instructor, course, lesson, student, enrollment };
}

async function openVideo(user: TestUser, lessonId: string) {
  const token = (await tokensFor(user)).accessToken;
  return api("GET", `v1/lessons/${lessonId}/vdocipher`, { token });
}

/**
 * The losing interleaving of a progress save and an OTP request, made certain. A test trigger makes the save's
 * INSERT (video_opened_at empty) wait on an advisory lock that the test holds; the save has already read "no row".
 * While it waits, `otp()` runs to the end and commits its row; then the lock is let go and the save's INSERT meets
 * that row.
 */
async function saveLosesRaceToOtp(save: () => Promise<Response>, otp: () => Promise<Response>) {
  const LOCK = 4_040_404;
  await prisma.$executeRawUnsafe(`
    CREATE OR REPLACE FUNCTION test_wait_for_otp() RETURNS trigger LANGUAGE plpgsql AS $$
    BEGIN
      IF NEW.video_opened_at IS NULL THEN PERFORM pg_advisory_xact_lock(${LOCK}); END IF;
      RETURN NEW;
    END $$`);
  await prisma.$executeRawUnsafe(
    `CREATE TRIGGER test_wait_for_otp BEFORE INSERT ON lesson_progresses FOR EACH ROW EXECUTE FUNCTION test_wait_for_otp()`,
  );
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
    const saving = save();
    // wait until the save is blocked in its INSERT
    for (let i = 0; ; i++) {
      const [{ n }] = await prisma.$queryRawUnsafe<{ n: number }[]>(
        `SELECT count(*)::int AS n FROM pg_locks WHERE locktype = 'advisory' AND objid = ${LOCK} AND NOT granted`,
      );
      if (n > 0) break;
      if (i > 200) throw new Error("the progress save never reached its INSERT");
      await new Promise((r) => setTimeout(r, 25));
    }
    const opened = await otp();
    release();
    await lockHolder;
    return { save: await saving, otp: opened };
  } finally {
    release();
    await lockHolder.catch(() => undefined);
    await prisma.$executeRawUnsafe(`DROP TRIGGER IF EXISTS test_wait_for_otp ON lesson_progresses`);
    await prisma.$executeRawUnsafe(`DROP FUNCTION IF EXISTS test_wait_for_otp()`);
  }
}

function progressRows(userId: string, lessonId: string) {
  return prisma.lessonProgress.findMany({ where: { userId, lessonId } });
}

describe("Ticket 04: the lesson player's VdoCipher OTP records when the student first opened the video", () => {
  it("the first OTP sets video_opened_at", async () => {
    const { lesson, student } = await enrolledStudentWithVideoLesson();
    const before = new Date();

    const res = await openVideo(student, lesson.id);

    expect(res.status).toBe(200);
    const rows = await progressRows(student.id, lesson.id);
    expect(rows).toHaveLength(1);
    expect(rows[0].videoOpenedAt).not.toBeNull();
    expect(rows[0].videoOpenedAt!.getTime()).toBeGreaterThanOrEqual(before.getTime() - 1000);
  });

  it("a second OTP keeps the time of the first", async () => {
    const { lesson, student } = await enrolledStudentWithVideoLesson();
    expect((await openVideo(student, lesson.id)).status).toBe(200);
    const [first] = await progressRows(student.id, lesson.id);
    await new Promise((r) => setTimeout(r, 20));

    expect((await openVideo(student, lesson.id)).status).toBe(200);

    const rows = await progressRows(student.id, lesson.id);
    expect(rows).toHaveLength(1);
    expect(rows[0].videoOpenedAt).toEqual(first.videoOpenedAt);
  });

  it("a student who already has progress on the lesson keeps that progress and gets the time", async () => {
    const { lesson, student } = await enrolledStudentWithVideoLesson();
    const token = (await tokensFor(student)).accessToken;
    expect((await api("PATCH", `v1/lessons/${lesson.id}/progress`, { token, body: { watched_percent: 40 } })).status).toBe(200);

    expect((await openVideo(student, lesson.id)).status).toBe(200);

    const rows = await progressRows(student.id, lesson.id);
    expect(rows).toHaveLength(1);
    expect(Number(rows[0].completedPercent)).toBe(40);
    expect(rows[0].videoOpenedAt).not.toBeNull();
  });

  it("the player's first progress save still succeeds when the OTP's row lands between its read and its insert", async () => {
    const { lesson, student } = await enrolledStudentWithVideoLesson();
    const token = (await tokensFor(student)).accessToken;

    const res = await saveLosesRaceToOtp(
      () => api("PATCH", `v1/lessons/${lesson.id}/progress`, { token, body: { watched_percent: 10 } }),
      () => openVideo(student, lesson.id),
    );

    expect(res.otp.status).toBe(200);
    expect(res.save.status).toBe(200);
    const rows = await progressRows(student.id, lesson.id);
    expect(rows).toHaveLength(1);
    expect(Number(rows[0].completedPercent)).toBe(10);
    expect(rows[0].videoOpenedAt).not.toBeNull();
  });

  it("parallel OTP requests make one progress row", async () => {
    const { lesson, student } = await enrolledStudentWithVideoLesson();

    const results = await Promise.all(Array.from({ length: 8 }, () => openVideo(student, lesson.id)));

    expect(results.map((r) => r.status)).toEqual(Array(8).fill(200));
    const rows = await progressRows(student.id, lesson.id);
    expect(rows).toHaveLength(1);
    expect(rows[0].videoOpenedAt).not.toBeNull();
  });

  it("a free-preview OTP (no viewer) stores nothing", async () => {
    const { lesson } = await enrolledStudentWithVideoLesson({ isPreview: true });
    const otpsBefore = vdo.otpRequests.length;

    const res = await api("GET", `lessons/${lesson.id}/preview`);

    expect(res.status).toBe(200);
    expect(vdo.otpRequests.length).toBe(otpsBefore + 1);
    expect(await prisma.lessonProgress.count({ where: { lessonId: lesson.id } })).toBe(0);
  });

  it("a signed-in user who is not enrolled and plays a free-preview lesson stores nothing", async () => {
    const { lesson } = await enrolledStudentWithVideoLesson({ isPreview: true });
    const visitor = await createUser();

    expect((await openVideo(visitor, lesson.id)).status).toBe(200);

    expect(await prisma.lessonProgress.count({ where: { lessonId: lesson.id } })).toBe(0);
  });

  it("the course instructor and an admin playing the video store nothing", async () => {
    const { lesson, instructor } = await enrolledStudentWithVideoLesson();
    const admin = await createUser({ role: "admin" });

    expect((await openVideo(instructor, lesson.id)).status).toBe(200);
    expect((await openVideo(admin, lesson.id)).status).toBe(200);

    expect(await prisma.lessonProgress.count({ where: { lessonId: lesson.id } })).toBe(0);
  });

  it("a course retake resets progress and keeps video_opened_at", async () => {
    const { course, lesson, student } = await enrolledStudentWithVideoLesson();
    const token = (await tokensFor(student)).accessToken;
    expect((await openVideo(student, lesson.id)).status).toBe(200);
    const [opened] = await progressRows(student.id, lesson.id);
    expect((await api("PATCH", `v1/lessons/${lesson.id}/progress`, { token, body: { completed: true } })).status).toBe(200);

    const res = await api("POST", `v1/courses/${course.id}/retake`, { token });

    expect(res.status).toBe(200);
    const [row] = await progressRows(student.id, lesson.id);
    expect(row.completed).toBe(false);
    expect(row.videoOpenedAt).toEqual(opened.videoOpenedAt);
  });
});
