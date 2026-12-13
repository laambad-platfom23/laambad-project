import { describe, expect, it } from "vitest";
import { prisma } from "@/lib/db";
import { api, json } from "./harness/api";
import { createCourse, createEnrollment, createUser, type RoleSlug, type TestUser } from "./harness/fixtures";
import { tokensFor } from "./harness/tokens";

async function signedIn(role: RoleSlug) {
  const user = await createUser({ role });
  return { user, token: (await tokensFor(user)).accessToken };
}

const byId = (token: string, id: string) => api("GET", `v1/courses/${id}`, { token });
const bySlug = (token: string, slug: string) => api("GET", `v1/courses/slug/${encodeURIComponent(slug)}`, { token });

async function listIds(token: string, query: Record<string, string> = {}) {
  const res = await api("GET", "v1/courses", { token, query: { page_size: "100", ...query } });
  expect(res.status).toBe(200);
  const body = await json<{ data: { id: string }[] }>(res);
  return body.data.map((c) => c.id);
}

describe("D3: a course that is not published is hidden from non-owners", () => {
  it("a student gets 404 on a draft course by ID and by slug", async () => {
    const instructor = await createUser({ role: "instructor" });
    const draft = await createCourse({ owner: instructor, status: "draft" });
    const { token } = await signedIn("user");

    expect((await byId(token, draft.id)).status).toBe(404);
    expect((await bySlug(token, draft.slug)).status).toBe(404);
  });

  it.each(["pending", "private", "suspended"] as const)("a student gets 404 on a %s course by ID and by slug", async (status) => {
    const course = await createCourse({ owner: await createUser({ role: "instructor" }), status });
    const { token } = await signedIn("user");

    expect((await byId(token, course.id)).status).toBe(404);
    expect((await bySlug(token, course.slug)).status).toBe(404);
  });

  it("another instructor gets 404 on a draft course by ID and by slug", async () => {
    const draft = await createCourse({ owner: await createUser({ role: "instructor" }), status: "draft" });
    const { token } = await signedIn("instructor");

    expect((await byId(token, draft.id)).status).toBe(404);
    expect((await bySlug(token, draft.slug)).status).toBe(404);
  });

  it("the owning instructor gets 200 on their draft course by ID and by slug", async () => {
    const { user: instructor, token } = await signedIn("instructor");
    const draft = await createCourse({ owner: instructor, status: "draft" });

    expect((await byId(token, draft.id)).status).toBe(200);
    expect((await bySlug(token, draft.slug)).status).toBe(200);
  });

  it.each(["admin", "editor", "staff"] as const)("an %s gets 200 on someone else's draft course by ID and by slug", async (role) => {
    const draft = await createCourse({ owner: await createUser({ role: "instructor" }), status: "draft" });
    const { token } = await signedIn(role);

    expect((await byId(token, draft.id)).status).toBe(200);
    expect((await bySlug(token, draft.slug)).status).toBe(200);
  });

  it("a student enrolled in a private (mentorship) course still gets it by ID and by slug", async () => {
    const course = await createCourse({ owner: await createUser({ role: "instructor" }), status: "private" });
    const { user: student, token } = await signedIn("user");
    await createEnrollment({ user: student, course });

    expect((await byId(token, course.id)).status).toBe(200);
    expect((await bySlug(token, course.slug)).status).toBe(200);
  });

  it("a student whose enrollment was cancelled gets 404 on a private course", async () => {
    const course = await createCourse({ owner: await createUser({ role: "instructor" }), status: "private" });
    const { user: student, token } = await signedIn("user");
    await createEnrollment({ user: student, course, status: "cancelled" });

    expect((await byId(token, course.id)).status).toBe(404);
    expect((await bySlug(token, course.slug)).status).toBe(404);
  });

  it("everyone signed in still gets a published course by ID and by slug", async () => {
    const course = await createCourse({ owner: await createUser({ role: "instructor" }) });
    const { token } = await signedIn("user");

    expect((await byId(token, course.id)).status).toBe(200);
    expect((await bySlug(token, course.slug)).status).toBe(200);
  });
});

