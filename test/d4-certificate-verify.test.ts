import { describe, expect, it } from "vitest";
import { api, json } from "./harness/api";
import { prisma } from "@/lib/db";
import { createCertificate, createCourse, createEnrollment, createUser } from "./harness/fixtures";
import { tokensFor } from "./harness/tokens";

/** What the public check may show: the spec's list, plus the course design and length that draw the picture. */
const PUBLIC_FIELDS = ["course_title", "design", "duration", "issued_at", "status", "student_name", "verification_id"];

function verify(verificationId: string) {
  return api("GET", `certificates/verify/${encodeURIComponent(verificationId)}`);
}

async function issuedCertificate() {
  const instructor = await createUser({ role: "instructor" });
  const student = await createUser({ name: "Amina Yusuf" });
  const course = await createCourse({ owner: instructor, title: "Intro to Accounting" });
  const cert = await createCertificate({ user: student, course });
  return { student, course, cert };
}

describe("D4: the public certificate check returns only public fields", () => {
  it("answers with the holder's name, course title, issue date, verification ID and a valid status, and nothing else", async () => {
    const { student, course, cert } = await issuedCertificate();

    const res = await verify(cert.verificationId);

    expect(res.status).toBe(200);
    const body = await json<{ valid: boolean; certificate: Record<string, unknown> }>(res);
    expect(body.valid).toBe(true);
    expect(Object.keys(body.certificate).sort()).toEqual(PUBLIC_FIELDS);
    expect(body.certificate).toMatchObject({
      student_name: "Amina Yusuf",
      course_title: "Intro to Accounting",
      issued_at: cert.issuedAt.toISOString(),
      verification_id: cert.verificationId,
      status: "valid",
    });
    const text = JSON.stringify(body);
    expect(text).not.toContain(student.id);
    expect(text).not.toContain(course.id);
  });

  it("includes the completion date when the holder's completed enrollment stores one", async () => {
    const { student, course, cert } = await issuedCertificate();
    const completedAt = new Date("2026-03-04T10:00:00.000Z");
    const enrollment = await createEnrollment({ user: student, course, status: "completed" });
    await prisma.enrollment.update({ where: { id: enrollment.id }, data: { completedAt } });

    const body = await json<{ certificate: Record<string, unknown> }>(await verify(cert.verificationId));

    expect(Object.keys(body.certificate).sort()).toEqual([...PUBLIC_FIELDS, "completed_at"].sort());
    expect(body.certificate.completed_at).toBe("2026-03-04T10:00:00.000Z");
  });

  it("is cached by the CDN for 300 seconds, not an hour", async () => {
    const { cert } = await issuedCertificate();

    const res = await verify(cert.verificationId);

    expect(res.headers.get("cache-control")).toContain("s-maxage=300");
  });

  it("answers an unknown verification ID with the existing 404 not-found error", async () => {
    const res = await verify("0000000000000000");

    expect(res.status).toBe(404);
    expect(await json(res)).toMatchObject({ error: { code: "not_found", message: "certificate not found" } });
  });
});

describe("D4: the owner's own certificate view is unchanged", () => {
  it("still shows the owner their account and course IDs, photo and e-mail", async () => {
    const { student, course, cert } = await issuedCertificate();
    const token = (await tokensFor(student)).accessToken;

    const res = await api("GET", `v1/certificates/${cert.id}`, { token });

    expect(res.status).toBe(200);
    const body = await json<Record<string, unknown>>(res);
    expect(body).toMatchObject({
      id: cert.id,
      user_id: student.id,
      course_id: course.id,
      user: { id: student.id, email: student.email },
    });
    expect(body).toHaveProperty("student_photo");
  });
});
