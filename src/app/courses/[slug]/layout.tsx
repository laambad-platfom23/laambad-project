import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { prisma } from "@/lib/db";
import { decodeHtmlEntities } from "@/lib/html-entities";
import { courseCoverUrl } from "@/server/services/courses";

type Props = { params: Promise<{ slug: string }>; children: React.ReactNode };

const SITE = (process.env.NEXT_PUBLIC_APP_URL || "https://laambad.online").replace(/\/$/, "");

const plain = (s: string | null | undefined) =>
  decodeHtmlEntities(String(s ?? ""))
    .replace(/<[^>]+>/g, " ")
    .replace(/[#*_`>[\]]/g, "")
    .replace(/\s+/g, " ")
    .trim();

/**
 * L2: the course for this slug, whatever its status, or a 404 when there is no live course. A database error
 * gives null instead: the page then loads as before and asks the API itself, so a short outage is not a 404.
 */
async function loadOrNotFound(slug: string) {
  const decoded = safeDecode(slug);
  let course;
  try {
    course = await prisma.course.findFirst({
      where: { slug: decoded, deletedAt: null },
      select: {
        id: true,
        status: true,
        title: true,
        slug: true,
        excerpt: true,
        description: true,
        seoTitle: true,
        seoDescription: true,
        coverUrl: true,
        legacyThumbnailId: true,
        level: true,
        updatedAt: true,
        instructor: { select: { id: true, name: true } },
      },
    });
  } catch {
    return null;
  }
  if (!course) notFound();
  return course;
}

/** a malformed escape ("%E0%A4%A") cannot name a course */
function safeDecode(slug: string) {
  try {
    return decodeURIComponent(slug);
  } catch {
    notFound();
  }
}

const FALLBACK_TITLE = "Course — Laambad";

/** L2/D3: only a published course is described in the server HTML, which goes to every visitor */
const isPublic = (c: { status: string }) => c.status === "published";

/** A25 — SEO for every course page: title, description, canonical link, social preview image. */
export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const c = await loadOrNotFound((await params).slug);
  if (!c) return { title: FALLBACK_TITLE };
  // L2/D3: a course that is not published may only be shown to some visitors, and this HTML goes to everyone.
  // Nothing about it here, and search engines are told to leave it out.
  if (!isPublic(c)) return { title: FALLBACK_TITLE, robots: { index: false, follow: false } };
  const title = c.seoTitle?.trim() || `${decodeHtmlEntities(c.title)} — Laambad`;
  const description = (c.seoDescription?.trim() || plain(c.excerpt) || plain(c.description)).slice(0, 300) || "Learn online with Laambad and earn a certificate.";
  const cover = courseCoverUrl(c);
  const image = cover ? (cover.startsWith("http") ? cover : `${SITE}${cover}`) : undefined;
  return {
    title,
    description,
    alternates: { canonical: `/courses/${c.slug}` },
    openGraph: { title, description, type: "website", url: `${SITE}/courses/${c.slug}`, images: image ? [image] : undefined, siteName: "Laambad" },
    twitter: { card: image ? "summary_large_image" : "summary", title, description, images: image ? [image] : undefined },
  };
}

/** The page itself is a client component; this layout adds the metadata and Course structured data. */
export default async function CourseLayout({ params, children }: Props) {
  const c = await loadOrNotFound((await params).slug);
  // L2/D3: only a published course gets its structured data; the page asks the API for the rest
  if (!c || !isPublic(c)) return children;
  const rating = await prisma.courseReview
    .aggregate({ where: { courseId: c.id, deletedAt: null, isApproved: true }, _avg: { rating: true }, _count: { _all: true } })
    .catch(() => null);
  const jsonLd = {
    "@context": "https://schema.org",
    "@type": "Course",
    name: decodeHtmlEntities(c.title),
    description: (c.seoDescription?.trim() || plain(c.excerpt) || plain(c.description)).slice(0, 500),
    url: `${SITE}/courses/${c.slug}`,
    provider: { "@type": "Organization", name: "Laambad", sameAs: SITE },
    ...(c.instructor ? { instructor: { "@type": "Person", name: c.instructor.name, url: `${SITE}/instructors/${c.instructor.id}` } } : {}),
    ...(rating && rating._count._all > 0
      ? { aggregateRating: { "@type": "AggregateRating", ratingValue: Math.round(Number(rating._avg.rating ?? 0) * 10) / 10, ratingCount: rating._count._all } }
      : {}),
  };
  return (
    <>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd).replace(/</g, "\\u003c") }} />
      {children}
    </>
  );
}