describe("D3: the signed-in course list shows drafts only to their owners", () => {
  async function catalog() {
    const mine = await signedIn("instructor");
    const other = await createUser({ role: "instructor" });
    return {
      mine,
      published: await createCourse({ owner: other }),
      otherDraft: await createCourse({ owner: other, status: "draft" }),
      otherPending: await createCourse({ owner: other, status: "pending" }),
      myDraft: await createCourse({ owner: mine.user, status: "draft" }),
    };
  }

  it("a student sees only published courses, whatever filters are sent", async () => {
    const c = await catalog();
    const { token } = await signedIn("user");
    const filters: Record<string, string>[] = [{}, { status: "draft" }, { status: "pending" }, { q: "Test course" }, { published_only: "0" }];

    for (const query of filters) {
      const ids = await listIds(token, query);
      expect(ids, JSON.stringify(query)).not.toContain(c.otherDraft.id);
      expect(ids, JSON.stringify(query)).not.toContain(c.otherPending.id);
      expect(ids, JSON.stringify(query)).not.toContain(c.myDraft.id);
    }
    expect(await listIds(token)).toContain(c.published.id);
  });

  it("an instructor sees their own drafts but not other instructors' drafts", async () => {
    const c = await catalog();

    const all = await listIds(c.mine.token);
    expect(all).toContain(c.myDraft.id);
    expect(all).toContain(c.published.id);
    expect(all).not.toContain(c.otherDraft.id);
    expect(all).not.toContain(c.otherPending.id);

    const drafts = await listIds(c.mine.token, { status: "draft" });
    expect(drafts).toEqual([c.myDraft.id]);

    expect(await listIds(c.mine.token, { mine: "1" })).toEqual([c.myDraft.id]);
  });

  it.each(["editor", "staff", "admin"] as const)("an %s sees every course, drafts included", async (role) => {
    const c = await catalog();
    const { token } = await signedIn(role);

    const ids = await listIds(token);
    for (const course of [c.published, c.otherDraft, c.otherPending, c.myDraft]) expect(ids).toContain(course.id);
  });
});

describe("D3: no course response contains the instructor's e-mail", () => {
  async function expectNoEmail(res: Response, instructor: TestUser) {
    expect(res.status).toBe(200);
    const body = await res.text();
    expect(body).not.toContain(instructor.email);
    expect(body).not.toMatch(/"email"\s*:/);
  }

  it("public, signed-in, list and detail course responses leave the e-mail out", async () => {
    const instructor = await createUser({ role: "instructor", email: "teacher.d3@example.test" });
    const published = await createCourse({ owner: instructor });
    const pending = await createCourse({ owner: instructor, status: "pending" });
    const { user: student, token: studentToken } = await signedIn("user");
    await createEnrollment({ user: student, course: published });
    await prisma.wishlist.create({ data: { userId: student.id, courseId: published.id } });
    const { token: adminToken } = await signedIn("admin");
    const instructorToken = (await tokensFor(instructor)).accessToken;

    // public
    await expectNoEmail(await api("GET", "courses"), instructor);
    await expectNoEmail(await api("GET", `courses/by-slug/${published.slug}`), instructor);
    await expectNoEmail(await api("GET", `public/instructors/${instructor.id}`), instructor);
    // signed in: list and detail, as a student, the instructor and an admin
    for (const token of [studentToken, instructorToken, adminToken]) {
      await expectNoEmail(await api("GET", "v1/courses", { token }), instructor);
      await expectNoEmail(await byId(token, published.id), instructor);
      await expectNoEmail(await bySlug(token, published.slug), instructor);
    }
    await expectNoEmail(await byId(instructorToken, pending.id), instructor);
    // the student's own course lists and the admin review queue
    await expectNoEmail(await api("GET", "v1/my-courses", { token: studentToken }), instructor);
    await expectNoEmail(await api("GET", "v1/my/wishlist", { token: studentToken }), instructor);
    await expectNoEmail(await api("GET", "v1/admin/course-reviews", { token: adminToken }), instructor);
  });
});
