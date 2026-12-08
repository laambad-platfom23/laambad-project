"use client";

import { InstructorName } from "@/components/courses/instructor-name";
import Link from "next/link";
import { ArrowRight, BookOpen, Star, Users } from "lucide-react";
import type { Course } from "@/types";
import { cn } from "@/lib/utils";
import { CatalogPrice, FeaturedCourseCardHeader } from "@/components/landing/featured-courses";

/**
 * A25: the catalog course card for other lists (wishlist, instructor profile, training provider).
 * `action` sits on the cover (e.g. the wishlist heart); `footer` replaces the price row.
 */
export function SimpleCourseCard({
  course,
  index = 0,
  action,
  footer,
}: {
  course: Course;
  index?: number;
  action?: React.ReactNode;
  footer?: React.ReactNode;
}) {
  const lessons = course.lesson_count ?? 0;
  const learners = course.enrollment_count ?? 0;
  const teacher = course.instructor_name?.trim() || "Laambad faculty";
  return (
    <div
      className={cn(
        "group/card relative flex h-full flex-col overflow-hidden rounded-2xl border border-border bg-card text-card-foreground",
        "shadow-[0_8px_30px_-18px_rgba(11,31,58,0.35)] transition-all duration-300 hover:-translate-y-1 hover:border-brand/40 hover:shadow-[0_22px_44px_-20px_rgba(11,31,58,0.35)]"
      )}
    >
      <Link href={`/courses/${encodeURIComponent(course.slug)}`} className="relative block shrink-0 overflow-hidden">
        <FeaturedCourseCardHeader course={course} index={index} variant="catalog" />
      </Link>
      {action ? <div className="absolute right-3 top-3 z-10">{action}</div> : null}
      <div className="flex flex-1 flex-col gap-3 p-5">
        <Link href={`/courses/${encodeURIComponent(course.slug)}`}>
          <h3 className="line-clamp-2 min-h-[2.7em] text-[15.5px] font-bold leading-snug tracking-tight hover:text-brand">{course.title}</h3>
        </Link>
        <p className="truncate text-[13px] text-muted-foreground">
          <InstructorName id={course.instructor_name ? course.instructor_id : null} name={teacher} />
        </p>
        <div className="flex flex-wrap items-center gap-x-3 gap-y-1.5 text-[12px] text-muted-foreground">
          {course.rating && course.rating.count > 0 ? (
            <span className="inline-flex items-center gap-1">
              <Star className="h-3.5 w-3.5 fill-brand text-brand" aria-hidden />
              <span className="font-semibold text-foreground">{course.rating.average.toFixed(1)}</span>({course.rating.count})
            </span>
          ) : null}
          <span className="inline-flex items-center gap-1">
            <Users className="h-3.5 w-3.5" aria-hidden /> {learners.toLocaleString()} {learners === 1 ? "learner" : "learners"}
          </span>
          <span className="inline-flex items-center gap-1">
            <BookOpen className="h-3.5 w-3.5" aria-hidden /> {lessons} {lessons === 1 ? "lesson" : "lessons"}
          </span>
        </div>
        <div className="mt-auto flex items-center justify-between gap-3 border-t border-border pt-4">
          {footer ?? (
            <>
              <p className="min-w-0 text-lg font-extrabold tabular-nums"><CatalogPrice course={course} /></p>
              <Link
                href={`/courses/${encodeURIComponent(course.slug)}`}
                className="inline-flex h-9 items-center gap-1.5 rounded-full bg-brand-navy px-4 text-[13px] font-bold text-white transition-colors hover:bg-brand"
              >
                View <ArrowRight className="h-4 w-4" aria-hidden />
              </Link>
            </>
          )}
        </div>
      </div>
    </div>
  );
}
