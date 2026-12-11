"use client";

import { InstructorName } from "@/components/courses/instructor-name";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { ArrowLeft, ArrowRight, BookOpen, Star, Users } from "lucide-react";
import type { Course } from "@/types";
import { courseCoverRawUrl, publicCourseCoverImageUrlFromRaw } from "@/lib/course-cover";
import { useAuthenticatedImageSrc } from "@/hooks/use-authenticated-image-src";
import { categoryIcon } from "@/lib/category-display";
import { Skeleton } from "@/components/ui/skeleton";
import { DiscountBadge } from "@/components/courses/discount-badge";
import { cn } from "@/lib/utils";
import { Container, Eyebrow, Face, LbButton, SectionTitle } from "./lb-ui";
import { useHomeCourses, useHomeStats } from "./home-data";

const MAX = 12;
/** A79: 6 courses at a time (3 × 2 on a computer, 2 × 3 on a tablet, 6 one under the other on a phone) */
const PER_PAGE = 6;

/** $29 / $12.50 (USD); other currencies keep their code */
function money(minor: number, currency: string) {
  const v = minor / 100;
  const n = Number.isInteger(v) ? String(v) : v.toFixed(2);
  return currency.toUpperCase() === "USD" ? `$${n}` : `${currency.toUpperCase()} ${n}`;
}

function Cover({ course }: { course: Course }) {
  const raw = courseCoverRawUrl(course);
  const publicUrl = publicCourseCoverImageUrlFromRaw(raw);
  const [publicFailed, setPublicFailed] = useState(false);
  const [broken, setBroken] = useState(false);
  useEffect(() => {
    setPublicFailed(false);
    setBroken(false);
  }, [course.id, raw]);
  const { displaySrc } = useAuthenticatedImageSrc(publicUrl && !publicFailed ? null : raw);
  const src = publicUrl && !publicFailed ? publicUrl : displaySrc;

  if (!raw || !src || broken) {
    const Icon = categoryIcon(course.category?.name ?? "");
    return (
      <div className="flex h-full w-full items-center justify-center bg-lb-navy">
        <Icon className="h-12 w-12 text-white/25" strokeWidth={1.3} aria-hidden />
      </div>
    );
  }
  return (
    // eslint-disable-next-line @next/next/no-img-element -- course covers come from several hosts
    <img
      src={src}
      alt=""
      loading="lazy"
      referrerPolicy="no-referrer"
      className="h-full w-full object-cover transition-transform duration-500 group-hover:scale-[1.08]"
      onError={() => (publicUrl && !publicFailed ? setPublicFailed(true) : setBroken(true))}
    />
  );
}

