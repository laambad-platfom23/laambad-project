import { describe, expect, it } from "vitest";
import { api, json } from "./harness/api";
import { createCourse, createEnrollment, createLesson, createLessonQuestion, createUser, type TestUser } from "./harness/fixtures";
import { tokensFor } from "./harness/tokens";

async function lessonInCourse() {
  const instructor = await createUser({ role: "instructor" });
  const course = await createCourse({ owner: instructor });
  const lesson = await createLesson({ course });
  return { instructor, course, lesson };
}

async function tokenOf(user: TestUser) {
  return (await tokensFor(user)).accessToken;
}

function listQuestions(lessonId: string, token?: string, query?: Record<string, string>) {
  return api("GET", `v1/lessons/${lessonId}/questions`, { token, query });
}

describe("D1: lesson Q&A is readable only by course members", () => {
  it("an anonymous listing gets 401", async () => {
    const { lesson } = await lessonInCourse();

    expect((await listQuestions(lesson.id)).status).toBe(401);
  });

  it("a signed-in user who is not enrolled gets 403", async () => {
    const { lesson } = await lessonInCourse();
    const stranger = await createUser();

    expect((await listQuestions(lesson.id, await tokenOf(stranger))).status).toBe(403);
  });

  it("the old un-versioned listing path also needs sign-in", async () => {
    const { lesson } = await lessonInCourse();

    expect((await api("GET", `lessons/${lesson.id}/questions`)).status).toBe(401);
  });

  it("an enrolled student, the course instructor and a content admin get 200", async () => {
    const { instructor, course, lesson } = await lessonInCourse();
    const student = await createUser();
    await createEnrollment({ user: student, course });
    const members = [student, instructor, await createUser({ role: "admin" }), await createUser({ role: "editor" })];

    for (const member of members) {
      expect((await listQuestions(lesson.id, await tokenOf(member))).status, member.roleSlug).toBe(200);
    }
  });

  it("another course's instructor gets 403", async () => {
    const { lesson } = await lessonInCourse();
    const otherInstructor = await createUser({ role: "instructor" });

    expect((await listQuestions(lesson.id, await tokenOf(otherInstructor))).status).toBe(403);
  });
});

type Page = { data: { id: string; body: string; is_course_level: boolean }[]; total: number; page: number; page_size: number };

describe("D1: lesson Q&A is paged", () => {
  /** 20 lesson questions and 5 migrated course-level threads, one minute apart, newest last. */
  async function lessonWith25Questions() {
    const { course, lesson } = await lessonInCourse();
    const student = await createUser();
    await createEnrollment({ user: student, course });
    const start = Date.now() - 60 * 60_000;
    for (let i = 0; i < 25; i++) {
      await createLessonQuestion({
        author: student,
        lesson,
        course,
        courseLevel: i % 5 === 0,
        body: `Q${i}`,
        createdAt: new Date(start + i * 60_000),
      });
    }
    return { lesson, token: await tokenOf(student) };
  }

  it("an enrolled student gets the first 20, newest first, with the total that counts course-level threads", async () => {
    const { lesson, token } = await lessonWith25Questions();

    const body = await json<Page>(await listQuestions(lesson.id, token));

    expect(body.total).toBe(25);
    expect(body.page).toBe(1);
    expect(body.page_size).toBe(20);
    expect(body.data).toHaveLength(20);
    expect(body.data[0].body).toBe("Q24");
    expect(body.data.filter((q) => q.is_course_level)).toHaveLength(4);
  });

  it("page 2 holds the rest, course-level threads included", async () => {
    const { lesson, token } = await lessonWith25Questions();

    const body = await json<Page>(await listQuestions(lesson.id, token, { page: "2" }));

    expect(body.data.map((q) => q.body)).toEqual(["Q4", "Q3", "Q2", "Q1", "Q0"]);
    expect(body.total).toBe(25);
  });

  it("a page size above 50 is capped at 50", async () => {
    const { lesson, token } = await lessonWith25Questions();

    const body = await json<Page>(await listQuestions(lesson.id, token, { page_size: "1000" }));

    expect(body.page_size).toBe(50);
    expect(body.data).toHaveLength(25);
  });
});

describe("D1: only course members post lesson questions", () => {
  function ask(lessonId: string, token: string, body: string) {
    return api("POST", `v1/lessons/${lessonId}/questions`, { token, body: { body } });
  }

  it("a student who is not enrolled and another course's instructor get 403", async () => {
    const { lesson } = await lessonInCourse();

    for (const outsider of [await createUser(), await createUser({ role: "instructor" })]) {
      expect((await ask(lesson.id, await tokenOf(outsider), "How does this work?")).status, outsider.roleSlug).toBe(403);
    }
  });

  it("a question over 5,000 characters gets 400", async () => {
    const { course, lesson } = await lessonInCourse();
    const student = await createUser();
    await createEnrollment({ user: student, course });

    expect((await ask(lesson.id, await tokenOf(student), "x".repeat(5001))).status).toBe(400);
  });

  it("an enrolled student's question of exactly 5,000 characters is posted and listed", async () => {
    const { course, lesson } = await lessonInCourse();
    const student = await createUser();
    await createEnrollment({ user: student, course });
    const token = await tokenOf(student);

    expect((await ask(lesson.id, token, "y".repeat(5000))).status).toBe(201);

    const listed = await json<Page>(await listQuestions(lesson.id, token));
    expect(listed.total).toBe(1);
    expect(listed.data[0].body).toHaveLength(5000);
  });
});
