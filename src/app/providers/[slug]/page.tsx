import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft, Building2, ExternalLink } from "lucide-react";
import { MarketingSiteHeader } from "@/components/landing/marketing-site-header";
import { SiteFooter } from "@/components/landing/site-footer";
import { SimpleCourseCard } from "@/components/courses/simple-course-card";
import { publicBySlug } from "@/server/services/providers";
import type { Course } from "@/types";

export const revalidate = 300;
type Props = { params: Promise<{ slug: string }> };

async function load(slug: string) {
  try {
    return JSON.parse(JSON.stringify(await publicBySlug(decodeURIComponent(slug)))) as Omit<Awaited<ReturnType<typeof publicBySlug>>, "courses"> & { courses: Course[] };
  } catch {
    return null;
  }
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const p = await load((await params).slug);
  if (!p) return { title: "Training provider — Laambad" };
  const description = (p.description || `Courses by ${p.name} on Laambad.`).slice(0, 300);
  return { title: `${p.name} — courses on Laambad`, description, alternates: { canonical: `/providers/${p.slug}` }, openGraph: { title: p.name, description, images: p.logo_url ? [p.logo_url] : undefined } };
}

/** A25: one training provider and the courses it offers. */
export default async function ProviderPage({ params }: Props) {
  const p = await load((await params).slug);
  if (!p) notFound();
  return (
    <div className="flex min-h-screen flex-col bg-white dark:bg-background">
      <MarketingSiteHeader showPromo={false} />
      <main className="mx-auto w-full min-w-0 max-w-6xl flex-1 px-4 py-8 sm:px-6 sm:py-10 lg:py-14">
        <Link href="/providers" className="inline-flex items-center gap-1.5 text-sm font-semibold text-muted-foreground hover:text-foreground">
          <ArrowLeft className="h-4 w-4" /> All training providers
        </Link>
        <div className="mt-5 flex flex-col gap-4 rounded-3xl bg-brand-navy p-5 text-white sm:flex-row sm:items-center sm:gap-5 sm:p-8">
          {p.logo_url ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={p.logo_url} alt={p.name} className="h-20 w-20 shrink-0 rounded-2xl bg-white object-contain p-2 sm:h-24 sm:w-24" />
          ) : (
            <span className="flex h-20 w-20 shrink-0 items-center justify-center rounded-2xl bg-white/10 sm:h-24 sm:w-24">
              <Building2 className="h-10 w-10" />
            </span>
          )}
          <div className="min-w-0">
            <p className="text-sm font-semibold uppercase tracking-wider text-brand-orange-light">Training provider</p>
            <h1 className="break-words text-2xl font-extrabold leading-tight sm:text-3xl">{p.name}</h1>
            {p.website ? (
              <a href={p.website} target="_blank" rel="noopener noreferrer" className="mt-1 inline-flex max-w-full items-center gap-1 break-all text-sm text-white/80 hover:text-white">
                {p.website.replace(/^https?:\/\//, "")} <ExternalLink className="h-3.5 w-3.5" />
              </a>
            ) : null}
          </div>
        </div>
        {p.description ? <p className="mt-6 max-w-3xl whitespace-pre-line break-words leading-relaxed text-muted-foreground">{p.description}</p> : null}
        <h2 className="mt-10 text-xl font-bold">
          Courses ({p.courses.length})
        </h2>
        {p.courses.length ? (
          <div className="mt-5 grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
            {p.courses.map((c, i) => (
              <SimpleCourseCard key={c.id} course={c} index={i} />
            ))}
          </div>
        ) : (
          <p className="mt-3 text-muted-foreground">No published courses yet.</p>
        )}
      </main>
      <SiteFooter />
    </div>
  );
}
