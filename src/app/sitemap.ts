import type { MetadataRoute } from "next";
import { prisma } from "@/lib/db";

const SITE = (process.env.NEXT_PUBLIC_APP_URL || "https://laambad.online").replace(/\/$/, "");

// rebuilt at most once an hour
export const revalidate = 3600;

/** A25 — sitemap for search engines: the public pages, every published course, book, exam prep, instructor, provider and mentorship class. */
export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const fixed: MetadataRoute.Sitemap = ["", "/courses", "/books", "/exam-prep", "/diplomas", "/mentorship", "/learning-paths", "/research", "/providers", "/about", "/faq", "/terms", "/privacy", "/refund-policy"].map(
    (p) => ({ url: `${SITE}${p}`, changeFrequency: p === "" || p === "/courses" ? "daily" : "weekly", priority: p === "" ? 1 : p === "/courses" ? 0.9 : 0.5 })
  );
  try {
    const [courses, books, exams, instructors, providers, classes] = await Promise.all([
      prisma.course.findMany({ where: { status: "published", deletedAt: null }, select: { slug: true, updatedAt: true } }),
      prisma.book.findMany({ where: { deletedAt: null, status: "published" }, select: { slug: true, updatedAt: true } }).catch(() => []),
      prisma.examPrep.findMany({ where: { deletedAt: null, status: "published" }, select: { slug: true, updatedAt: true } }).catch(() => []),
      prisma.user.findMany({
        where: { deletedAt: null, isActive: true, coursesInstructed: { some: { status: "published", deletedAt: null } } },
        select: { id: true, updatedAt: true },
      }),
      prisma.trainingProvider.findMany({ where: { deletedAt: null, isActive: true }, select: { slug: true, updatedAt: true } }).catch(() => []),
      prisma.mentorshipProgram.findMany({ where: { deletedAt: null }, select: { slug: true, updatedAt: true } }).catch(() => []),
    ]);
    return [
      ...fixed,
      ...courses.map((c) => ({ url: `${SITE}/courses/${encodeURIComponent(c.slug)}`, lastModified: c.updatedAt ?? undefined, changeFrequency: "weekly" as const, priority: 0.8 })),
      ...books.map((b) => ({ url: `${SITE}/books/${encodeURIComponent(b.slug)}`, lastModified: b.updatedAt ?? undefined, changeFrequency: "weekly" as const, priority: 0.6 })),
      ...exams.map((e) => ({ url: `${SITE}/exam-prep/${encodeURIComponent(e.slug)}`, lastModified: e.updatedAt ?? undefined, changeFrequency: "weekly" as const, priority: 0.6 })),
      ...instructors.map((u) => ({ url: `${SITE}/instructors/${u.id}`, lastModified: u.updatedAt ?? undefined, changeFrequency: "monthly" as const, priority: 0.5 })),
      ...providers.map((p) => ({ url: `${SITE}/providers/${encodeURIComponent(p.slug)}`, lastModified: p.updatedAt, changeFrequency: "monthly" as const, priority: 0.5 })),
      ...classes.map((m) => ({ url: `${SITE}/mentorship/${encodeURIComponent(m.slug)}`, lastModified: m.updatedAt ?? undefined, changeFrequency: "weekly" as const, priority: 0.6 })),
    ];
  } catch {
    return fixed;
  }
}
