import { describe, expect, it } from "vitest";
import CourseLayout, { generateMetadata } from "@/app/courses/[slug]/layout";
import { renderToStaticMarkup } from "react-dom/server";
import {
  getAccessFallbackHTTPStatus,
  isHTTPAccessFallbackError,
  type HTTPAccessFallbackError,
} from "next/dist/client/components/http-access-fallback/http-access-fallback";
import { prisma } from "@/lib/db";
import { createCourse, createUser } from "./harness/fixtures";

/**
 * L2: the course page's server layout answers a real 404 for an unknown course. The layout cannot tell who is
 * visiting (the sign-in token lives in the browser), so a course that exists but is not published still loads:
 * the page then asks the API, which applies the D3 rules. Search engines are told not to index it.
 */
const props = (slug: string) => ({ params: Promise.resolve({ slug }), children: null });

/** Next's notFound() throws an error that its renderer turns into this HTTP status (the same functions it uses) */
async function expectNotFound(p: Promise<unknown>) {
  const err = await p.then(
    () => null,
    (e: unknown) => e
  );
  expect(isHTTPAccessFallbackError(err)).toBe(true);
  expect(getAccessFallbackHTTPStatus(err as HTTPAccessFallbackError)).toBe(404);
}

describe("L2: an unknown course answers a real 404", () => {
  it("an unknown slug → 404 from the metadata and from the layout", async () => {
    await expectNotFound(generateMetadata(props("no-such-course")));
    await expectNotFound(CourseLayout(props("no-such-course")));
  });

  it("a deleted course → 404", async () => {
    const course = await createCourse({ owner: await createUser({ role: "instructor" }) });
    await prisma.course.update({ where: { id: course.id }, data: { deletedAt: new Date() } });

    await expectNotFound(generateMetadata(props(course.slug)));
    await expectNotFound(CourseLayout(props(course.slug)));
  });

  it.each(["draft", "pending", "private", "suspended"] as const)(
    "a %s course loads (the API applies D3), is not indexed and shows none of its details",
    async (status) => {
      const course = await createCourse({ owner: await createUser({ role: "instructor" }), status, title: "Secret plans" });

      const meta = await generateMetadata(props(course.slug));
      expect(meta.robots).toEqual({ index: false, follow: false });
      expect(JSON.stringify(meta)).not.toContain("Secret plans");

      const html = renderToStaticMarkup(await CourseLayout(props(course.slug)));
      expect(html).not.toContain("application/ld+json");
      expect(html).not.toContain("Secret plans");
    }
  );

  it("a malformed slug → 404", async () => {
    await expectNotFound(generateMetadata(props("%E0%A4%A")));
  });

  it("a published course → its metadata and structured data, as before", async () => {
    const course = await createCourse({ owner: await createUser({ role: "instructor" }), title: "Open course" });

    const meta = await generateMetadata(props(course.slug));
    expect(meta.title).toBe("Open course — Laambad");
    expect(meta.alternates?.canonical).toBe(`/courses/${course.slug}`);
    expect(meta.robots).toBeUndefined();

    const html = renderToStaticMarkup(await CourseLayout(props(course.slug)));
    expect(html).toContain("application/ld+json");
    expect(html).toContain("Open course");
  });
});
