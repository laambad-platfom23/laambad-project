"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { toast } from "sonner";
import { ArrowRight, LayoutGrid, ShoppingCart, Star, Users } from "lucide-react";
import type { Course } from "@/types";
import { courseCoverRawUrl, publicCourseCoverImageUrlFromRaw } from "@/lib/course-cover";
import { useAuthenticatedImageSrc } from "@/hooks/use-authenticated-image-src";
import { categoryIcon } from "@/lib/category-display";
import { useCartStore } from "@/store/cart-store";
import { Skeleton } from "@/components/ui/skeleton";
import { cn, getInitials } from "@/lib/utils";
import { useHomeCourses } from "./home-data";

const MAX_TABS = 6;
const MAX_CARDS = 8;

/** "Popular courses": category tabs (from the courses themselves) filter the grid below. */
export function HomeCourses() {
  const { data, isLoading, isError } = useHomeCourses();
  const all = useMemo(() => data?.data ?? [], [data]);
  const [cat, setCat] = useState<string>("all");

  const tabs = useMemo(() => {
    const counts = new Map<string, { name: string; slug: string; n: number }>();
    for (const c of all) {
      const k = c.category;
      if (!k?.slug) continue;
      const row = counts.get(k.slug) ?? { name: k.name, slug: k.slug, n: 0 };
      row.n += 1;
      counts.set(k.slug, row);
    }
    return [...counts.values()].sort((a, b) => b.n - a.n).slice(0, MAX_TABS);
  }, [all]);

  const shown = (cat === "all" ? all : all.filter((c) => c.category?.slug === cat)).slice(0, MAX_CARDS);
  const allHref = cat === "all" ? "/courses" : `/courses?category=${encodeURIComponent(cat)}`;

  return (
    <section id="courses" className="mx-auto max-w-[1240px] scroll-mt-24 px-4 pb-12 pt-20 sm:px-6 sm:pt-24">
      <div className="mb-7 flex flex-wrap items-end justify-between gap-4">
        <div>
          <span className="text-[13px] font-bold tracking-[0.05em] text-[var(--lb-accent-text)]">EXPLORE</span>
          <h2 className="mt-2 text-[clamp(2rem,1.4rem+2vw,2.75rem)] font-bold leading-tight">Popular courses</h2>
        </div>
        <Link
          href={allHref}
          className="group inline-flex items-center gap-2 rounded-full border border-[var(--lb-line)] bg-[var(--lb-surface)] px-5 py-2.5 font-bold text-[var(--lb-text)] transition hover:border-brand-orange hover:text-brand-orange"
        >
          All courses <ArrowRight className="h-4 w-4 transition-transform group-hover:translate-x-0.5" aria-hidden />
        </Link>
      </div>

      {tabs.length > 1 ? (
        <div className="mb-8 rounded-[22px] border border-[var(--lb-line)] bg-[var(--lb-surface)] p-1.5 shadow-[0_10px_30px_-24px_rgba(5,32,62,0.5)]">
          <div
            role="tablist"
            aria-label="Course categories"
            className="flex gap-1.5 overflow-x-auto [-ms-overflow-style:none] [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
          >
            {[{ name: "All courses", slug: "all", n: all.length }, ...tabs].map((t) => {
              const on = cat === t.slug;
              const Icon = t.slug === "all" ? LayoutGrid : categoryIcon(t.name);
              return (
                <button
                  key={t.slug}
                  type="button"
                  role="tab"
                  aria-selected={on}
                  onClick={() => setCat(t.slug)}
                  className={cn(
                    "group inline-flex shrink-0 items-center gap-2 whitespace-nowrap rounded-2xl px-4 py-2.5 text-sm font-semibold transition-all duration-200",
                    on
                      ? "bg-brand-orange text-white shadow-[0_8px_20px_-8px_rgba(232,74,39,0.7)]"
                      : "text-[var(--lb-muted)] hover:bg-[var(--lb-surface2)] hover:text-[var(--lb-text)]",
                  )}
                >
                  <Icon className={cn("h-4 w-4", on ? "text-white" : "text-brand-orange")} aria-hidden />
                  {t.name}
                  <span
                    className={cn(
                      "rounded-full px-2 py-0.5 text-[11px] font-bold tabular-nums",
                      on ? "bg-white/20 text-white" : "bg-[var(--lb-surface2)] text-[var(--lb-muted)]",
                    )}
                  >
                    {t.n}
                  </span>
                </button>
              );
            })}
          </div>
        </div>
      ) : null}

      {isLoading ? (
        <div className="grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
          {Array.from({ length: 4 }).map((_, i) => (
            <div key={i} className="overflow-hidden rounded-[18px] border border-[var(--lb-line)] bg-[var(--lb-surface)]">
              <Skeleton className="aspect-[16/10] w-full rounded-none" />
              <div className="space-y-3 p-5">
                <Skeleton className="h-3 w-1/3" />
                <Skeleton className="h-4 w-full" />
                <Skeleton className="h-3 w-2/3" />
                <Skeleton className="h-10 w-full" />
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
        <div className="grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
          {shown.map((course) => (
            <CourseCard key={course.id} course={course} />
          ))}
        </div>
      )}
    </section>
  );
}

/* ── card parts ── */

/** $29 / $12.50 (USD); other currencies keep their code */
function price(minor: number, currency: string) {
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
      <div className="flex h-full w-full items-center justify-center bg-[#0A2747]">
        <Icon className="h-12 w-12 text-white/25" strokeWidth={1.3} aria-hidden />
      </div>
    );
  }
  return (
    // eslint-disable-next-line @next/next/no-img-element
    <img
      src={src}
      alt=""
      loading="lazy"
      referrerPolicy="no-referrer"
      className="h-full w-full object-cover transition-transform duration-500 group-hover:scale-[1.04]"
      onError={() => (publicUrl && !publicFailed ? setPublicFailed(true) : setBroken(true))}
    />
  );
}

function Stars({ value }: { value: number }) {
  return (
    <span className="flex items-center gap-0.5" aria-hidden>
      {[1, 2, 3, 4, 5].map((i) => {
        const fill = Math.max(0, Math.min(1, value - (i - 1)));
        return (
          <span key={i} className="relative h-4 w-4">
            <Star className="absolute inset-0 h-4 w-4 text-[var(--lb-line)]" fill="currentColor" strokeWidth={0} />
            <span className="absolute inset-0 overflow-hidden" style={{ width: `${fill * 100}%` }}>
              <Star className="h-4 w-4 text-amber-400" fill="currentColor" strokeWidth={0} />
            </span>
          </span>
        );
      })}
    </span>
  );
}

function InstructorFace({ name, src }: { name: string; src?: string | null }) {
  const [broken, setBroken] = useState(false);
  return (
    <span className="flex h-8 w-8 shrink-0 items-center justify-center overflow-hidden rounded-full bg-brand-orange/[0.14] text-[11px] font-bold text-[var(--lb-accent-text)]">
      {src && !broken ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img src={src} alt="" className="h-full w-full object-cover" loading="lazy" referrerPolicy="no-referrer" onError={() => setBroken(true)} />
      ) : (
        getInitials(name)
      )}
    </span>
  );
}