/** Course card (Figma "Laambad · Course Card"); hover: orange border, lift, image zoom, orange Enroll button. */
function CourseCard({ course, trending }: { course: Course; trending: boolean }) {
  const href = `/courses/${encodeURIComponent(course.slug)}`;
  const p = course.active_pricing;
  const effective = p ? (p.effective_amount ?? p.price) : 0;
  const free = !!p?.is_free || (!!p && effective <= 0);
  const cur = p?.currency || "USD";
  const discounted = !!p && !free && p.price > effective;
  const students = course.enrollment_count ?? 0;
  const lessons = course.lesson_count ?? 0;
  const instructor = course.instructor_name || "Laambad";
  const rating = course.rating;

  return (
    <article className="group relative flex h-full flex-col gap-4 rounded-[20px] border border-lb-line bg-lb-card px-3 pb-4 pt-3 shadow-lb-landing transition-[border-color,box-shadow,transform] duration-300 hover:-translate-y-1 hover:border-lb-orange/50 hover:shadow-lb-hover">
      <div className="relative aspect-[304/184] overflow-hidden rounded-[14px] bg-lb-muted">
        <Cover course={course} />
        <div className="absolute inset-0 bg-lb-navy/0 transition-colors group-hover:bg-lb-navy/[0.12]" aria-hidden />
        {/* trending + category (A82: the % off sits on the price line) */}
        <div className="absolute inset-x-3 top-3 flex items-start justify-between gap-2">
          <span className="flex min-w-0 flex-wrap items-start gap-1.5">
            {trending ? (
              <span className="inline-flex shrink-0 items-center gap-1.5 rounded-full bg-lb-navy px-2.5 py-[5px] text-xs font-semibold leading-none text-white">
                <span className="h-1.5 w-1.5 rounded-full bg-lb-orange" aria-hidden />
                Trending
              </span>
            ) : null}
            {course.category?.name ? (
              <span className="max-w-full truncate rounded-full bg-white/[0.92] px-2.5 py-[5px] text-xs font-semibold leading-none text-lb-navy">
                {course.category.name}
              </span>
            ) : null}
          </span>
        </div>
      </div>

      <div className="flex flex-1 flex-col gap-3 px-1">
        <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-[13px] font-medium text-lb-soft">
          {lessons > 0 ? (
            <span className="inline-flex items-center gap-1.5">
              <BookOpen className="h-4 w-4 text-lb-orange" aria-hidden />
              {lessons} {lessons === 1 ? "Lesson" : "Lessons"}
            </span>
          ) : null}
          <span className="inline-flex items-center gap-1.5">
            <Users className="h-4 w-4 text-lb-orange" aria-hidden />
            {students.toLocaleString("en-US")} Enrolled
          </span>
        </div>

        <h3 className="m-0 line-clamp-2 min-h-12 text-lg font-semibold leading-6 text-lb-ink">
          <Link href={href} className="text-lb-ink after:absolute after:inset-0 after:rounded-[20px] after:content-[''] hover:text-lb-ink">
            {course.title}
          </Link>
        </h3>

        <div className="flex items-center gap-2">
          <Face name={instructor} src={course.instructor_avatar_url} className="h-7 w-7 text-[10px]" />
          <InstructorName id={course.instructor_name ? course.instructor_id : null} name={instructor} className="min-w-0 flex-1 truncate text-sm font-medium text-lb-soft" />
          {rating && rating.count > 0 ? (
            <span className="inline-flex shrink-0 items-center gap-1">
              <Star className="h-3.5 w-3.5 fill-lb-orange text-lb-orange" aria-hidden />
              <b className="text-sm font-semibold text-lb-ink">{rating.average.toFixed(1)}</b>
              <span className="text-[13px] text-lb-soft">({rating.count})</span>
            </span>
          ) : null}
        </div>

        <div className="mt-auto h-px bg-lb-muted" aria-hidden />

        <div className="flex items-center justify-between gap-3">
          <span className="flex min-w-0 flex-wrap items-baseline gap-x-2 gap-y-1">
            <b className="text-[22px] font-bold leading-none text-lb-ink tabular-nums">{!p ? "—" : free ? "Free" : money(effective, cur)}</b>
            {discounted ? <s className="text-sm font-medium text-lb-soft tabular-nums">{money(p!.price, cur)}</s> : null}
            {/* A82: the % off next to the price, in the badge colour */}
            <DiscountBadge course={course} className="self-center px-2 py-1 text-[11px] shadow-none ring-0" />
          </span>
          <span className="relative z-[1] inline-flex shrink-0 items-center gap-2 rounded-[10px] bg-lb-inverse py-2.5 pl-4 pr-3.5 text-sm font-semibold text-white transition-colors duration-300 group-hover:bg-lb-orange group-hover:text-lb-navy">
            Enroll now
            <ArrowRight className="h-4 w-4" aria-hidden />
          </span>
        </div>
      </div>
    </article>
  );
}

