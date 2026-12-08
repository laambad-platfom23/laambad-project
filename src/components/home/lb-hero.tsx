"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import Image from "next/image";
import { Award, BookOpen, GraduationCap, LayoutGrid, Play, Users, type LucideIcon } from "lucide-react";
import { useAuthStore } from "@/store/auth-store";
import { useSiteSettings, resolveSiteImage } from "@/hooks/use-site-settings";
import type { SiteImageKey } from "@/lib/laambad-contact";
import { cn } from "@/lib/utils";
import { LbButton } from "./lb-ui";
import { useHomeStats } from "./home-data";

/** A68: the header pictures are set by the admin in Dashboard → Site CMS → "Home header pictures" (up to 5). */
const SLIDE_KEYS: SiteImageKey[] = ["hero_slide_1", "hero_slide_2", "hero_slide_3", "hero_slide_4", "hero_slide_5"];
const AUTOPLAY_MS = 6000;

function useHeroSlides() {
  const { data: settings } = useSiteSettings();
  return useMemo(
    () =>
      SLIDE_KEYS.map((k) => resolveSiteImage(settings, k))
        .filter(Boolean)
        .map((src, n) => ({ src, alt: `Laambad learner — picture ${n + 1}` })),
    [settings],
  );
}

/** The pictures, one after another (cross-fade + slow zoom), with dots and swipe. */
function useCarousel(count: number) {
  const [i, setI] = useState(0);
  const [paused, setPaused] = useState(false);
  const go = useCallback((n: number) => setI(count ? (n + count) % count : 0), [count]);
  useEffect(() => {
    if (i >= count && count) setI(0);
  }, [i, count]);
  useEffect(() => {
    if (paused || count < 2) return;
    if (window.matchMedia?.("(prefers-reduced-motion: reduce)").matches) return;
    const t = window.setTimeout(() => go(i + 1), AUTOPLAY_MS);
    return () => window.clearTimeout(t);
  }, [i, paused, go, count]);
  return { i, go, paused, setPaused };
}

function StatCard({ icon: Icon, tone, value, label }: { icon: LucideIcon; tone: string; value: number; label: string }) {
  return (
    <div className="flex items-center gap-3.5 rounded-2xl bg-lb-card/95 px-4 py-3 shadow-[0_14px_34px_-14px_rgba(11,31,58,0.35)] ring-1 ring-lb-ink/[0.06] backdrop-blur-md xl:min-w-[200px] xl:px-5 xl:py-3.5">
      <Icon className={cn("h-8 w-8 shrink-0", tone)} strokeWidth={1.8} aria-hidden />
      <span className="flex flex-col leading-tight">
        <b className="text-[22px] font-extrabold tabular-nums text-lb-ink">{value.toLocaleString("en-US")}+</b>
        <span className="text-[13px] font-medium text-lb-soft">{label}</span>
      </span>
    </div>
  );
}

/** Small floating "Continue learning" card (decoration, like the design). */
function ContinueCard() {
  return (
    <div className="w-[270px] -rotate-[5deg] rounded-2xl bg-lb-card/95 p-4 shadow-[0_18px_40px_-16px_rgba(11,31,58,0.4)] ring-1 ring-lb-ink/[0.06] backdrop-blur-md">
      <p className="m-0 text-[15px] font-bold text-lb-ink">Continue Learning</p>
      <div className="mt-3 flex items-center gap-3">
        <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-lb-inverse">
          <Play className="h-4 w-4 fill-white text-white" aria-hidden />
        </span>
        <span className="flex flex-col leading-tight">
          <b className="text-sm font-semibold text-lb-ink">Data Analytics</b>
          <span className="text-xs text-lb-soft">75% complete</span>
        </span>
      </div>
      <div className="mt-3 h-2 overflow-hidden rounded-full bg-lb-muted">
        <div className="h-full w-3/4 rounded-full bg-emerald-500" />
      </div>
    </div>
  );
}

