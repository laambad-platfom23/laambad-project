"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import Image from "next/image";
import { BookOpen, LayoutGrid, Users } from "lucide-react";
import { useAuthStore } from "@/store/auth-store";
import { useSiteSettings, resolveSiteImage } from "@/hooks/use-site-settings";
import type { SiteImageKey } from "@/lib/laambad-contact";
import { cn } from "@/lib/utils";
import { LbButton } from "./lb-ui";
import { useHomeStats } from "./home-data";

/** A68: the header pictures are set by the admin in Dashboard → Site CMS → "Home header pictures" (up to 5). */
const SLIDE_KEYS: SiteImageKey[] = ["hero_slide_1", "hero_slide_2", "hero_slide_3", "hero_slide_4", "hero_slide_5"];
const AUTOPLAY_MS = 5500;

function useHeroSlides() {
  const { data: settings } = useSiteSettings();
  return useMemo(
    () =>
      SLIDE_KEYS.map((k) => resolveSiteImage(settings, k))
        .filter(Boolean)
        .map((src, n) => ({ src, alt: `Laambad learners — picture ${n + 1}` })),
    [settings],
  );
}

/** Picture carousel: fills its column, dots, autoplay, swipe on touch screens. */
function HeroCarousel({ className }: { className?: string }) {
  const slides = useHeroSlides();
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
          key={s.src + n}
          className={cn("absolute inset-0 transition-opacity duration-700 ease-out", n === i ? "opacity-100" : "opacity-0")}
          aria-hidden={n !== i}
          role="group"
          aria-roledescription="slide"
          aria-label={`${n + 1} of ${count}`}
        >
          <Image
            src={s.src}
            alt={s.alt}
            fill
            priority={n === 0}
            sizes="(max-width: 1024px) 100vw, 640px"
            // A79: a picture link from any website shows as it is (next/image only resizes pictures from known hosts)
            unoptimized={/^https?:\/\//.test(s.src)}
            className={cn("object-cover transition-transform duration-[6000ms] ease-out", n === i && !paused ? "scale-[1.04]" : "scale-100")}
          />
        </div>
      ))}
      {count > 1 ? (
        <div className="absolute inset-x-0 bottom-0 flex h-11 items-center justify-center gap-1 bg-[rgba(11,31,58,0.28)]">
          {slides.map((s, n) => (
            <button
              key={s.src + n}
              type="button"
              onClick={() => go(n)}
              aria-label={`Show picture ${n + 1}`}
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
 * pictures slide on the right. On phones the text comes first and the pictures under it.
 */
export function LbHero() {
  const { data: stats } = useHomeStats();
  const user = useAuthStore((s) => s.user);
  const learners = stats?.students ?? 0;

  return (
    <section className="lb-hero-mesh relative overflow-hidden">
      <div className="mx-auto grid w-full max-w-[1360px] items-center gap-8 px-4 py-8 sm:px-6 sm:py-10 lg:min-h-[calc(100svh-74px)] lg:grid-cols-[minmax(0,1fr)_minmax(0,1.1fr)] lg:gap-12 lg:px-8 lg:py-10">
        <div className="flex flex-col items-center text-center lg:items-start lg:text-left">
          <span className="inline-flex max-w-full items-center gap-2.5 rounded-[20px] border border-lb-orange/[0.32] bg-lb-card px-3 py-2 text-[11px] font-bold uppercase leading-4 text-lb-ink sm:text-[13px]">
            <BookOpen className="h-4 w-4 shrink-0 text-lb-accent" aria-hidden />
            <span className="truncate">Practical skills. Real possibilities.</span>
          </span>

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

          {learners > 0 ? (
            <div className="mt-7 flex items-center gap-3.5">
              <span className="flex h-10 w-10 items-center justify-center rounded-full bg-lb-inverse">
                <Users className="h-[18px] w-[18px] text-lb-orange" aria-hidden />
              </span>
              <span className="flex flex-col text-left leading-tight">
                <b className="text-[15px] font-bold text-lb-ink">{learners.toLocaleString("en-US")}+ learners</b>
                <span className="text-xs font-medium text-lb-soft">already learning with us</span>
              </span>
            </div>
          ) : null}
        </div>

        <HeroCarousel className="aspect-[4/3] sm:aspect-[16/10] lg:aspect-auto lg:h-[min(640px,calc(100svh-150px))] lg:min-h-[420px]" />
      </div>
    </section>
  );
}