/** "Featured Courses" (Figma "Featured Courses · Carousel"): the most enrolled published courses, swipe / arrows / dots. */
export function LbFeatured() {
  const { data, isLoading, isError } = useHomeCourses();
  const { data: stats } = useHomeStats();
  const courses = useMemo(
    () => [...(data?.data ?? [])].sort((a, b) => (b.enrollment_count ?? 0) - (a.enrollment_count ?? 0)).slice(0, MAX),
    [data],
  );
  const groups = useMemo(() => {
    const out: Course[][] = [];
    for (let i = 0; i < courses.length; i += PER_PAGE) out.push(courses.slice(i, i + PER_PAGE));
    return out;
  }, [courses]);
  const track = useRef<HTMLDivElement>(null);
  const [page, setPage] = useState(0);
  const [pages, setPages] = useState(1);

  const measure = useCallback(() => {
    const el = track.current;
    // A79: not laid out yet (width 0) → nothing to measure (n would be Infinity and break the dots)
    if (!el || el.clientWidth < 1) return;
    const n = Math.min(Math.max(1, groups.length), Math.max(1, Math.ceil((el.scrollWidth - 4) / el.clientWidth)));
    setPages(n);
    setPage(Math.min(n - 1, Math.round(el.scrollLeft / el.clientWidth)));
  }, [groups.length]);

  useEffect(() => {
    measure();
    window.addEventListener("resize", measure);
    return () => window.removeEventListener("resize", measure);
  }, [measure, courses.length]);

  const scrollTo = (n: number) => {
    const el = track.current;
    if (!el) return;
    const p = Math.max(0, Math.min(pages - 1, n));
    el.scrollTo({ left: p * el.clientWidth, behavior: "smooth" });
  };

  const total = stats?.courses ?? data?.total ?? 0;
  const arrow =
    "flex h-[42px] w-[42px] items-center justify-center rounded-full transition-colors disabled:pointer-events-none disabled:opacity-40 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-lb-orange/60";

  return (
    <section id="courses" className="scroll-mt-24 bg-lb-page py-16 sm:py-20 lg:py-[88px]">
      <Container>
        <div className="flex flex-col gap-6 sm:flex-row sm:items-end sm:justify-between">
          <div className="flex max-w-[520px] flex-col gap-3.5">
            <Eyebrow>Trending curriculum</Eyebrow>
            <SectionTitle before="Featured " highlight="Courses" />
            <p className="m-0 max-w-[420px] text-[15px] leading-6 text-lb-soft sm:text-base">
              Explore our most popular courses and learn practical skills from experienced instructors.
            </p>
          </div>
          {pages > 1 ? (
            <div className="hidden shrink-0 items-center gap-3 sm:flex">
              <button
                type="button"
                onClick={() => scrollTo(page - 1)}
                disabled={page <= 0}
                aria-label="Previous courses"
                className={cn(arrow, "border border-lb-line bg-lb-card text-lb-ink hover:border-lb-ink/40")}
              >
                <ArrowLeft className="h-[18px] w-[18px]" aria-hidden />
              </button>
              <button
                type="button"
                onClick={() => scrollTo(page + 1)}
                disabled={page >= pages - 1}
                aria-label="Next courses"
                className={cn(arrow, "bg-lb-inverse text-white hover:bg-lb-orange hover:text-lb-navy")}
              >
                <ArrowRight className="h-[18px] w-[18px]" aria-hidden />
              </button>
            </div>
          ) : null}
        </div>

        {isLoading ? (
          <div className="mt-10 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
            {Array.from({ length: PER_PAGE }).map((_, i) => (
              <div key={i} className={cn("rounded-[20px] border border-lb-line bg-lb-card p-3", i > 1 && "hidden sm:block")}>
                <Skeleton className="aspect-[304/184] w-full rounded-[14px]" />
                <div className="space-y-3 p-2 pt-4">
                  <Skeleton className="h-3 w-1/2" />
                  <Skeleton className="h-5 w-full" />
                  <Skeleton className="h-8 w-full" />
                </div>
              </div>
            ))}
          </div>
        ) : isError || courses.length === 0 ? (
          <p className="mt-10 rounded-[20px] border border-dashed border-lb-line px-4 py-10 text-center text-lb-soft">
            {isError ? "Could not load courses. Check your connection or try again later." : "No published courses yet."}
          </p>
        ) : (
          <div
            ref={track}
            onScroll={measure}
            className="lb-no-scrollbar mt-9 flex sm:snap-x sm:snap-mandatory sm:overflow-x-auto"
            aria-label="Featured courses"
          >
            {/* A79: pages of 6 courses, the most enrolled first; phones = the first 6 one under the other */}
            {groups.map((g, gi) => (
              <div key={gi} className={cn("w-full shrink-0 snap-start", gi > 0 && "hidden sm:block")}>
                <div className="grid grid-cols-1 gap-5 px-0.5 pb-6 pt-1 sm:grid-cols-2 lg:grid-cols-3">
                  {g.map((c, k) => {
                    const n = gi * PER_PAGE + k;
                    return <CourseCard key={c.id} course={c} trending={n < 3 && (c.enrollment_count ?? 0) > 0} />;
                  })}
                </div>
              </div>
            ))}
          </div>
        )}

        <div className="mt-6 flex flex-col-reverse items-center gap-6 sm:flex-row sm:justify-between">
          {pages > 1 ? (
            <div className="flex items-center gap-2" role="tablist" aria-label="Course pages">
              {Array.from({ length: pages }).map((_, n) => (
                <button
                  key={n}
                  type="button"
                  role="tab"
                  aria-selected={n === page}
                  aria-label={`Page ${n + 1}`}
                  onClick={() => scrollTo(n)}
                  className={cn("h-1.5 rounded-full transition-all duration-300", n === page ? "w-5 bg-lb-orange" : "w-1.5 bg-lb-ink/80 hover:bg-lb-ink")}
                />
              ))}
            </div>
          ) : (
            <span />
          )}
          <LbButton href="/courses" className="w-full py-3 text-sm sm:w-auto">
            {total ? `Explore All ${total} Courses` : "Explore All Courses"}
          </LbButton>
        </div>
      </Container>
    </section>
  );
}