/**
 * Hero (A72, from the team's mock-up): the learner photo fills the whole header and changes every few seconds;
 * the text sits on the left over a soft fade, a "Continue learning" card floats beside it and the real numbers
 * (courses, learners, certificates) stand on the right. Phones: text first, then the photo and the numbers.
 */
export function LbHero() {
  const { data: stats } = useHomeStats();
  const user = useAuthStore((s) => s.user);
  const slides = useHeroSlides();
  const { i, go, paused, setPaused } = useCarousel(slides.length);
  const touchX = useRef<number | null>(null);
  const learners = stats?.students ?? 0;

  const numbers = stats
    ? [
        { icon: GraduationCap, tone: "text-lb-navy dark:text-white", value: stats.courses, label: "Courses" },
        { icon: Users, tone: "text-emerald-500", value: stats.students, label: "Learners" },
        { icon: Award, tone: "text-lb-orange", value: stats.certificates, label: "Certificates" },
      ].filter((n) => n.value > 0)
    : [];

  return (
    <section
      className="relative flex flex-col overflow-hidden bg-lb-page lg:min-h-[min(calc(100svh-74px),860px)] lg:flex-row lg:items-center"
      onMouseEnter={() => setPaused(true)}
      onMouseLeave={() => setPaused(false)}
    >
      {/* the photos: a rounded picture under the text on phones, the full background from 1024px */}
      <div
        className="relative order-2 mx-4 aspect-[16/10] overflow-hidden rounded-3xl bg-lb-muted sm:mx-6 lg:absolute lg:inset-y-0 lg:left-[40%] lg:right-0 lg:mx-0 lg:aspect-auto lg:rounded-none xl:left-[34%] 2xl:left-[30%]"
        onTouchStart={(e) => {
          touchX.current = e.touches[0]?.clientX ?? null;
          setPaused(true);
        }}
        onTouchEnd={(e) => {
          const start = touchX.current;
          const end = e.changedTouches[0]?.clientX;
          touchX.current = null;
          setPaused(false);
          if (start == null || end == null || Math.abs(end - start) < 40) return;
          go(end < start ? i + 1 : i - 1);
        }}
        aria-roledescription="carousel"
        aria-label="Learning at Laambad"
      >
        {slides.map((s, n) => (
          <div
            key={s.src + n}
            className={cn("absolute inset-0 transition-opacity duration-1000 ease-out", n === i ? "opacity-100" : "opacity-0")}
            aria-hidden={n !== i}
            role="group"
            aria-roledescription="slide"
            aria-label={`${n + 1} of ${slides.length}`}
          >
            <Image
              src={s.src}
              alt={s.alt}
              fill
              priority={n === 0}
              sizes="100vw"
              className={cn(
                "object-cover object-[70%_center] transition-transform duration-[7000ms] ease-out",
                n === i && !paused ? "scale-[1.05]" : "scale-100",
              )}
            />
          </div>
        ))}
        {/* soft fade behind the text (wide screens) */}
        <div
          className="pointer-events-none absolute inset-0 hidden bg-gradient-to-r from-lb-page from-[3%] via-lb-page/70 via-[20%] to-transparent to-[42%] lg:block"
          aria-hidden
        />
        {slides.length > 1 ? (
          <div className="absolute bottom-3 left-1/2 flex -translate-x-1/2 items-center gap-1 rounded-full bg-[rgba(11,31,58,0.35)] px-2 backdrop-blur-sm lg:bottom-6">
            {slides.map((s, n) => (
              <button
                key={s.src + n}
                type="button"
                onClick={() => go(n)}
                aria-label={`Show picture ${n + 1}`}
                aria-current={n === i}
                className="flex h-8 w-5 items-center justify-center"
              >
                <span
                  className={cn(
                    "block rounded-full transition-all duration-300",
                    n === i ? "h-[10px] w-[10px] bg-lb-orange shadow-[0_0_0_2px_rgba(255,255,255,0.9)]" : "h-2 w-2 bg-white/90 hover:bg-white",
                  )}
                />
              </button>
            ))}
          </div>
        ) : null}
      </div>

      <div className="relative z-10 order-1 mx-auto w-full max-w-[1360px] lg:px-8">
        <div className="flex flex-col items-center px-4 pb-7 pt-8 text-center sm:px-6 sm:pt-10 lg:max-w-[500px] lg:items-start lg:px-0 lg:py-16 lg:text-left xl:max-w-[600px]">
          <span className="inline-flex max-w-full items-center gap-2.5 rounded-[20px] border border-lb-orange/[0.32] bg-lb-card/90 px-3 py-2 text-[11px] font-bold uppercase leading-4 text-lb-ink backdrop-blur-sm sm:text-[13px]">
            <BookOpen className="h-4 w-4 shrink-0 text-lb-accent" aria-hidden />
            <span className="truncate">Practical skills. Real possibilities.</span>
          </span>

          <h1 className="m-0 mt-5 text-balance text-[clamp(2.1rem,1.2rem+3.4vw,3.75rem)] font-extrabold leading-[1.1] tracking-[-0.02em] text-lb-ink">
            Your future starts with a new skill.
          </h1>
          <p className="m-0 mt-5 max-w-[520px] text-[15px] font-medium leading-6 text-lb-soft sm:text-lg sm:leading-8">
            Learn anywhere, at your own pace. Find courses that help you grow.
          </p>

          <div className="mt-8 flex w-full flex-col items-center gap-3.5 sm:w-auto sm:flex-row sm:flex-wrap">
            <LbButton
              href={user ? "/dashboard" : "/register"}
              className="w-full rounded-[14px] py-4 pl-[26px] pr-[22px] text-base shadow-[0_12px_28px_-6px_rgba(255,143,0,0.45)] sm:w-auto"
            >
              {user ? "Continue learning" : "Start learning today"}
            </LbButton>
            <LbButton href="#categories" tone="ghost" arrow={false} className="w-full rounded-[14px] bg-lb-card/90 py-4 text-base sm:w-auto">
              <LayoutGrid className="h-[18px] w-[18px]" aria-hidden />
              Explore categories
            </LbButton>
          </div>

          {learners > 0 ? (
            <div className={cn("mt-8 items-center gap-3.5", numbers.length ? "hidden lg:flex" : "flex")}>
              <span className="flex h-11 w-11 items-center justify-center rounded-full bg-lb-inverse">
                <Users className="h-5 w-5 text-lb-orange" aria-hidden />
              </span>
              <span className="flex flex-col text-left leading-tight">
                <b className="text-base font-bold text-lb-ink">{learners.toLocaleString("en-US")}+ learners</b>
                <span className="text-[13px] font-medium text-lb-soft">already learning with us</span>
              </span>
            </div>
          ) : null}
        </div>
      </div>

      {/* floating pieces over the photo (wide screens) */}
      <div className="pointer-events-none absolute left-[47%] top-[9%] z-10 hidden 2xl:left-[44%] xl:block">
        <ContinueCard />
      </div>
      {numbers.length ? (
        <div className="absolute right-6 top-1/2 z-10 hidden -translate-y-1/2 flex-col gap-3 xl:flex 2xl:right-12">
          {numbers.map((n) => (
            <StatCard key={n.label} {...n} />
          ))}
        </div>
      ) : null}

      {/* phones / tablets: the numbers under the photo */}
      {numbers.length ? (
        <div className="order-3 mx-4 mb-8 mt-4 grid grid-cols-3 gap-2 sm:mx-6 lg:hidden">
          {numbers.map((n) => (
            <div key={n.label} className="flex flex-col items-center rounded-2xl bg-lb-card px-2 py-3 text-center shadow-lb-landing ring-1 ring-lb-line">
              <n.icon className={cn("h-6 w-6", n.tone)} strokeWidth={1.8} aria-hidden />
              <b className="mt-1.5 text-base font-extrabold tabular-nums text-lb-ink sm:text-lg">{n.value.toLocaleString("en-US")}+</b>
              <span className="text-[11px] font-medium text-lb-soft sm:text-xs">{n.label}</span>
            </div>
          ))}
        </div>
      ) : null}
    </section>
  );
}
