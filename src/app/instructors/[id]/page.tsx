import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Award, BookOpen, GraduationCap, Star, Users } from "lucide-react";
import { MarketingSiteHeader } from "@/components/landing/marketing-site-header";
import { SiteFooter } from "@/components/landing/site-footer";
import { SimpleCourseCard } from "@/components/courses/simple-course-card";
import { publicInstructor } from "@/server/services/profiles";
import type { Course } from "@/types";

export const revalidate = 300;

type Props = { params: Promise<{ id: string }> };

async function load(id: string) {
  try {
    // plain JSON for the client cards
    return JSON.parse(JSON.stringify(await publicInstructor(id))) as Omit<Awaited<ReturnType<typeof publicInstructor>>, "courses"> & { courses: Course[] };
  } catch {
    return null;
  }
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const p = await load((await params).id);
  if (!p) return { title: "Instructor — Laambad" };
  const description = (p.headline || p.bio || `${p.name} teaches ${p.course_count} courses on Laambad.`).slice(0, 300);
  return {
    title: `${p.name} — Instructor at Laambad`,
    description,
    alternates: { canonical: `/instructors/${p.id}` },
    openGraph: { title: `${p.name} — Laambad instructor`, description, images: p.avatar_url ? [p.avatar_url] : undefined, type: "profile" },
  };
}

/** A25: an instructor's public profile — cover, photo, headline, biography, qualifications, courses, ratings. */
export default async function InstructorProfilePage({ params }: Props) {
  const p = await load((await params).id);
  if (!p) notFound();
  const initials = p.name
    .split(/\s+/)
    .map((x) => x[0])
    .slice(0, 2)
    .join("")
    .toUpperCase();
  return (
    <div className="flex min-h-screen flex-col bg-white dark:bg-background">
      <MarketingSiteHeader showPromo={false} />
      <main className="flex-1">
        <div
          className="relative h-44 bg-brand-navy bg-cover bg-center sm:h-60"
          style={p.cover_url ? { backgroundImage: `url(${p.cover_url})` } : undefined}
        >
          {/* a flat navy tint over the photo (no gradient) keeps the avatar ring readable */}
          {p.cover_url ? <div className="absolute inset-0 bg-brand-navy/30" aria-hidden /> : null}
        </div>
        <div className="mx-auto max-w-6xl px-4 sm:px-6">
          {/* A52: relative z-10 — the photo overlaps the cover and must be drawn above it (the cover is positioned) */}
          <div className="relative z-10 -mt-16 flex flex-col gap-5 sm:-mt-20 sm:flex-row sm:items-end">
            {p.avatar_url ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img src={p.avatar_url} alt={p.name} className="h-32 w-32 shrink-0 rounded-3xl bg-white object-cover object-top shadow-xl ring-4 ring-white dark:ring-background sm:h-40 sm:w-40" />
            ) : (
              <span className="flex h-32 w-32 shrink-0 items-center justify-center rounded-3xl bg-brand-navy text-4xl font-bold text-white shadow-xl ring-4 ring-white sm:h-40 sm:w-40">
                {initials}
              </span>
            )}
            <div className="min-w-0 pb-1">
              <p className="text-sm font-semibold uppercase tracking-wider text-brand">Instructor</p>
              <h1 className="text-3xl font-extrabold tracking-tight text-brand-navy dark:text-white sm:text-4xl">{p.name}</h1>
              {p.headline ? <p className="mt-1 text-muted-foreground">{p.headline}</p> : null}
            </div>
          </div>

          <div className="mt-6 grid grid-cols-3 gap-3 sm:max-w-xl">
            {[
              { icon: Star, label: "Rating", value: p.rating.count ? `${p.rating.average.toFixed(1)} (${p.rating.count})` : "—" },
              { icon: Users, label: "Enrollments", value: p.student_count.toLocaleString() },
              { icon: BookOpen, label: "Courses", value: String(p.course_count) },
            ].map((s) => (
              <div key={s.label} className="rounded-2xl border bg-card p-3 text-center shadow-sm">
                <s.icon className="mx-auto h-5 w-5 text-brand" />
                <p className="mt-1 text-lg font-bold">{s.value}</p>
                <p className="text-xs text-muted-foreground">{s.label}</p>
              </div>
            ))}
          </div>

          <div className="mt-10 grid gap-10 lg:grid-cols-[1fr_320px]">
            <section>
              <h2 className="flex items-center gap-2 text-xl font-bold">
                <GraduationCap className="h-5 w-5 text-brand" /> About
              </h2>
              <p className="mt-3 whitespace-pre-line leading-relaxed text-muted-foreground">{p.bio || `${p.name} teaches on Laambad.`}</p>
            </section>
            {p.qualifications.length ? (
              <aside className="rounded-2xl border bg-brand-navy/[0.03] p-5 dark:bg-white/5">
                <h2 className="flex items-center gap-2 font-bold">
                  <Award className="h-5 w-5 text-brand" /> Qualifications
                </h2>
                <ul className="mt-3 space-y-2 text-sm">
                  {p.qualifications.map((q) => (
                    <li key={q} className="flex gap-2">
                      <span className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full bg-brand" />
                      {q}
                    </li>
                  ))}
                </ul>
              </aside>
            ) : null}
          </div>

          <section className="mb-16 mt-12">
            <h2 className="text-xl font-bold">Courses by {p.name.split(" ")[0]}</h2>
            {p.courses.length ? (
              <div className="mt-5 grid gap-5 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
                {p.courses.map((c, i) => (
                  <SimpleCourseCard key={c.id} course={c} index={i} />
                ))}
              </div>
            ) : (
              <p className="mt-3 text-muted-foreground">No published courses yet.</p>
            )}
          </section>
        </div>
      </main>
      <SiteFooter />
    </div>
  );
}
