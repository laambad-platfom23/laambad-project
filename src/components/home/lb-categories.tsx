"use client";

import Link from "next/link";
import { ArrowRight } from "lucide-react";
import { usePublicCategories } from "@/hooks/use-public-categories";
import { categoryIcon, subjectCategories } from "@/lib/category-display";
import { Skeleton } from "@/components/ui/skeleton";
import { Eyebrow, LbButton, Reveal } from "./lb-ui";

const SHOWN = 9;

/**
 * "Explore by category" (Figma "Explore by category · Navy"), slim version (A63): navy in both themes, the title row on
 * top and the 9 subject categories with the most courses as compact one-line cards (icon, name, course count, arrow).
 * Hover: the icon turns orange, the card lifts slightly and the arrow slides right.
 */
export function LbCategories() {
  const { data, isLoading } = usePublicCategories();
  const all = subjectCategories(data);
  const shown = all.slice(0, SHOWN);

  return (
    <section id="categories" className="relative scroll-mt-24 overflow-hidden bg-lb-navy py-12 sm:py-14 lg:py-16">
      {/* soft glows (orange top right, blue bottom left) */}
      <div className="pointer-events-none absolute -right-40 -top-56 h-[460px] w-[460px] rounded-full bg-[radial-gradient(closest-side,rgba(255,143,0,0.14),transparent)]" aria-hidden />
      <div className="pointer-events-none absolute -bottom-40 -left-40 h-[360px] w-[360px] rounded-full bg-[radial-gradient(closest-side,rgba(111,141,184,0.16),transparent)]" aria-hidden />

      <div className="relative mx-auto flex w-full max-w-[1180px] flex-col gap-8 px-4 sm:px-6 lg:px-8">
        <Reveal className="flex flex-col gap-5 sm:flex-row sm:items-end sm:justify-between">
          <div className="flex flex-col items-start gap-3">
            <Eyebrow>Course categories</Eyebrow>
            <h2 className="m-0 text-[clamp(1.75rem,1.3rem+1.8vw,2.5rem)] font-bold leading-[1.15] tracking-[-0.02em] text-white">
              Explore by <span className="text-lb-orange">category</span>
            </h2>
            <p lang="so" className="m-0 max-w-[520px] text-[15px] leading-6 text-white/70 sm:text-base">
              {all.length ? `${all.length} qaybood oo koorsooyin ah.` : "Qaybaha koorsooyinka."} Dooro halka aad ku korayso oo bilow waxbarasho.
            </p>
          </div>
          <LbButton href="/courses" className="shrink-0 self-start py-3 pl-5 pr-4 sm:self-auto">
            All categories
          </LbButton>
        </Reveal>

        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3 lg:gap-4">
          {isLoading
            ? Array.from({ length: SHOWN }).map((_, i) => <Skeleton key={i} className="h-[76px] rounded-2xl bg-white/10" />)
            : shown.map((c, n) => {
                const Icon = categoryIcon(c.name);
                return (
                  <Reveal key={c.id} delay={(n % 3) * 60}>
                    <Link
                      href={`/courses?category=${encodeURIComponent(c.slug)}`}
                      className="group flex h-[76px] items-center gap-3.5 rounded-2xl border border-white/10 bg-white/[0.04] px-4 text-white transition-[background-color,border-color,box-shadow,transform] duration-300 hover:-translate-y-0.5 hover:border-lb-orange/70 hover:bg-white/[0.07] hover:shadow-[0_14px_30px_-14px_rgba(255,143,0,0.55)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-lb-orange"
                    >
                      <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-lb-orange/[0.14] text-lb-orange transition-colors duration-300 group-hover:bg-lb-orange group-hover:text-lb-navy">
                        <Icon className="h-[22px] w-[22px]" strokeWidth={1.8} aria-hidden />
                      </span>
                      <span className="flex min-w-0 flex-1 flex-col gap-0.5">
                        <span className="truncate text-[15px] font-semibold leading-5">{c.name}</span>
                        <span className="text-[13px] leading-[18px] text-white/60">
                          {c.course_count} {c.course_count === 1 ? "course" : "courses"}
                        </span>
                      </span>
                      <ArrowRight
                        className="h-[18px] w-[18px] shrink-0 text-white/40 transition-[color,transform] duration-300 group-hover:translate-x-1 group-hover:text-lb-orange"
                        aria-hidden
                      />
                    </Link>
                  </Reveal>
                );
              })}
        </div>
      </div>
    </section>
  );
}
