/**
 * Home page "Mentorship classes": only the classes the admin put in the home header (a visible "registration"
 * slide) are listed, each Open or Closed; a closed class that starts later carries its start date.
 */
import { describe, expect, it } from "vitest";
import { prisma, newId } from "@/lib/db";
import { api, json } from "./harness/api";
import { createCourse, createUser } from "./harness/fixtures";

type HomeClass = { slug: string; status: "open" | "closed"; opens_on: string | null; seats_left: number | null };

const inDays = (n: number) => {
  const d = new Date();
  return new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate() + n));
};

async function program(slug: string, data: { isOpen?: boolean; seats?: number | null; startsOn?: Date | null } = {}) {
  const room = await createCourse({ owner: await createUser({ role: "instructor" }), status: "private" });
  return prisma.mentorshipProgram.create({
    data: { id: newId(), courseId: room.id, slug, title: slug, isOpen: data.isOpen ?? true, seats: data.seats ?? null, startsOn: data.startsOn ?? null, createdAt: new Date() },
  });
}

async function banner(slides: unknown[]) {
  const t = new Date();
  await prisma.siteSetting.upsert({
    where: { key: "hero_slides" },
    create: { id: newId(), key: "hero_slides", value: JSON.stringify(slides), createdAt: t, updatedAt: t },
    update: { value: JSON.stringify(slides), updatedAt: t },
  });
}

describe("home page mentorship classes", () => {
  it("lists the header's classes with Open / Closed, and never a class that is not in the header", async () => {
    await program("open-class");
    await program("closed-later", { isOpen: false, startsOn: inDays(10) });
    const full = await program("full-class", { seats: 1 });
    await prisma.mentorshipRegistration.create({ data: { id: newId(), programId: full.id, userId: (await createUser()).id, status: "accepted", createdAt: new Date() } });
    await program("not-in-header");
    await program("hidden-slide");
    await banner([
      { id: "a", type: "registration", ref: "mentorship:open-class" },
      { id: "b", type: "registration", ref: "mentorship:closed-later" },
      { id: "c", type: "registration", ref: "mentorship:full-class" },
      { id: "d", type: "registration", ref: "mentorship:hidden-slide", hidden: true },
      { id: "e", type: "image", image: "/x.png" },
    ]);

    const res = await api("GET", "public/home-classes");
    expect(res.status).toBe(200);
    const { data } = await json<{ data: HomeClass[] }>(res);

    expect(data.map((c) => c.slug)).toEqual(["open-class", "closed-later", "full-class"]);
    expect(data[0]).toMatchObject({ status: "open", opens_on: null });
    expect(data[1]).toMatchObject({ status: "closed", opens_on: inDays(10).toISOString().slice(0, 10) });
    expect(data[2]).toMatchObject({ status: "closed", seats_left: 0 });
  });

  it("is empty when the header has no class", async () => {
    await program("some-class");
    await banner([{ id: "e", type: "image", image: "/x.png" }]);
    const { data } = await json<{ data: HomeClass[] }>(await api("GET", "public/home-classes"));
    expect(data).toEqual([]);
  });
});
