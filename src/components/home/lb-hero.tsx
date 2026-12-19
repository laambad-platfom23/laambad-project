"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { BookOpen, GraduationCap, LayoutGrid, Presentation, Users } from "lucide-react";
import { useAuthStore } from "@/store/auth-store";
import { cn } from "@/lib/utils";
import { LbButton } from "./lb-ui";
import { useHomeStats } from "./home-data";
import { HeroSlideView } from "./lb-hero-slides";
import { HeroShowcase } from "./lb-hero-showcase";
import { heroApi, type HeroSlide } from "@/services/api/hero";

const AUTOPLAY_MS = 6500;

/** A81: the slides come ready from the server (pictures, offers, open registrations, top learners). */
function useHeroSlides() {
  const { data } = useQuery({ queryKey: ["public-hero"], queryFn: heroApi.get, staleTime: 60_000 });
  return data;
}

/** The header carousel: fills its column, dots, autoplay, swipe on touch screens. */
function HeroCarousel({ className }: { className?: string }) {
  const slides: HeroSlide[] = useHeroSlides() ?? [];
  const [i, setI] = useState(0);
  const [paused, setPaused] = useState(false);
  const touchX = useRef<number | null>(null);
  const count = slides.length;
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

  return (
    <div
      className={cn("relative w-full overflow-hidden rounded-3xl bg-lb-muted shadow-lb-media", className)}
      onMouseEnter={() => setPaused(true)}
      onMouseLeave={() => setPaused(false)}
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
          key={s.id + n}
          className={cn("absolute inset-0 transition-opacity duration-700 ease-out", n === i ? "z-[1] opacity-100" : "pointer-events-none opacity-0")}
          aria-hidden={n !== i}
          role="group"
          aria-roledescription="slide"
          aria-label={`${n + 1} of ${count}`}
        >
          <HeroSlideView slide={s} first={n === 0} active={n === i} moving={n === i && !paused} />
        </div>
      ))}
      {count > 1 ? (
        <div className="absolute inset-x-0 bottom-0 z-[2] flex h-11 items-center justify-center gap-1 bg-[rgba(11,31,58,0.28)]">
          {slides.map((s, n) => (
            <button
              key={s.id + n}
              type="button"
              onClick={() => go(n)}
              aria-label={`Show slide ${n + 1}`}
              aria-current={n === i}
              className="flex h-11 w-[21px] items-center justify-center"
            >
              <span
                className={cn(
                  "block rounded-full transition-all duration-300",
                  n === i ? "h-[11px] w-[11px] bg-lb-orange shadow-[0_0_0_2px_rgba(255,255,255,0.9)]" : "h-[9px] w-[9px] bg-white/90 hover:bg-white",
                )}
              />
            </button>
          ))}
        </div>
      ) : null}
    </div>
  );
}

/**
 * Hero (A68): straight under the menu, two columns that fill the screen — the text stays on the left, the
 * slides on the right inside a learning dashboard window (lb-hero-showcase). On phones the text comes first.
 */
export function LbHero() {
  const { data: stats } = useHomeStats();
  const user = useAuthStore((s) => s.user);
  // real numbers only (a number that is 0 is left out)
  const facts = [
    { icon: Users, value: stats?.students ?? 0, label: "learners" },
    { icon: BookOpen, value: stats?.courses ?? 0, label: "courses" },
    { icon: Presentation, value: stats?.instructors ?? 0, label: "instructors" },
  ].filter((f) => f.value > 0);

  return (
    <section className="lb-hero-mesh relative overflow-hidden">
      <div className="mx-auto grid w-full max-w-[1360px] items-center gap-8 px-4 py-8 sm:px-6 sm:py-10 lg:min-h-[min(calc(100svh-74px),860px)] lg:grid-cols-[minmax(0,1fr)_minmax(0,1.1fr)] lg:items-stretch lg:gap-12 lg:px-8 lg:py-10">
        {/* the text is as tall as the dashboard window: the badge at its top, the numbers at its bottom */}
        <div className="flex flex-col items-center text-center lg:items-start lg:justify-between lg:py-6 lg:text-left">
          <span className="inline-flex max-w-full items-center gap-2.5 rounded-[20px] border border-lb-orange/[0.32] bg-lb-card px-3 py-2 text-[11px] font-bold uppercase leading-4 text-lb-ink sm:text-[13px]">
            <GraduationCap className="h-4 w-4 shrink-0 text-lb-accent" aria-hidden />
            <span className="truncate">Practical skills. Real possibilities.</span>
          </span>

          <div className="flex flex-col items-center lg:items-start">
          <h1 className="m-0 mt-4 max-w-[640px] text-balance text-[clamp(2.1rem,1.2rem+3.6vw,3.5rem)] font-extrabold leading-[1.14] tracking-[-0.02em] text-lb-ink">
            Your future starts with a new skill.
          </h1>
          <p className="m-0 mt-4 max-w-[560px] text-[15px] font-medium leading-6 text-lb-soft sm:text-[17px] sm:leading-7">
            Learn anywhere, at your own pace. Find courses that help you grow.
          </p>

          <div className="mt-7 flex w-full flex-col items-center gap-3.5 sm:w-auto sm:flex-row sm:flex-wrap">
            <LbButton
              href={user ? "/dashboard" : "/register"}
              className="w-full rounded-[14px] py-4 pl-[26px] pr-[22px] text-base shadow-[0_12px_28px_-6px_rgba(255,143,0,0.45)] sm:w-auto"
            >
              {user ? "Continue learning" : "Start learning today"}
            </LbButton>
            <LbButton href="#categories" tone="ghost" arrow={false} className="w-full rounded-[14px] py-4 text-base sm:w-auto">
              <LayoutGrid className="h-[18px] w-[18px]" aria-hidden />
              Explore categories
            </LbButton>
          </div>

          </div>

          {facts.length ? (
            <div className="mt-8 grid w-full max-w-[560px] grid-cols-3 divide-x divide-lb-line rounded-[20px] border border-lb-line bg-lb-card px-2 py-4 shadow-lb-landing lg:mt-10">
              {facts.map(({ icon: Icon, value, label }) => (
                <div key={label} className="flex min-w-0 flex-col items-center gap-1 px-2 sm:flex-row sm:justify-center sm:gap-3">
                  <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-lb-inverse">
                    <Icon className="h-[18px] w-[18px] text-lb-orange" aria-hidden />
                  </span>
                  <span className="flex min-w-0 flex-col items-center leading-tight sm:items-start">
                    <b className="text-[17px] font-extrabold tabular-nums text-lb-ink sm:text-[20px]">{value.toLocaleString("en-US")}+</b>
                    <span className="text-xs font-medium text-lb-soft">{label}</span>
                  </span>
                </div>
              ))}
            </div>
          ) : null}
        </div>

        {/* the slides inside a "Laambad dashboard" window: time, greeting, streak, top learners, up next */}
        <HeroShowcase className="lg:min-h-[560px]">
          <HeroCarousel className="absolute inset-0 rounded-[18px] shadow-none" />
        </HeroShowcase>
      </div>
    </section>
  );
}
