"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { ArrowRight, Play } from "lucide-react";
import type { Course } from "@/types";
import { CatalogPrice, FeaturedCourseCardHeader } from "@/components/landing/featured-courses";
import { Skeleton } from "@/components/ui/skeleton";
import { cn } from "@/lib/utils";
import { useHomeCourses } from "./home-data";

const MAX_CHIPS = 6;
const MAX_CARDS = 8;

/** "Popular courses": category chips (from the courses themselves) filter the grid below. */
export function HomeCourses() {
  const { data, isLoading, isError } = useHomeCourses();
  const all = useMemo(() => data?.data ?? [], [data]);
  const [cat, setCat] = useState<string>("all");

  const chips = useMemo(() => {
    const counts = new Map<string, { name: string; slug: string; n: number }>();
    for (const c of all) {
      const k = c.category;
      if (!k?.slug) continue;
      const row = counts.get(k.slug) ?? { name: k.name, slug: k.slug, n: 0 };
      row.n += 1;
      counts.set(k.slug, row);
    }
    return [...counts.values()].sort((a, b) => b.n - a.n).slice(0, MAX_CHIPS);
  }, [all]);

  const shown = (cat === "all" ? all : all.filter((c) => c.category?.slug === cat)).slice(0, MAX_CARDS);
  const allHref = cat === "all" ? "/courses" : `/courses?category=${encodeURIComponent(cat)}`;

  return (
    <section id="courses" className="mx-auto max-w-[1240px] scroll-mt-24 px-4 pb-12 pt-20 sm:px-6 sm:pt-24">
      <div className="mb-6 flex flex-wrap items-end justify-between gap-4">
        <div>
          <span className="text-[13px] font-bold tracking-[0.05em] text-[var(--lb-accent-text)]">EXPLORE</span>
          <h2 className="mt-2 text-[clamp(2rem,1.4rem+2vw,2.75rem)] font-bold leading-tight">Popular courses</h2>
        </div>
        <Link href={allHref} className="group inline-flex items-center gap-2 font-bold text-[var(--lb-text)] hover:text-brand-orange">
          All courses <ArrowRight className="h-4 w-4 transition-transform group-hover:translate-x-0.5" aria-hidden />
        </Link>
      </div>

      {chips.length > 1 ? (
        <div className="mb-7 flex flex-wrap gap-2.5" role="group" aria-label="Filter by category">
          {[{ name: "All", slug: "all" }, ...chips].map((c) => {
            const on = cat === c.slug;
            return (
              <button
                key={c.slug}
                type="button"
                aria-pressed={on}
                onClick={() => setCat(c.slug)}
                className={cn(
                  "rounded-full border px-[18px] py-[11px] text-sm font-semibold transition-colors",
                  on
                    ? "border-brand-orange bg-brand-orange text-white"
                    : "border-[var(--lb-line)] bg-transparent text-[var(--lb-text)] hover:bg-[var(--lb-surface2)]",
                )}
              >
                {c.name}
              </button>
            );
          })}
        </div>
      ) : null}

      {isLoading ? (
        <div className="grid grid-cols-[repeat(auto-fill,minmax(260px,1fr))] gap-[22px]">
          {Array.from({ length: 4 }).map((_, i) => (
            <div key={i} className="overflow-hidden rounded-[20px] border border-[var(--lb-line)] bg-[var(--lb-surface)]">
              <Skeleton className="aspect-[16/10] w-full rounded-none" />
              <div className="space-y-2.5 p-[18px]">
                <Skeleton className="h-4 w-full" />
                <Skeleton className="h-3 w-2/3" />
              </div>
            </div>
          ))}
        </div>
      ) : isError ? (
        <p className="rounded-[20px] border border-dashed border-[var(--lb-line)] px-4 py-10 text-center text-[var(--lb-muted)]">
          Could not load courses. Check your connection or try again later.
        </p>
      ) : shown.length === 0 ? (
        <p className="rounded-[20px] border border-dashed border-[var(--lb-line)] px-4 py-10 text-center text-[var(--lb-muted)]">
          No published courses yet.
        </p>
      ) : (
        <div className="grid grid-cols-[repeat(auto-fill,minmax(260px,1fr))] gap-[22px]">
          {shown.map((course, i) => (
            <CourseCard key={course.id} course={course} index={i} />
          ))}
        </div>
      )}
    </section>
  );
}

function CourseCard({ course, index }: { course: Course; index: number }) {
  const lessons = course.lesson_count ?? 0;
  return (
    <Link
      href={`/courses/${encodeURIComponent(course.slug)}`}
      className="group flex flex-col overflow-hidden rounded-[20px] border border-[var(--lb-line)] bg-[var(--lb-surface)] text-[var(--lb-text)] transition duration-300 hover:-translate-y-1 hover:border-brand-orange/50 hover:text-[var(--lb-text)] hover:shadow-[0_18px_40px_-24px_rgba(5,32,62,0.55)]"
    >
      <div className="relative [&>div]:aspect-[16/10] [&>div]:h-auto [&>div]:min-h-0">
        <FeaturedCourseCardHeader course={course} index={index} />
        <span className="pointer-events-none absolute inset-0 flex items-center justify-center" aria-hidden>
          <span className="flex h-14 w-14 items-center justify-center rounded-full bg-white shadow-lg transition-transform duration-300 group-hover:scale-110">
            <Play className="ml-0.5 h-[22px] w-[22px] fill-brand-orange text-brand-orange" />
          </span>
        </span>
      </div>
      <div className="flex flex-1 flex-col gap-2 p-[18px]">
        <h3 className="m-0 line-clamp-2 text-lg font-bold leading-[1.3]">{course.title}</h3>
        <span className="line-clamp-1 text-sm text-[var(--lb-muted)]">
          {course.instructor_name || "Instructor"} · {lessons} {lessons === 1 ? "lesson" : "lessons"}
        </span>
        <div className="mt-auto flex items-center justify-between gap-3 border-t border-[var(--lb-line)] pt-3.5 font-bold">
          <CatalogPrice course={course} className="tabular-nums" />
          <span className="shrink-0 text-sm text-[var(--lb-accent-text)]">Enroll →</span>
        </div>
      </div>
    </Link>
  );
}
