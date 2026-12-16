/**
 * Mentorship classes are created and set up by the admin only. Staff run the learners (accept, add, activate a
 * course paid by hand, never amounts). An instructor sees, read-only, the classes they mentor; editors no longer
 * manage classes.
 */
import { describe, expect, it } from "vitest";
import { prisma, newId } from "@/lib/db";
import { api, json } from "./harness/api";
import { createCourse, createUser, type RoleSlug, type TestUser } from "./harness/fixtures";
import { tokensFor } from "./harness/tokens";

async function call(user: TestUser, method: string, path: string, body?: unknown) {
  return api(method, path, { token: (await tokensFor(user)).accessToken, body });
}

/** a class mentored by `mentor`, with one learner waiting and one paid course in its path */
async function classOf(mentor: TestUser) {
  const room = await createCourse({ owner: mentor, status: "private" });
  const program = await prisma.mentorshipProgram.create({
    data: { id: newId(), courseId: room.id, slug: `admin-only-${room.id.slice(0, 8)}`, title: "Admin-only class", createdAt: new Date() },
  });
  const reg = await prisma.mentorshipRegistration.create({
    data: { id: newId(), programId: program.id, userId: (await createUser()).id, status: "pending", createdAt: new Date() },
  });
  const course = await createCourse({ owner: mentor });
  await prisma.mentorshipProgramCourse.create({ data: { programId: program.id, courseId: course.id, position: 0 } });
  return { program, reg, course };
}

describe("mentorship classes: the admin sets up, staff run the learners, the assigned instructor only sees", () => {
  it("only the admin creates a class", async () => {
    const mentor = await createUser({ role: "instructor" });
    for (const role of ["instructor", "editor", "staff", "user"] as RoleSlug[]) {
      expect((await call(await createUser({ role }), "POST", "v1/admin/mentorship", { title: `By ${role}` })).status).toBe(403);
    }
    const res = await call(await createUser({ role: "admin" }), "POST", "v1/admin/mentorship", { title: "By the admin", mentor_id: mentor.id });
    expect(res.status).toBe(201);
    expect((await json<{ mentor: { id: string } }>(res)).mentor.id).toBe(mentor.id);
  });

  it("the assigned instructor sees the class but cannot change it", async () => {
    const mentor = await createUser({ role: "instructor" });
    const { program, reg, course } = await classOf(mentor);

    const got = await call(mentor, "GET", `v1/admin/mentorship/${program.id}`);
    expect(got.status).toBe(200);
    expect((await json<{ data: { can_manage: boolean } }>(got)).data.can_manage).toBe(false);
    expect((await call(mentor, "GET", `v1/admin/mentorship/${program.id}/students`)).status).toBe(200);
    const list = await json<{ data: { id: string }[] }>(await call(mentor, "GET", "v1/admin/mentorship"));
    expect(list.data.map((p) => p.id)).toEqual([program.id]);

    expect((await call(mentor, "PUT", `v1/admin/mentorship/${program.id}`, { is_open: false })).status).toBe(403);
    expect((await call(mentor, "PUT", `v1/admin/mentorship/${program.id}/courses`, { courses: [] })).status).toBe(403);
    expect((await call(mentor, "POST", `v1/admin/mentorship/registrations/${reg.id}`, { action: "accept" })).status).toBe(403);
    expect((await call(mentor, "POST", `v1/admin/mentorship/registrations/${reg.id}/unlock`, { course_id: course.id })).status).toBe(403);
    expect((await call(mentor, "DELETE", `v1/admin/mentorship/${program.id}`)).status).toBe(403);
    expect((await prisma.mentorshipRegistration.findUniqueOrThrow({ where: { id: reg.id } })).status).toBe("pending");
  });

  it("staff accept learners and activate a course paid by hand, but cannot set up the class or record amounts", async () => {
    const { program, reg, course } = await classOf(await createUser({ role: "instructor" }));
    const staff = await createUser({ role: "staff" });

    const got = await json<{ data: { can_manage: boolean; can_manage_learners: boolean } }>(await call(staff, "GET", `v1/admin/mentorship/${program.id}`));
    expect(got.data).toMatchObject({ can_manage: false, can_manage_learners: true });
    expect((await call(staff, "POST", `v1/admin/mentorship/registrations/${reg.id}`, { action: "accept" })).status).toBe(200);
    expect((await call(staff, "POST", `v1/admin/mentorship/registrations/${reg.id}/unlock`, { course_id: course.id })).status).toBe(200);
    const enrolled = await prisma.enrollment.count({ where: { userId: reg.userId, courseId: course.id, status: "active", deletedAt: null } });
    expect(enrolled).toBe(1);

    expect((await call(staff, "PUT", `v1/admin/mentorship/${program.id}`, { is_open: false })).status).toBe(403);
    expect((await call(staff, "PUT", `v1/admin/mentorship/${program.id}/courses`, { courses: [] })).status).toBe(403);
    expect((await call(staff, "POST", `v1/admin/mentorship/registrations/${reg.id}/payment`, { course_id: course.id, amount: 10 })).status).toBe(403);
    expect((await call(staff, "DELETE", `v1/admin/mentorship/${program.id}`)).status).toBe(403);
  });

  it("another instructor and an editor cannot open the class", async () => {
    const { program } = await classOf(await createUser({ role: "instructor" }));
    for (const role of ["instructor", "editor"] as RoleSlug[]) {
      expect((await call(await createUser({ role }), "GET", `v1/admin/mentorship/${program.id}`)).status).toBe(403);
    }
  });

  it("the admin manages it", async () => {
    const { program, reg } = await classOf(await createUser({ role: "instructor" }));
    const admin = await createUser({ role: "admin" });

    const got = await json<{ data: { can_manage: boolean } }>(await call(admin, "GET", `v1/admin/mentorship/${program.id}`));
    expect(got.data.can_manage).toBe(true);
    expect((await call(admin, "PUT", `v1/admin/mentorship/${program.id}`, { is_open: false })).status).toBe(200);
    expect((await call(admin, "POST", `v1/admin/mentorship/registrations/${reg.id}`, { action: "accept" })).status).toBe(200);
    expect((await prisma.mentorshipProgram.findUniqueOrThrow({ where: { id: program.id } })).isOpen).toBe(false);
  });
});
