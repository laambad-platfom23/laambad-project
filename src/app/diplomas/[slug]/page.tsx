"use client";

/**
 * Phase 2 / A45 — one diploma on the public website. Its own banner (different from a course page): the program,
 * its totals (courses, sections, lessons, hours, reviews), "What will be covered", the courses with their size,
 * and the price card.
 */
import { InstructorName } from "@/components/courses/instructor-name";
import { useState } from "react";
import Link from "next/link";
import { useParams } from "next/navigation";
import { useQuery } from "@tanstack/react-query";
import {
  Award,
  BookOpen,
  CheckCircle2,
  ChevronRight,
  Clock,
  CreditCard,
  GraduationCap,
  Layers,
  ListChecks,
  Loader2,
  PlayCircle,
  Star,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { bundleApi, money } from "@/services/api/course-features";
import { useAuthStore } from "@/store/auth-store";
import { WAAFI_WALLETS } from "@/lib/payment-info";
import { BuyDiplomaDialog } from "@/components/programs/buy-diploma-dialog";
import { ProgramCover, diplomaPrice, diplomaSaving } from "@/components/programs/program-parts";
import { cn } from "@/lib/utils";
import { PreviewPlayer } from "@/components/courses/course-preview";
import { promoEmbed } from "@/components/courses/promo-video-button";

/** 37,800 s → "10.5 hours"; under an hour → "45 min" */
function hoursLabel(seconds: number) {
  if (!seconds) return "—";
  if (seconds < 3600) return `${Math.max(1, Math.round(seconds / 60))} min`;
  const h = Math.round((seconds / 3600) * 10) / 10;
  return `${h % 1 === 0 ? h.toFixed(0) : h.toFixed(1)} hours`;
}

export default function DiplomaPage() {
  const params = useParams();
  const slug = typeof params.slug === "string" ? decodeURIComponent(params.slug) : "";
  const user = useAuthStore((s) => s.user);
  const [buying, setBuying] = useState(false);
  const [introPlaying, setIntroPlaying] = useState(false);
  const { data: b, isLoading, isError } = useQuery({
    queryKey: ["public-diploma", slug, user?.id ?? "guest"],
    queryFn: () => bundleApi.get(slug).then((r) => r.data),
    enabled: !!slug,
    retry: false,
  });

  if (isLoading) {
    return (
      <div>
        <Skeleton className="h-[360px] w-full rounded-none" />
        <div className="mx-auto grid max-w-6xl gap-8 px-4 py-10 sm:px-6 lg:grid-cols-[minmax(0,1fr)_360px]">
          <Skeleton className="h-64 w-full rounded-2xl" />
          <Skeleton className="h-80 rounded-2xl" />
        </div>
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
  const st = b.stats;
  const covers = b.covers ?? [];
  // A52: an intro clip we can play (YouTube, Vimeo, VdoCipher, MP4 …)
  const intro = b.intro_video_url && promoEmbed(b.intro_video_url) ? b.intro_video_url : null;
  const totals = [
    { icon: BookOpen, value: String(b.course_count), label: b.course_count === 1 ? "course" : "courses" },
    { icon: Layers, value: st ? String(st.sections) : "—", label: "sections" },
    { icon: PlayCircle, value: st ? String(st.lessons) : "—", label: "lessons" },
    { icon: Clock, value: st ? hoursLabel(st.seconds) : "—", label: "of content" },
    {
      icon: Star,
      value: st?.rating ? st.rating.toFixed(1) : st?.reviews ? "—" : "New",
      label: st?.reviews ? `${st.reviews.toLocaleString()} reviews` : "no reviews yet",
    },
  ];

  const priceCard = (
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
          st && st.lessons ? `${st.lessons} lessons · ${hoursLabel(st.seconds)}` : "",
          "Learn at your own pace",
          "A certificate for every course you finish",
        ]
          .filter(Boolean)
          .map((t) => (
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
  );

  return (
    <div className="bg-[#F5F8FC] dark:bg-background">
      {/* ── the diploma banner (its own look: navy, orange rule, outlined rings, program badge) ── */}
      <section className="relative overflow-hidden bg-brand-navy text-white">
        <div className="pointer-events-none absolute -right-24 -top-24 h-80 w-80 rounded-full border-[28px] border-brand-orange/25" aria-hidden />
        <div className="pointer-events-none absolute -bottom-32 left-1/3 h-72 w-72 rounded-full border-[18px] border-white/[0.06]" aria-hidden />
        <div className="absolute inset-x-0 bottom-0 h-1.5 bg-brand-orange" aria-hidden />
        <div className="relative mx-auto grid max-w-6xl items-center gap-8 px-4 pb-12 pt-8 sm:px-6 lg:grid-cols-[minmax(0,1fr)_420px] lg:pb-16 lg:pt-10">
          <div>
            <nav className="mb-5 flex items-center gap-1 text-sm text-white/70" aria-label="Breadcrumb">
              <Link href="/diplomas" className="hover:text-white">
                Diplomas
              </Link>
              <ChevronRight className="h-4 w-4" />
              <span className="truncate text-white">{b.title}</span>
            </nav>
            <p className="inline-flex items-center gap-2 rounded-md border border-brand-orange/60 bg-brand-orange/15 px-3 py-1 text-xs font-extrabold uppercase tracking-[0.18em] text-brand-orange-light">
              <GraduationCap className="h-4 w-4" /> Diploma program
            </p>
            <h1 className="mt-4 text-3xl font-extrabold leading-tight tracking-tight sm:text-4xl lg:text-5xl">{b.title}</h1>
            {b.description ? <p className="mt-4 line-clamp-3 max-w-2xl text-base leading-relaxed text-white/80">{b.description}</p> : null}

            <dl className="mt-7 grid grid-cols-2 gap-2 sm:grid-cols-5">
              {totals.map(({ icon: Icon, value, label }) => (
                <div key={label} className="rounded-xl border border-white/15 bg-white/[0.06] px-3 py-2.5">
                  <dt className="sr-only">{label}</dt>
                  <dd className="flex items-center gap-1.5 text-lg font-extrabold leading-none">
                    <Icon className={cn("h-4 w-4 shrink-0", Icon === Star ? "fill-amber-400 text-amber-400" : "text-brand-orange-light")} /> {value}
                  </dd>
                  <dd className="mt-1 text-[11px] font-medium uppercase tracking-wide text-white/60">{label}</dd>
                </div>
              ))}
            </dl>
          </div>
          <div className="relative">
            <div className="absolute -inset-3 rounded-[28px] border-2 border-dashed border-brand-orange/40" aria-hidden />
            {/* A52: the intro clip plays in place of the cover */}
            {introPlaying && intro ? (
              <div className="relative overflow-hidden rounded-2xl shadow-2xl ring-4 ring-white/10">
                <PreviewPlayer item={{ kind: "promo", url: intro, title: b.title }} />
              </div>
            ) : intro ? (
              <button type="button" className="group relative block w-full" onClick={() => setIntroPlaying(true)} aria-label="Play the intro video">
                <ProgramCover url={b.cover_url} kind="diploma" className="relative aspect-[16/10] w-full rounded-2xl shadow-2xl ring-4 ring-white/10" />
                <span className="absolute inset-0 flex items-center justify-center rounded-2xl bg-black/25 transition group-hover:bg-black/35">
                  <span className="flex h-16 w-16 items-center justify-center rounded-full bg-white/95 shadow-xl transition group-hover:scale-105">
                    <span className="ml-1 h-0 w-0 border-y-[11px] border-l-[18px] border-y-transparent border-l-brand-orange" />
                  </span>
                </span>
                <span className="absolute bottom-3 left-3 rounded-full bg-black/60 px-3 py-1 text-xs font-semibold text-white">Watch the intro</span>
              </button>
            ) : (
              <ProgramCover url={b.cover_url} kind="diploma" className="relative aspect-[16/10] w-full rounded-2xl shadow-2xl ring-4 ring-white/10" />
            )}
          </div>
        </div>
      </section>

      <div className="mx-auto max-w-6xl px-4 py-10 sm:px-6 lg:py-12">
        <div className="grid gap-8 lg:grid-cols-[minmax(0,1fr)_360px]">
          <div className="space-y-8">
            {/* on phones the price comes first */}
            <div className="lg:hidden">{priceCard}</div>

            {b.description ? (
              <section className="rounded-2xl border border-border bg-card p-5 sm:p-6">
                <h2 className="flex items-center gap-2 text-xl font-bold tracking-tight">
                  <Award className="h-5 w-5 text-brand-orange" /> About this program
                </h2>
                <p className="mt-3 whitespace-pre-wrap leading-relaxed text-muted-foreground">{b.description}</p>
              </section>
            ) : null}

            {covers.length ? (
              <section className="rounded-2xl border border-border bg-card p-5 sm:p-6">
                <h2 className="flex items-center gap-2 text-xl font-bold tracking-tight">
                  <ListChecks className="h-5 w-5 text-brand-orange" /> What will be covered
                </h2>
                <ul className="mt-4 grid gap-x-6 gap-y-3 sm:grid-cols-2">
                  {covers.map((c) => (
                    <li key={c} className="flex items-start gap-2.5 text-[15px]">
                      <CheckCircle2 className="mt-0.5 h-5 w-5 shrink-0 text-success" />
                      <span>{c}</span>
                    </li>
                  ))}
                </ul>
              </section>
            ) : null}

            <section>
              <h2 className="text-xl font-bold tracking-tight">Courses in this diploma</h2>
              <p className="mt-1 text-sm text-muted-foreground">
                {b.course_count} courses
                {st ? ` · ${st.sections} sections · ${st.lessons} lessons · ${hoursLabel(st.seconds)}` : ""}
              </p>
              <ol className="mt-4 space-y-3">
                {b.courses.map((c, i) => {
                  const cs = st?.per_course?.[c.id];
                  return (
                    <li key={c.id}>
                      <Link
                        href={`/courses/${encodeURIComponent(c.slug)}`}
                        className="group flex items-center gap-4 rounded-2xl border border-border bg-card p-3 transition hover:border-brand/40 hover:shadow-md"
                      >
                        <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-brand-orange text-sm font-bold text-white">{i + 1}</span>
                        <ProgramCover url={c.cover_url} kind="diploma" className="hidden aspect-[16/10] w-28 shrink-0 rounded-xl sm:block" />
                        <span className="min-w-0 flex-1">
                          <span className="line-clamp-2 font-semibold text-foreground group-hover:text-brand">{c.title}</span>
                          <span className="mt-0.5 flex flex-wrap items-center gap-x-3 gap-y-0.5 text-xs text-muted-foreground">
                            {c.instructor_name ? <InstructorName id={c.instructor_id} name={c.instructor_name} nested className="truncate" /> : null}
                            {cs ? (
                              <>
                                <span>{cs.sections} sections</span>
                                <span>{cs.lessons} lessons</span>
                                {cs.seconds ? <span>{hoursLabel(cs.seconds)}</span> : null}
                                {cs.reviews ? (
                                  <span className="inline-flex items-center gap-0.5">
                                    <Star className="h-3 w-3 fill-amber-400 text-amber-400" /> {cs.rating?.toFixed(1)} ({cs.reviews})
                                  </span>
                                ) : null}
                              </>
                            ) : null}
                          </span>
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
                  );
                })}
              </ol>
            </section>
          </div>

          {/* the price and the button */}
          <aside className="hidden h-fit lg:sticky lg:top-28 lg:-mt-24 lg:block">{priceCard}</aside>
        </div>
      </div>
      {buying ? <BuyDiplomaDialog bundle={b} onClose={() => setBuying(false)} /> : null}
    </div>
  );
}
