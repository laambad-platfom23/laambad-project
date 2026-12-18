/**
 * Mentorship is public: /mentorship lists every class (not deleted), open ones first, each Open or Closed.
 * In the home header (slider) a closed or full class stays, marked closed, instead of disappearing.
 */
import { describe, expect, it } from "vitest";
import { prisma, newId } from "@/lib/db";
import { clearHeroCache } from "@/server/services/hero";
import { api, json } from "./harness/api";
import { createCourse, createUser } from "./harness/fixtures";

type HomeClass = { slug: string; status: "open" | "closed"; opens_on: string | null; seats_left: number | null; duration: string | null };
type Slide = { id: string; type: string; open?: boolean; opens_on?: string | null; link?: string; cta?: string; seats_left?: number | null };

const inDays = (n: number) => {
  const d = new Date();
  return new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate() + n));
};

async function program(slug: string, data: { isOpen?: boolean; seats?: number | null; startsOn?: Date | null; weeks?: number | null; deleted?: boolean } = {}) {
  const room = await createCourse({ owner: await createUser({ role: "instructor" }), status: "private" });
  return prisma.mentorshipProgram.create({
    data: {
      id: newId(),
      courseId: room.id,
      slug,
      title: slug,
      isOpen: data.isOpen ?? true,
      seats: data.seats ?? null,
      startsOn: data.startsOn ?? null,
      weeks: data.weeks ?? null,
      deletedAt: data.deleted ? new Date() : null,
      createdAt: new Date(),
    },
  });
}

async function fill(programId: string) {
  await prisma.mentorshipRegistration.create({ data: { id: newId(), programId, userId: (await createUser()).id, status: "accepted", createdAt: new Date() } });
}

async function banner(slides: unknown[]) {
  const t = new Date();
  await prisma.siteSetting.upsert({
    where: { key: "hero_slides" },
    create: { id: newId(), key: "hero_slides", value: JSON.stringify(slides), createdAt: t, updatedAt: t },
    update: { value: JSON.stringify(slides), updatedAt: t },
  });
  clearHeroCache();
}

describe("public mentorship", () => {
  it("lists every class on /mentorship, open ones first, without the deleted ones and without signing in", async () => {
    await program("pub-closed-later", { isOpen: false, startsOn: inDays(14) });
    await program("pub-open", { weeks: 12 });
    const full = await program("pub-full", { seats: 1 });
    await fill(full.id);
    await program("pub-deleted", { deleted: true });

    const res = await api("GET", "public/mentorship");
    expect(res.status).toBe(200);
    const { data } = await json<{ data: HomeClass[] }>(res);
    const mine = data.filter((c) => c.slug.startsWith("pub-"));

    expect(mine.map((c) => c.slug)).not.toContain("pub-deleted");
    expect(mine[0]).toMatchObject({ slug: "pub-open", status: "open", duration: "12 weeks" });
    expect(mine.find((c) => c.slug === "pub-closed-later")).toMatchObject({ status: "closed", opens_on: inDays(14).toISOString().slice(0, 10) });
    expect(mine.find((c) => c.slug === "pub-full")).toMatchObject({ status: "closed", seats_left: 0 });
    // open classes come before closed ones
    const firstClosed = mine.findIndex((c) => c.status === "closed");
    expect(mine.slice(firstClosed).every((c) => c.status === "closed")).toBe(true);
  });

  it("keeps a closed or full class in the home header, marked closed", async () => {
    await program("hdr-open", { seats: 5 });
    await program("hdr-closed", { isOpen: false, startsOn: inDays(7) });
    const full = await program("hdr-full", { seats: 1 });
    await fill(full.id);
    await program("hdr-deleted", { deleted: true });
    await banner([
      { id: "s1", type: "registration", ref: "mentorship:hdr-open" },
      { id: "s2", type: "registration", ref: "mentorship:hdr-closed" },
      { id: "s3", type: "registration", ref: "mentorship:hdr-full" },
      { id: "s4", type: "registration", ref: "mentorship:hdr-deleted" },
    ]);

    const res = await api("GET", "public/hero");
    expect(res.status).toBe(200);
    const { data } = await json<{ data: Slide[] }>(res);

    expect(data.map((s) => s.id)).toEqual(["s1", "s2", "s3"]);
    expect(data[0]).toMatchObject({ open: true, seats_left: 5, cta: "Register now", link: "/mentorship/hdr-open?register=1" });
    expect(data[1]).toMatchObject({ open: false, opens_on: inDays(7).toISOString().slice(0, 10), cta: "View the class", link: "/mentorship/hdr-closed" });
    expect(data[2]).toMatchObject({ open: false, seats_left: null, link: "/mentorship/hdr-full" });
  });
});
