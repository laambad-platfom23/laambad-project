"use client";

import Link from "next/link";
import { ArrowRight } from "lucide-react";
import { usePublicCategories } from "@/hooks/use-public-categories";
import { categoryIcon, subjectCategories } from "@/lib/category-display";
import { Skeleton } from "@/components/ui/skeleton";
import { Eyebrow, LbButton, Reveal } from "./lb-ui";

const SHOWN = 9;

/**
 * "Explore by category" (Figma "Explore by category · Navy"): navy in both themes, the 9 subject categories with
 * the most courses. Hover: the tile turns orange, the arrow turns to point right, orange glow.
 */
export function LbCategories() {
  const { data, isLoading } = usePublicCategories();
  const all = subjectCategories(data);
  const shown = all.slice(0, SHOWN);

  return (
    <section id="categories" className="relative scroll-mt-24 overflow-hidden bg-lb-navy py-16 sm:py-20 lg:py-[88px]">
      {/* glows (orange top right, soft blue bottom left) */}
      <div className="pointer-events-none absolute -right-40 -top-56 h-[520px] w-[520px] rounded-full bg-[radial-gradient(closest-side,rgba(255,143,0,0.16),transparent)]" aria-hidden />
      <div className="pointer-events-none absolute -left-40 top-[420px] h-[380px] w-[380px] rounded-full bg-[radial-gradient(closest-side,rgba(111,141,184,0.18),transparent)]" aria-hidden />

      <div className="relative mx-auto flex w-full max-w-[1088px] flex-col gap-10 px-4 sm:px-6 lg:flex-row lg:gap-10 lg:px-8">
        <Reveal className="flex flex-col items-start gap-5 lg:w-[300px] lg:shrink-0">
          <Eyebrow>Course categories</Eyebrow>
          <h2 className="m-0 text-[clamp(1.875rem,1.35rem+2.2vw,2.75rem)] font-bold leading-[1.18] tracking-[-0.02em] text-white">
            Explore by <span className="text-lb-orange">category</span>
          </h2>
          <p lang="so" className="m-0 max-w-[420px] text-[17px] leading-[26px] text-white/[0.72]">
            {all.length ? `${all.length} qaybood oo koorsooyin ah.` : "Qaybaha koorsooyinka."} Dooro halka aad ku korayso oo bilow waxbarasho.
          </p>
          <LbButton href="/courses" className="mt-2 py-3.5 pl-[22px] pr-[18px]">
            All categories
          </LbButton>
        </Reveal>

        <div className="grid flex-1 grid-cols-2 gap-3 sm:grid-cols-3 sm:gap-5">
          {isLoading
            ? Array.from({ length: SHOWN }).map((_, i) => <Skeleton key={i} className="h-[180px] rounded-[20px] bg-white/10 sm:h-[216px]" />)
            : shown.map((c, n) => {
                const Icon = categoryIcon(c.name);
                return (
                  <Reveal key={c.id} delay={(n % 3) * 70} className="h-full">
                    <Link
                      href={`/courses?category=${encodeURIComponent(c.slug)}`}
                      className="group flex h-full min-h-[176px] flex-col justify-between gap-4 rounded-[20px] border border-white/10 bg-white/[0.05] p-4 text-white transition-[background-color,border-color,box-shadow,transform] duration-300 hover:-translate-y-1 hover:border-lb-orange hover:bg-lb-orange hover:text-lb-navy hover:shadow-[0_18px_36px_-10px_rgba(255,143,0,0.55)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-lb-orange sm:min-h-[216px] sm:p-[22px]"
                    >
                      <span className="flex flex-col gap-4 sm:gap-[18px]">
                        <span className="flex h-11 w-11 items-center justify-center rounded-[14px] bg-lb-orange/[0.14] text-lb-orange transition-colors duration-300 group-hover:bg-lb-navy/[0.12] group-hover:text-lb-navy sm:h-[52px] sm:w-[52px]">
                          <Icon className="h-[22px] w-[22px] sm:h-[26px] sm:w-[26px]" strokeWidth={1.8} aria-hidden />
                        </span>
                        <span className="line-clamp-3 text-[15px] font-semibold leading-[21px] sm:text-[17px] sm:leading-[23px]">{c.name}</span>
                      </span>
                      <span className="flex items-center justify-between gap-2">
                        <span className="text-[13px] font-medium leading-5 text-white/65 transition-colors group-hover:text-lb-navy/75 sm:text-sm">
                          {c.course_count} {c.course_count === 1 ? "course" : "courses"}
                        </span>
                        <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-white text-lb-navy transition-colors duration-300 group-hover:bg-lb-navy group-hover:text-lb-orange">
                          <ArrowRight className="h-[18px] w-[18px] -rotate-45 transition-transform duration-300 group-hover:rotate-0" aria-hidden />
                        </span>
                      </span>
                    </Link>
                  </Reveal>
                );
              })}
        </div>
      </div>
    </section>
  );
}
