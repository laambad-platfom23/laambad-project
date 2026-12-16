/**
 * Mentorship learning path in weeks, taken in order: a course opens on its week only once the learner has
 * finished the course before it. Staff "unlock" still opens a course early, and a course the learner
 * already owns stays open.
 */
import { describe, expect, it } from "vitest";
import { prisma, newId } from "@/lib/db";
import { api, json } from "./harness/api";
import { createCourse, createEnrollment, createLesson, createUser, type TestUser } from "./harness/fixtures";
import { tokensFor } from "./harness/tokens";

const DAY = 86_400_000;
const utcToday = () => {
  const d = new Date();
  return new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate()));
};
const daysFromToday = (n: number) => new Date(utcToday().getTime() + n * DAY);
const iso = (d: Date) => d.toISOString().slice(0, 10);

type Stage = { course_id: string; status: string; week: number | null; unlock_on: string | null; closes_on: string | null; period: string | null };
type MyClass = { stages: Stage[]; progress: { duration_unit: string; duration_elapsed: number; duration_total: number | null } };

async function call(user: TestUser, method: string, path: string, body?: unknown) {
  return api(method, path, { token: (await tokensFor(user)).accessToken, body });
}

/** a class that started 10 days ago, 6 weeks long: A (week 1), B (week 2, so open by date), C (week 10, later) */
async function setUp() {
  const mentor = await createUser({ role: "instructor" });
  const room = await createCourse({ owner: mentor, status: "private" });
  const [a, b, c] = await Promise.all([createCourse({ owner: mentor }), createCourse({ owner: mentor }), createCourse({ owner: mentor })]);
  const lessonA = await createLesson({ course: a });
  await createLesson({ course: b });
  await createLesson({ course: c });
  const program = await prisma.mentorshipProgram.create({
    data: { id: newId(), courseId: room.id, slug: `weekly-${room.id.slice(0, 8)}`, title: "Weekly class", startsOn: daysFromToday(-10), weeks: 6, createdAt: new Date() },
  });
  await prisma.mentorshipProgramCourse.createMany({
    data: [
      { programId: program.id, courseId: a.id, position: 0, week: 1, included: true },
      { programId: program.id, courseId: b.id, position: 1, week: 2, included: true },
      { programId: program.id, courseId: c.id, position: 2, week: 10, included: true },
    ],
  });
  const learner = await createUser();
  const reg = await prisma.mentorshipRegistration.create({
    data: { id: newId(), programId: program.id, userId: learner.id, status: "accepted", reviewedAt: new Date(), createdAt: new Date() },
  });
  return { program, reg, learner, a, b, c, lessonA };
}

async function myClass(learner: TestUser, slug: string) {
  const res = await call(learner, "GET", `v1/me/mentorship/${slug}`);
  expect(res.status).toBe(200);
  return (await json<{ data: MyClass }>(res)).data;
}
const statusOf = (k: MyClass, courseId: string) => k.stages.find((s) => s.course_id === courseId)?.status;
const hasEnrollment = async (userId: string, courseId: string) => (await prisma.enrollment.count({ where: { userId, courseId, deletedAt: null } })) > 0;

describe("mentorship path in weeks, taken in order", () => {
  it("the next course waits for the previous one even when its week has come", async () => {
    const { program, learner, a, b, c } = await setUp();
    const k = await myClass(learner, program.slug);

    expect(statusOf(k, a.id)).toBe("available");
    expect(statusOf(k, b.id)).toBe("waiting");
    expect(statusOf(k, c.id)).toBe("upcoming");
    expect(await hasEnrollment(learner.id, a.id)).toBe(true);
    expect(await hasEnrollment(learner.id, b.id)).toBe(false);

    // each course shows its scheduled time in weeks: A ran until the day before B's week; B's week is now
    const sa = k.stages.find((s) => s.course_id === a.id)!;
    const sb = k.stages.find((s) => s.course_id === b.id)!;
    expect(sa).toMatchObject({ week: 1, unlock_on: iso(daysFromToday(-10)), closes_on: iso(daysFromToday(-4)), period: "past" });
    expect(sb).toMatchObject({ week: 2, unlock_on: iso(daysFromToday(-3)), period: "current" });
    expect(k.progress).toMatchObject({ duration_unit: "weeks", duration_elapsed: 2, duration_total: 6 });
  });

  it("finishing the previous course opens the next one", async () => {
    const { program, learner, a, b, lessonA } = await setUp();
    await myClass(learner, program.slug);
    await prisma.lessonProgress.create({ data: { id: newId(), userId: learner.id, lessonId: lessonA.id, completed: true, completedAt: new Date(), createdAt: new Date() } });

    const k = await myClass(learner, program.slug);
    expect(statusOf(k, a.id)).toBe("completed");
    expect(statusOf(k, b.id)).toBe("available");
    expect(await hasEnrollment(learner.id, b.id)).toBe(true);
  });

  it("a course opened by staff, or one the learner already owns, is not held back", async () => {
    const { program, reg, learner, b, c } = await setUp();
    const admin = await createUser({ role: "admin" });
    expect((await call(admin, "POST", `v1/admin/mentorship/registrations/${reg.id}/unlock`, { course_id: b.id })).status).toBe(200);
    await createEnrollment({ user: learner, course: c });

    const k = await myClass(learner, program.slug);
    expect(statusOf(k, b.id)).toBe("available");
    expect(statusOf(k, c.id)).toBe("available");
  });

  it("the team saves the path in weeks; a week outside 1–260 is refused", async () => {
    const { program, a } = await setUp();
    const admin = await createUser({ role: "admin" });
    const path = `v1/admin/mentorship/${program.id}/courses`;

    expect((await call(admin, "PUT", path, { courses: [{ course_id: a.id, week: 0 }] })).status).toBe(400);
    expect((await call(admin, "PUT", path, { courses: [{ course_id: a.id, week: 3, month: 2 }] })).status).toBe(200);
    const row = await prisma.mentorshipProgramCourse.findUniqueOrThrow({ where: { programId_courseId: { programId: program.id, courseId: a.id } } });
    expect(row).toMatchObject({ week: 3, month: null });
  });
});
