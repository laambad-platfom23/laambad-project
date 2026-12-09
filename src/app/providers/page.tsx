import type { Metadata } from "next";
import Link from "next/link";
import { Building2 } from "lucide-react";
import { MarketingSiteHeader } from "@/components/landing/marketing-site-header";
import { SiteFooter } from "@/components/landing/site-footer";
import { publicList } from "@/server/services/providers";

export const dynamic = "force-dynamic";
export const metadata: Metadata = {
  title: "Training providers — Laambad",
  description: "Institutions and training centres that offer their courses on Laambad.",
  alternates: { canonical: "/providers" },
};

/** A25: the institutions that offer courses on Laambad. */
export default async function ProvidersPage() {
  const { data } = await publicList().catch(() => ({ data: [] as Awaited<ReturnType<typeof publicList>>["data"] }));
  return (
    <div className="flex min-h-screen flex-col bg-white dark:bg-background">
      <MarketingSiteHeader showPromo={false} />
      <main className="mx-auto w-full min-w-0 max-w-6xl flex-1 px-4 py-8 sm:px-6 sm:py-10 lg:py-14">
        <p className="text-sm font-semibold uppercase tracking-wider text-brand">Partners</p>
        <h1 className="mt-1 flex items-center gap-2 text-[28px] font-extrabold tracking-tight text-brand-navy dark:text-white sm:text-4xl">
          <Building2 className="h-7 w-7 shrink-0 text-brand sm:h-8 sm:w-8" /> Training providers
        </h1>
        <p className="mt-2 max-w-2xl text-muted-foreground">Institutions and training centres that offer their courses on Laambad.</p>
        {!data.length ? (
          <p className="mt-10 rounded-xl border border-dashed p-10 text-center text-muted-foreground">Our training providers will be listed here soon.</p>
        ) : (
          <div className="mt-8 grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-3">
            {data.map((p) => (
              <Link
                key={p.id}
                href={`/providers/${encodeURIComponent(p.slug)}`}
                className="group flex min-w-0 flex-col rounded-2xl border bg-card p-4 shadow-sm transition sm:p-5 hover:-translate-y-0.5 hover:border-brand/40 hover:shadow-md"
              >
                <div className="flex items-center gap-4">
                  {p.logo_url ? (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img src={p.logo_url} alt={p.name} className="h-14 w-14 shrink-0 rounded-xl border bg-white object-contain p-1 sm:h-16 sm:w-16" />
                  ) : (
                    <span className="flex h-14 w-14 shrink-0 items-center justify-center rounded-xl bg-brand-navy text-white sm:h-16 sm:w-16">
                      <Building2 className="h-7 w-7" />
                    </span>
                  )}
                  <div className="min-w-0">
                    <h2 className="line-clamp-2 break-words font-bold leading-snug group-hover:text-brand">{p.name}</h2>
                    <p className="text-sm text-muted-foreground">
                      {p.course_count} {p.course_count === 1 ? "course" : "courses"}
                    </p>
                  </div>
                </div>
                {p.description ? <p className="mt-4 line-clamp-3 text-sm text-muted-foreground">{p.description}</p> : null}
              </Link>
            ))}
          </div>
        )}
      </main>
      <SiteFooter />
    </div>
  );
}
