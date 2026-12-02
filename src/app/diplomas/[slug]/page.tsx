"use client";

import { useState } from "react";
import Link from "next/link";
import { useParams } from "next/navigation";
import { useQuery } from "@tanstack/react-query";
import { Award, BookOpen, CheckCircle2, ChevronRight, Clock, CreditCard, GraduationCap, Layers, Loader2, PlayCircle } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { bundleApi, money } from "@/services/api/course-features";
import { useAuthStore } from "@/store/auth-store";
import { WAAFI_WALLETS } from "@/lib/payment-info";
import { BuyDiplomaDialog } from "@/components/programs/buy-diploma-dialog";
import { ProgramCover, diplomaPrice, diplomaSaving } from "@/components/programs/program-parts";

/** Phase 2: one diploma on the public website — its courses, the price and the buy button. */
export default function DiplomaPage() {
  const params = useParams();
  const slug = typeof params.slug === "string" ? decodeURIComponent(params.slug) : "";
  const user = useAuthStore((s) => s.user);
  const [buying, setBuying] = useState(false);
  const { data: b, isLoading, isError } = useQuery({
    queryKey: ["public-diploma", slug, user?.id ?? "guest"],
    queryFn: () => bundleApi.get(slug).then((r) => r.data),
    enabled: !!slug,
    retry: false,
  });

  if (isLoading) {
    return (
      <div className="mx-auto grid max-w-6xl gap-8 px-4 py-10 sm:px-6 lg:grid-cols-[minmax(0,1fr)_360px]">
        <div className="space-y-4">
          <Skeleton className="aspect-[16/9] w-full rounded-2xl" />
          <Skeleton className="h-9 w-3/4" />
          <Skeleton className="h-24 w-full" />
        </div>
        <Skeleton className="h-80 rounded-2xl" />
      </div>
    );
  }
  if (isError || !b) {
    return (
      <div className="mx-auto max-w-lg px-4 py-20 text-center">
        <Layers className="mx-auto h-10 w-10 text-muted-foreground/40" />
        <h1 className="mt-3 text-xl font-bold">Diploma not found</h1>
        <Button asChild variant="outline" className="mt-5">
          <Link href="/diplomas">All diplomas</Link>
        </Button>
      </div>
    );
  }

  const save = diplomaSaving(b);
  const price = diplomaPrice(b);
  const free = b.effective_price === 0;
  const here = `/diplomas/${encodeURIComponent(b.slug)}`;

  return (
    <div className="bg-[#F5F8FC] dark:bg-background">
      <div className="mx-auto max-w-6xl px-4 py-8 sm:px-6 lg:py-12">
        <nav className="mb-5 flex items-center gap-1 text-sm text-muted-foreground" aria-label="Breadcrumb">
          <Link href="/diplomas" className="hover:text-foreground">
            Diplomas
          </Link>
          <ChevronRight className="h-4 w-4" />
          <span className="truncate text-foreground">{b.title}</span>
        </nav>

        <div className="grid gap-8 lg:grid-cols-[minmax(0,1fr)_360px]">
          <div className="space-y-6">
            <ProgramCover url={b.cover_url} kind="diploma" className="aspect-[16/9] w-full rounded-2xl shadow-lg" />
            <div>
              <p className="inline-flex items-center gap-1.5 rounded-full bg-brand-navy px-3 py-1 text-xs font-bold uppercase tracking-wide text-white dark:bg-white/10">
                <GraduationCap className="h-3.5 w-3.5" /> Diploma · {b.course_count} courses
              </p>
              <h1 className="mt-3 text-3xl font-extrabold tracking-tight text-brand-navy dark:text-white sm:text-4xl">{b.title}</h1>
              {b.description ? <p className="mt-3 whitespace-pre-wrap text-base leading-relaxed text-muted-foreground">{b.description}</p> : null}
            </div>

            <div className="grid gap-3 sm:grid-cols-3">
              {[
                { icon: BookOpen, t: `${b.course_count} courses`, d: "All open with one payment" },
                { icon: Clock, t: "Your own pace", d: "Learn when it suits you" },
                { icon: Award, t: "Certificates", d: "One for every course you finish" },
              ].map(({ icon: Icon, t, d }) => (
                <div key={t} className="rounded-2xl border border-border bg-card p-4">
                  <Icon className="h-5 w-5 text-brand" />
                  <p className="mt-2 font-bold">{t}</p>
                  <p className="text-sm text-muted-foreground">{d}</p>
                </div>
              ))}
            </div>

            <section>
              <h2 className="text-xl font-bold tracking-tight">Courses in this diploma</h2>
              <ol className="mt-4 space-y-3">
                {b.courses.map((c, i) => (
                  <li key={c.id}>
                    <Link
                      href={`/courses/${encodeURIComponent(c.slug)}`}
                      className="group flex items-center gap-4 rounded-2xl border border-border bg-card p-3 transition hover:border-brand/40 hover:shadow-md"
                    >
                      <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-brand-navy text-sm font-bold text-white dark:bg-white dark:text-brand-navy">
                        {i + 1}
                      </span>
                      <ProgramCover url={c.cover_url} kind="diploma" className="hidden aspect-[16/10] w-28 shrink-0 rounded-xl sm:block" />
                      <span className="min-w-0 flex-1">
                        <span className="line-clamp-2 font-semibold text-foreground group-hover:text-brand">{c.title}</span>
                        {c.instructor_name ? <span className="mt-0.5 block truncate text-xs text-muted-foreground">{c.instructor_name}</span> : null}
                      </span>
                      {c.price > 0 ? (
                        <span className="shrink-0 text-sm text-muted-foreground line-through" title="Price of this course on its own">
                          {money(c.price, b.currency)}
                        </span>
                      ) : (
                        <span className="shrink-0 text-xs font-semibold text-success">Free</span>
                      )}
                    </Link>
                  </li>
                ))}
              </ol>
            </section>
          </div>

          {/* the price and the button */}
          <aside className="h-fit lg:sticky lg:top-28">
            <div className="rounded-2xl border border-border bg-card p-6 shadow-[0_18px_40px_-24px_rgba(11,31,58,0.5)]">
              <p className="text-sm font-medium text-muted-foreground">Diploma price</p>
              <p className="mt-1 text-4xl font-extrabold tracking-tight text-brand-navy dark:text-white">{price}</p>
              {save ? (
                <p className="mt-1 flex flex-wrap items-center gap-2 text-sm">
                  <span className="text-muted-foreground line-through">{money(b.courses_value, b.currency)}</span>
                  <span className="rounded-full bg-success-soft px-2 py-0.5 font-semibold text-success">Save {money(save, b.currency)}</span>
                </p>
              ) : null}

              <div className="mt-5">
                {b.owned ? (
                  <div className="space-y-2">
                    <Button asChild size="lg" className="w-full rounded-full">
                      <Link href="/dashboard/my-courses">
                        <PlayCircle className="h-5 w-5" /> Open my courses
                      </Link>
                    </Button>
                    <p className="flex items-center justify-center gap-1.5 text-sm font-medium text-success">
                      <CheckCircle2 className="h-4 w-4" /> You have this diploma
                    </p>
                  </div>
                ) : b.pending ? (
                  <div className="space-y-2">
                    <Button size="lg" className="w-full rounded-full" disabled>
                      <Loader2 className="h-4 w-4" /> Payment being verified
                    </Button>
                    <p className="text-center text-xs text-muted-foreground">We open the courses after checking your payment.</p>
                  </div>
                ) : !user ? (
                  <Button asChild size="lg" className="w-full rounded-full bg-brand-orange text-white hover:bg-brand-orange-hover">
                    <Link href={`/login?next=${encodeURIComponent(here)}`}>{free ? "Sign in to enroll" : "Sign in to buy"}</Link>
                  </Button>
                ) : (
                  <Button size="lg" className="w-full rounded-full bg-brand-orange text-white hover:bg-brand-orange-hover" onClick={() => setBuying(true)}>
                    {free ? "Enroll for free" : `Buy diploma · ${price}`}
                  </Button>
                )}
              </div>

              <ul className="mt-6 space-y-2.5 text-sm">
                {[
                  `${b.course_count} courses open at once`,
                  "Learn at your own pace",
                  "A certificate for every course you finish",
                ].map((t) => (
                  <li key={t} className="flex items-start gap-2">
                    <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-success" />
                    {t}
                  </li>
                ))}
                {!free ? (
                  <li className="flex items-start gap-2">
                    <CreditCard className="mt-0.5 h-4 w-4 shrink-0 text-brand" />
                    Pay with {WAAFI_WALLETS}, or a manual transfer
                  </li>
                ) : null}
              </ul>
            </div>
          </aside>
        </div>
      </div>
      {buying ? <BuyDiplomaDialog bundle={b} onClose={() => setBuying(false)} /> : null}
    </div>
  );
}