function CourseCard({ course }: { course: Course }) {
  const addToCart = useCartStore((s) => s.addItem);
  const href = `/courses/${encodeURIComponent(course.slug)}`;
  const p = course.active_pricing;
  const free = !!p?.is_free || (!!p && (p.effective_amount ?? p.price) <= 0);
  const effective = p ? (p.effective_amount ?? p.price) : 0;
  const cur = p?.currency || "USD";
  const discounted = !!p && !free && p.price > effective;
  const pct = discounted ? Math.round(((p!.price - effective) / p!.price) * 100) : 0;
  const rating = course.rating;
  const students = course.enrollment_count ?? 0;
  const instructor = course.instructor_name || "Laambad";

  const add = () => {
    const added = addToCart({ kind: "course", id: course.id, slug: course.slug, title: course.title, priceMinor: free ? 0 : effective, currency: cur, isFree: free });
    if (added) toast.success("Added to cart");
    else toast.message("This course is already in your cart");
  };

  return (
    <article className="group relative flex flex-col overflow-hidden rounded-[18px] border border-[var(--lb-line)] bg-[var(--lb-surface)] shadow-[0_10px_30px_-22px_rgba(5,32,62,0.45)] transition duration-300 hover:-translate-y-1 hover:shadow-[0_22px_44px_-24px_rgba(5,32,62,0.55)]">
      <div className="relative aspect-[16/10] overflow-hidden">
        <Cover course={course} />
        {p ? (
          <span
            className={cn(
              "absolute right-3 top-3 rounded-full px-3 py-1 text-xs font-bold text-white shadow-md",
              free ? "bg-emerald-600" : "bg-brand-orange",
            )}
          >
            {free ? "Free" : "Paid"}
          </span>
        ) : null}
        {pct > 0 ? (
          <span className="absolute left-3 top-3 rounded-full bg-[#05203E] px-2.5 py-1 text-xs font-bold text-white shadow-md">-{pct}%</span>
        ) : null}
      </div>

      <div className="flex flex-1 flex-col p-5">
        {course.category?.name ? (
          <span className="mb-2 truncate text-[11px] font-bold uppercase tracking-[0.12em] text-[var(--lb-accent-text)]">{course.category.name}</span>
        ) : null}
        <h3 className="m-0 line-clamp-2 min-h-[2.6em] text-[17px] font-bold leading-[1.3]">
          <Link href={href} className="text-[var(--lb-text)] after:absolute after:inset-0 after:content-[''] hover:text-brand-orange">
            {course.title}
          </Link>
        </h3>

        <div className="mt-3 flex items-center gap-2.5 text-sm text-[var(--lb-muted)]">
          <InstructorFace name={instructor} src={course.instructor_avatar_url} />
          <span className="min-w-0 truncate">
            Instructor: <span className="font-medium text-[var(--lb-text)]">{instructor}</span>
          </span>
        </div>

        <div className="mt-3 flex items-center gap-3 text-[13px] text-[var(--lb-muted)]">
          {rating && rating.count > 0 ? (
            <span className="flex items-center gap-1.5" title={`${rating.average.toFixed(1)} from ${rating.count} reviews`}>
              <Stars value={rating.average} />
              <b className="font-semibold text-[var(--lb-text)]">{rating.average.toFixed(1)}</b>
            </span>
          ) : (
            <span className="rounded-full bg-[var(--lb-surface2)] px-2 py-0.5 text-[11px] font-semibold">New</span>
          )}
          <span className="flex items-center gap-1" title={`${students} students`}>
            <Users className="h-4 w-4 text-brand-orange" aria-hidden /> {students.toLocaleString()}
          </span>
          {course.lesson_count ? <span className="ml-auto">{course.lesson_count} lessons</span> : null}
        </div>

        <div className="mt-4 border-t border-[var(--lb-line)] pt-4">
          <div className="flex items-baseline gap-2">
            <span className="text-[24px] font-extrabold leading-none text-[var(--lb-accent-text)] tabular-nums">
              {!p ? "—" : free ? "Free" : price(effective, cur)}
            </span>
            {discounted ? <span className="text-sm font-semibold text-[var(--lb-muted)] line-through tabular-nums">{price(p!.price, cur)}</span> : null}
          </div>
          <div className="relative z-10 mt-4 grid grid-cols-2 gap-2.5">
            <Link
              href={href}
              className="flex h-11 items-center justify-center rounded-xl border border-[var(--lb-line)] text-sm font-semibold text-[var(--lb-text)] transition hover:border-[var(--lb-text)] hover:text-[var(--lb-text)]"
            >
              Details
            </Link>
            {free ? (
              <Link
                href={href}
                className="flex h-11 items-center justify-center rounded-xl bg-[#05203E] text-sm font-semibold text-white transition hover:bg-[#0A2747] hover:text-white dark:bg-brand-orange dark:hover:bg-brand-orange-hover"
              >
                Enroll free
              </Link>
            ) : (
              <button
                type="button"
                onClick={add}
                className="flex h-11 items-center justify-center gap-2 rounded-xl bg-[#05203E] text-sm font-semibold text-white transition hover:bg-[#0A2747] dark:bg-brand-orange dark:hover:bg-brand-orange-hover"
              >
                <ShoppingCart className="h-4 w-4" aria-hidden /> Add to Cart
              </button>
            )}
          </div>
        </div>
      </div>
    </article>
  );
}
