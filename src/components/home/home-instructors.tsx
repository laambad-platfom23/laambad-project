"use client";

import { useState } from "react";
import Link from "next/link";
import { keepPreviousData, useQuery } from "@tanstack/react-query";
import { BookOpen, ChevronLeft, ChevronRight, Users } from "lucide-react";
import apiClient from "@/services/api/client";
import { Skeleton } from "@/components/ui/skeleton";
import { cn, getInitials } from "@/lib/utils";

type PublicInstructor = { id: string; name: string; avatar_url: string | null; course_count: number; student_count: number };
type InstructorsPage = { data: PublicInstructor[]; total: number; page: number; pages: number };

const PAGE_SIZE = 6;

/** Page numbers with gaps: 1 2 3 … 9 */
function pageList(page: number, pages: number): (number | "…")[] {
  if (pages <= 5) return Array.from({ length: pages }, (_, i) => i + 1);
  const sorted = [...new Set([1, pages, page - 1, page, page + 1].filter((p) => p >= 1 && p <= pages))].sort((a, b) => a - b);
  const out: (number | "…")[] = [];
  sorted.forEach((p, i) => {
    if (i > 0 && p - sorted[i - 1] > 1) out.push("…");
    out.push(p);
  });
  return out;
}

function Photo({ name, src }: { name: string; src: string | null }) {
  const [broken, setBroken] = useState(false);
  return (
    <span className="flex h-[84px] w-[84px] shrink-0 items-center justify-center overflow-hidden rounded-full bg-[#0A2747] text-xl font-extrabold text-white ring-4 ring-brand-orange/25 transition-[box-shadow] duration-300 group-hover:ring-brand-orange/60">
      {src && !broken ? (
        // eslint-disable-next-line @next/next/no-img-element -- migrated photos of unknown size
        <img src={src} alt={name} className="h-full w-full object-cover" loading="lazy" onError={() => setBroken(true)} />
      ) : (
        getInitials(name)
      )}
    </span>
  );
}

/** "Learn from experienced instructors": the real instructors with published courses, 6 per page. */
export function HomeInstructors() {
  const [page, setPage] = useState(1);
  const { data, isLoading, isFetching } = useQuery({
    queryKey: ["public-instructors", page],
    queryFn: () =>
      apiClient.get<InstructorsPage>("/api/public/instructors", { params: { page, page_size: PAGE_SIZE } }).then((r) => r.data),
    staleTime: 5 * 60 * 1000,
    placeholderData: keepPreviousData,
  });
  if (!isLoading && (!data || data.total === 0)) return null;

  const pageBtn = "flex h-10 min-w-10 items-center justify-center rounded-xl px-2 text-sm font-semibold transition";

  return (
    <section id="instructors" className="mx-auto max-w-[1240px] scroll-mt-24 px-4 py-12 sm:px-6">
      <div className="mb-9">
        <span className="text-[13px] font-bold tracking-[0.12em] text-[var(--lb-accent-text)]">OUR INSTRUCTORS</span>
        <h2 className="m-0 mt-2 text-[clamp(2rem,1.4rem+2vw,2.75rem)] font-bold leading-[1.1]">Learn from experienced instructors</h2>
        <p className="m-0 mt-3 text-[var(--lb-muted)]">
          {data ? `${data.total} macallin oo leh koorsooyin la daabacay.` : "Macallimiinta Laambad."}
        </p>
      </div>

      <div className={cn("grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-3", isFetching && "opacity-70")}>
        {isLoading && Array.from({ length: PAGE_SIZE }).map((_, i) => <Skeleton key={i} className="h-[126px] rounded-[20px]" />)}
        {data?.data.map((ins) => (
          <Link
            key={ins.id}
            href={`/instructors/${ins.id}`}
            className="group flex items-center gap-5 rounded-[20px] border border-[var(--lb-line)] bg-[var(--lb-surface)] p-5 text-[var(--lb-text)] transition duration-300 hover:-translate-y-0.5 hover:border-brand-orange/50 hover:text-[var(--lb-text)]"
          >
            <Photo name={ins.name} src={ins.avatar_url} />
            <span className="min-w-0 flex-1">
              <span className="line-clamp-2 text-[17px] font-bold leading-snug transition-colors group-hover:text-brand-orange">{ins.name}</span>
              <span className="mt-2 flex flex-wrap items-center gap-x-4 gap-y-1 text-sm text-[var(--lb-muted)]">
                <span className="inline-flex items-center gap-1.5">
                  <BookOpen className="h-4 w-4" aria-hidden />
                  <b className="font-semibold text-[var(--lb-text)]">{ins.course_count}</b> {ins.course_count === 1 ? "course" : "courses"}
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <Users className="h-4 w-4" aria-hidden />
                  <b className="font-semibold text-[var(--lb-text)]">{ins.student_count.toLocaleString()}</b>{" "}
                  {ins.student_count === 1 ? "enrollment" : "enrollments"}
                </span>
              </span>
            </span>
          </Link>
        ))}
      </div>

      {data && data.pages > 1 ? (
        <nav
          aria-label="Instructors pages"
          className="mt-8 flex flex-wrap items-center justify-between gap-3 rounded-[20px] border border-[var(--lb-line)] bg-[var(--lb-surface)] px-5 py-3"
        >
          <p className="m-0 text-[15px] text-[var(--lb-muted)]">
            Page <b className="text-[var(--lb-text)]">{data.page}</b> of <b className="text-[var(--lb-text)]">{data.pages}</b>
          </p>
          <div className="flex items-center gap-1">
            <button
              type="button"
              onClick={() => setPage((p) => Math.max(1, p - 1))}
              disabled={data.page <= 1}
              aria-label="Previous page"
              className={cn(pageBtn, "text-[var(--lb-text)] hover:bg-[var(--lb-surface2)] disabled:pointer-events-none disabled:opacity-35")}
            >
              <ChevronLeft className="h-4 w-4" />
            </button>
            {pageList(data.page, data.pages).map((p, i) =>
              p === "…" ? (
                <span key={`gap-${i}`} className="px-1.5 text-sm text-[var(--lb-muted)]">
                  …
                </span>
              ) : (
                <button
                  key={p}
                  type="button"
                  onClick={() => setPage(p)}
                  aria-current={p === data.page ? "page" : undefined}
                  className={cn(
                    pageBtn,
                    p === data.page ? "bg-brand-orange text-white" : "text-[var(--lb-text)] hover:bg-[var(--lb-surface2)]",
                  )}
                >
                  {p}
                </button>
              ),
            )}
            <button
              type="button"
              onClick={() => setPage((p) => Math.min(data.pages, p + 1))}
              disabled={data.page >= data.pages}
              aria-label="Next page"
              className={cn(pageBtn, "text-[var(--lb-text)] hover:bg-[var(--lb-surface2)] disabled:pointer-events-none disabled:opacity-35")}
            >
              <ChevronRight className="h-4 w-4" />
            </button>
          </div>
        </nav>
      ) : null}
    </section>
  );
}
