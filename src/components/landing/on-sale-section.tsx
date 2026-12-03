"use client";

/**
 * A44 — "Discounts" on the home page: courses whose price is lowered right now (a sale price or a running
 * campaign), biggest discount first, with the old price crossed out and the % off. Hidden when nothing is on sale.
 */
import Link from "next/link";
import { useQuery } from "@tanstack/react-query";
import { BookOpen, ChevronRight, Percent, Users } from "lucide-react";
import { coursesApi } from "@/services/api/courses";
import type { Course } from "@/types";
import { cn } from "@/lib/utils";
import { Reveal } from "@/components/ui/reveal";
import { CatalogPrice, FeaturedCourseCardHeader } from "@/components/landing/featured-courses";

function percentOff(c: Course) {
  const p = c.active_pricing;
  if (!p || p.is_free || !(p.price > 0)) return 0;
  const eff = p.effective_amount ?? p.price;
  return Math.round(((p.price - eff) / p.price) * 100);
}

export function OnSaleSection() {
  const { data } = useQuery({
    queryKey: ["public-courses", "on-sale"],
    queryFn: () => coursesApi.onSale(8).then((r) => r.data),
    staleTime: 60 * 1000,
  });
  const courses = data?.data ?? [];
  if (!courses.length) return null;
  const best = Math.max(...courses.map(percentOff));

  return (
    <section id="discounts" className="relative overflow-hidden border-t border-brand-navy/10 bg-brand-orange/[0.04] py-14 dark:border-white/10 dark:bg-brand-navy-ink sm:py-16">
      <div className="relative mx-auto max-w-7xl px-4 sm:px-6">
        <Reveal className="mb-8 flex flex-col gap-4 sm:mb-10 sm:flex-row sm:items-end sm:justify-between">
          <div className="max-w-2xl">
            <p className="inline-flex items-center gap-1.5 rounded-full bg-brand-orange px-3 py-1 text-xs font-bold uppercase tracking-[0.15em] text-white">
              <Percent className="h-3.5 w-3.5" /> Discounts{best > 0 ? ` · up to ${best}% off` : ""}
            </p>
            <h2 className="mt-3 text-2xl font-extrabold tracking-tight text-brand-navy dark:text-white sm:text-3xl">Courses on sale now</h2>
            <p className="mt-2 text-base leading-relaxed text-[#0A1830]/90 dark:text-white/90">Koorsooyin qiimo dhimis leh — ka faa&apos;iideyso inta uu socdo.</p>
          </div>
          {data && data.total > courses.length ? (
            <Link
              href="/courses"
              className="group inline-flex shrink-0 items-center gap-2 self-start rounded-full border-2 border-brand-navy bg-white px-5 py-2.5 text-sm font-semibold text-brand-navy shadow-sm transition hover:bg-brand-navy hover:text-white dark:border-white dark:bg-white dark:text-brand-navy sm:self-auto"
            >
              All courses
              <ChevronRight className="h-4 w-4 transition group-hover:translate-x-0.5" aria-hidden />
            </Link>
          ) : null}
        </Reveal>

        <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-4 lg:gap-6">
          {courses.map((course, index) => {
            const pct = percentOff(course);
            return (
              <Reveal key={course.id} delay={index * 60}>
                <Link
                  href={`/courses/${encodeURIComponent(course.slug)}`}
                  className={cn(
                    "group/card relative flex h-full flex-col overflow-hidden rounded-2xl border bg-white shadow-md transition-all duration-300",
                    "border-brand-orange/25 hover:-translate-y-1.5 hover:border-brand-orange/60 hover:shadow-xl",
                    "dark:border-white/20 dark:bg-brand-navy-deep"
                  )}
                >
                  <div className="relative overflow-hidden">
                    <FeaturedCourseCardHeader course={course} index={index} />
                    {pct > 0 ? (
                      <span className="absolute right-3 top-3 rounded-full bg-brand-orange px-2.5 py-1 text-xs font-extrabold text-white shadow">-{pct}%</span>
                    ) : null}
                  </div>
                  <div className="flex flex-1 flex-col border-t border-brand-navy/10 p-4 dark:border-white/15 sm:p-5">
                    <h3 className="line-clamp-2 min-h-[2.5rem] text-[15px] font-bold leading-snug text-[#0f172a] dark:text-white">{course.title}</h3>
                    <p className="mt-1.5 line-clamp-1 text-xs font-medium text-[#64748b] dark:text-white/75">{course.instructor_name || "Instructor"}</p>
                    <div className="mt-3 flex flex-wrap items-center gap-x-3 gap-y-1 text-[11px] font-medium text-[#64748b] dark:text-white/70">
                      <span className="inline-flex items-center gap-1">
                        <Users className="h-3.5 w-3.5 text-brand-navy dark:text-white" />
                        {(course.enrollment_count ?? 0).toLocaleString()} enrolled
                      </span>
                      <span className="inline-flex items-center gap-1">
                        <BookOpen className="h-3.5 w-3.5 text-brand-navy dark:text-white" />
                        {course.lesson_count ?? 0} lessons
                      </span>
                    </div>
                    <div className="mt-auto pt-4">
                      <span className="inline-flex w-full items-center justify-between rounded-lg bg-brand-orange/10 px-3 py-2 text-sm font-bold tabular-nums text-brand-navy dark:bg-white/15 dark:text-white">
                        <span className="text-[10px] font-semibold uppercase tracking-wider text-brand-orange">Sale</span>
                        <CatalogPrice course={course} />
                      </span>
                    </div>
                  </div>
                </Link>
              </Reveal>
            );
          })}
        </div>
      </div>
    </section>
  );
}
