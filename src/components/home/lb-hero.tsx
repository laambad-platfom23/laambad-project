"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import Image from "next/image";
import { BookOpen, LayoutGrid, Users } from "lucide-react";
import { useAuthStore } from "@/store/auth-store";
import { cn } from "@/lib/utils";
import { LbButton } from "./lb-ui";
import { useHomeStats } from "./home-data";

const SLIDES = [
  { src: "/images/home/hero-slide-1.webp", alt: "Learners discussing a lesson around a laptop" },
  { src: "/images/home/hero-slide-2.webp", alt: "An instructor helping a group of learners in a classroom" },
  { src: "/images/home/hero-slide-3.webp", alt: "An instructor guiding two learners through their notes" },
];
const AUTOPLAY_MS = 5500;

/** Hero image carousel (Figma "Laambad · Hero image carousel"): 3 photos, dots, autoplay, swipe on touch screens. */
function HeroCarousel() {
  const [i, setI] = useState(1);
  const [paused, setPaused] = useState(false);
  const touchX = useRef<number | null>(null);
  const go = useCallback((n: number) => setI((n + SLIDES.length) % SLIDES.length), []);

  useEffect(() => {
    if (paused) return;
    if (window.matchMedia?.("(prefers-reduced-motion: reduce)").matches) return;
    const t = window.setTimeout(() => go(i + 1), AUTOPLAY_MS);
    return () => window.clearTimeout(t);
  }, [i, paused, go]);

  return (
    <div
      className="relative mx-auto aspect-[4/3] w-full max-w-[921px] overflow-hidden rounded-3xl shadow-lb-media sm:aspect-[16/9] sm:rounded-[29px] lg:aspect-[921/391]"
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
      {SLIDES.map((s, n) => (
        <div
          key={s.src}
          className={cn("absolute inset-0 transition-opacity duration-700 ease-out", n === i ? "opacity-100" : "opacity-0")}
          aria-hidden={n !== i}
          role="group"
          aria-roledescription="slide"
          aria-label={`${n + 1} of ${SLIDES.length}`}
        >
          <Image
            src={s.src}
            alt={s.alt}
            fill
            priority={n === 1}
            sizes="(max-width: 1024px) 100vw, 921px"
            className={cn("object-cover transition-transform duration-[6000ms] ease-out", n === i && !paused ? "scale-[1.04]" : "scale-100")}
          />
        </div>
      ))}
      {/* the original photo overlay */}
      <div className="pointer-events-none absolute inset-0 bg-[rgba(30,30,30,0.3)]" aria-hidden />
      <div className="absolute inset-x-0 bottom-0 flex h-11 items-center justify-center gap-1">
        {SLIDES.map((s, n) => (
          <button
            key={s.src}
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
    </div>
  );
}

/** Hero "Centered learner" (Figma "Hero / 02"): eyebrow, title, subtitle, two actions, live learner count, carousel. */
export function LbHero() {
  const { data: stats } = useHomeStats();
  const user = useAuthStore((s) => s.user);
  const learners = stats?.students ?? 0;

  return (
    <section className="lb-hero-mesh relative -mt-16 overflow-hidden pt-16 sm:-mt-[72px] sm:pt-[72px] lg:-mt-20 lg:pt-20">
      <div className="relative z-[1] mx-auto flex w-full max-w-[1280px] flex-col items-center px-4 pb-14 pt-8 sm:px-6 sm:pb-16 sm:pt-10 lg:px-16 lg:pb-[72px]">
        <span className="inline-flex max-w-full items-center gap-2.5 rounded-[20px] border border-lb-orange/[0.32] bg-lb-card px-3 py-2 text-[11px] font-bold uppercase leading-4 text-lb-ink sm:text-[13px]">
          <BookOpen className="h-4 w-4 shrink-0 text-lb-accent" aria-hidden />
          <span className="truncate">Practical skills. Real possibilities.</span>
        </span>

        <h1 className="m-0 mt-4 max-w-[1000px] text-balance text-center text-[clamp(2.25rem,1.2rem+4.4vw,3.5625rem)] font-extrabold leading-[1.16] tracking-[-0.02em] text-lb-ink">
          Your future starts
          <br className="hidden sm:block" /> with a new skill.
        </h1>
        <p className="m-0 mt-4 max-w-[850px] text-center text-[15px] font-medium leading-6 text-lb-soft sm:text-[17px]">
          Learn anywhere, at your own pace. Find courses that help you grow.
        </p>

        <div className="mt-6 flex w-full flex-col items-center gap-3.5 sm:w-auto sm:flex-row sm:flex-wrap sm:justify-center">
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
          {learners > 0 ? (
            <div className="flex items-center gap-3.5 pt-1 sm:pt-0">
              <span className="hidden h-9 w-px bg-lb-inverse/15 dark:bg-white/15 sm:block" aria-hidden />
              <span className="flex h-10 w-10 items-center justify-center rounded-full bg-lb-inverse">
                <Users className="h-[18px] w-[18px] text-lb-orange" aria-hidden />
              </span>
              <span className="flex flex-col leading-tight">
                <b className="text-[15px] font-bold text-lb-ink">{learners.toLocaleString("en-US")}+ learners</b>
                <span className="text-xs font-medium text-lb-soft">already learning with us</span>
              </span>
            </div>
          ) : null}
        </div>

        <div className="mt-8 w-full sm:mt-9">
          <HeroCarousel />
        </div>
      </div>
    </section>
  );
}
