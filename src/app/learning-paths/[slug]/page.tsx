"use client";

import Link from "next/link";
import { useParams } from "next/navigation";
import { useQuery } from "@tanstack/react-query";
import { ArrowRight, BookOpen, CheckCircle2, ChevronRight, PlayCircle, Route, Signal } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { learningPathsApi } from "@/services/api/student-features";
import { useAuthStore } from "@/store/auth-store";
import { ProgramCover, levelLabel } from "@/components/programs/program-parts";
import { cn } from "@/lib/utils";

/** Phase 2: one learning path on the public website — its courses in order (with your progress when signed in). */
export default function LearningPathPublicPage() {
  const params = useParams();
  const slug = typeof params.slug === "string" ? decodeURIComponent(params.slug) : "";
  const user = useAuthStore((s) => s.user);
  const { data: p, isLoading, isError } = useQuery({
    queryKey: ["public-path", slug, user?.id ?? "guest"],
    queryFn: () => learningPathsApi.get(slug).then((r) => r.data),
    enabled: !!slug,
    retry: false,
  });

  if (isLoading) {
    return (
      <div className="mx-auto max-w-5xl space-y-4 px-4 py-10 sm:px-6">
        <Skeleton className="h-48 w-full rounded-2xl" />
        <Skeleton className="h-28 w-full rounded-2xl" />
        <Skeleton className="h-28 w-full rounded-2xl" />
      </div>
    );
  }
  if (isError || !p) {
    return (
      <div className="mx-auto max-w-lg px-4 py-20 text-center">
        <Route className="mx-auto h-10 w-10 text-muted-foreground/40" />
        <h1 className="mt-3 text-xl font-bold">Learning path not found</h1>
        <Button asChild variant="outline" className="mt-5">
          <Link href="/learning-paths">All learning paths</Link>
        </Button>
      </div>
    );
  }

  const started = p.courses.some((c) => c.enrolled);
  const next = p.courses.find((c) => !c.finished) ?? p.courses[0];
  const nextHref = next ? (next.enrolled ? `/learn/${encodeURIComponent(next.slug)}` : `/courses/${encodeURIComponent(next.slug)}`) : "/courses";
  const level = levelLabel(p.level);

  return (
    <div className="bg-[#F5F8FC] dark:bg-background">
      {/* header */}
      <section className="bg-[#0B1F3A] text-white dark:bg-[#061528]">
        <div className="mx-auto grid max-w-6xl gap-8 px-4 py-10 sm:px-6 lg:grid-cols-[minmax(0,1fr)_380px] lg:items-center lg:py-14">
          <div>
            <nav className="mb-4 flex items-center gap-1 text-sm text-white/70" aria-label="Breadcrumb">
              <Link href="/learning-paths" className="hover:text-white">
                Learning paths
              </Link>
              <ChevronRight className="h-4 w-4" />
              <span className="truncate text-white">{p.title}</span>
            </nav>
            <h1 className="text-3xl font-extrabold tracking-tight sm:text-4xl">{p.title}</h1>
            {p.description ? <p className="mt-3 max-w-2xl whitespace-pre-wrap text-base leading-relaxed text-white/80">{p.description}</p> : null}
            <div className="mt-5 flex flex-wrap gap-2.5 text-sm">
              <span className="inline-flex items-center gap-1.5 rounded-full bg-white/10 px-3 py-1.5 font-semibold">
                <BookOpen className="h-4 w-4 text-[#FF8A66]" /> {p.course_count} courses
              </span>
              {level ? (
                <span className="inline-flex items-center gap-1.5 rounded-full bg-white/10 px-3 py-1.5 font-semibold">
                  <Signal className="h-4 w-4 text-[#FF8A66]" /> {level}
                </span>
              ) : null}
            </div>
            {started && p.progress_percent !== undefined ? (
              <div className="mt-6 max-w-md space-y-1.5">
                <div className="flex justify-between text-sm text-white/85">
                  <span>
                    {p.finished_courses}/{p.course_count} courses finished
                  </span>
                  <span className="font-bold text-white">{p.progress_percent}%</span>
                </div>
                <div className="h-2 overflow-hidden rounded-full bg-white/15">
                  <div className="h-full rounded-full bg-[#E84A27]" style={{ width: `${Math.max(p.progress_percent, 3)}%` }} />
                </div>
              </div>
            ) : null}
            {next ? (
              <Button asChild size="lg" className="mt-7 rounded-full bg-[#E84A27] text-white hover:bg-[#D03F1F]">
                <Link href={nextHref}>
                  <PlayCircle className="h-5 w-5" />
                  {started ? `Continue: ${next.title}` : "Start with step 1"}
                </Link>
              </Button>
            ) : null}
          </div>
          <ProgramCover url={p.cover_url} kind="path" className="hidden aspect-[16/10] w-full rounded-2xl shadow-2xl ring-1 ring-white/10 lg:block" />
        </div>
      </section>

      {/* the steps */}
      <div className="mx-auto max-w-5xl px-4 py-10 sm:px-6 lg:py-14">
        <h2 className="text-xl font-bold tracking-tight">The path, step by step</h2>
        <p className="mt-1 text-sm text-muted-foreground">Take the courses in this order — each one builds on the one before.</p>
        <ol className="mt-6">
          {p.courses.map((c, i) => {
            const last = i === p.courses.length - 1;
            const isNext = started && next?.id === c.id;
            const href = c.enrolled ? `/learn/${encodeURIComponent(c.slug)}` : `/courses/${encodeURIComponent(c.slug)}`;
            return (
              <li key={c.id} className="grid grid-cols-[2.5rem_minmax(0,1fr)] gap-4">
                <div className="flex flex-col items-center">
                  <span
                    className={cn(
                      "flex h-10 w-10 shrink-0 items-center justify-center rounded-full text-sm font-bold ring-4 ring-[#F5F8FC] dark:ring-background",
                      c.finished
                        ? "bg-success text-success-foreground"
                        : isNext
                          ? "bg-[#E84A27] text-white"
                          : "bg-[#0B1F3A] text-white dark:bg-white dark:text-[#0B1F3A]"
                    )}
                  >
                    {c.finished ? <CheckCircle2 className="h-5 w-5" /> : i + 1}
                  </span>
                  {!last ? <span className="w-0.5 flex-1 bg-border" aria-hidden /> : null}
                </div>
                <Link
                  href={href}
                  className={cn(
                    "group mb-5 flex flex-col gap-4 rounded-2xl border bg-card p-4 transition hover:-translate-y-0.5 hover:shadow-lg sm:flex-row sm:items-center",
                    isNext ? "border-[#E84A27]/50 shadow-md" : "border-border hover:border-brand/40"
                  )}
                >
                  <ProgramCover url={c.cover_url} kind="path" className="aspect-[16/9] w-full shrink-0 rounded-xl sm:w-44" />
                  <span className="min-w-0 flex-1">
                    <span className="text-xs font-bold uppercase tracking-wide text-brand">Step {i + 1}</span>
                    <span className="mt-0.5 block text-lg font-bold leading-snug text-foreground group-hover:text-brand">{c.title}</span>
                    {c.instructor_name ? <span className="mt-0.5 block text-sm text-muted-foreground">{c.instructor_name}</span> : null}
                    {c.excerpt ? <span className="mt-1.5 line-clamp-2 block text-sm text-muted-foreground">{c.excerpt}</span> : null}
                    {c.enrolled ? (
                      <span className="mt-2 inline-flex items-center gap-1.5 text-xs font-semibold">
                        {c.finished ? (
                          <span className="text-success">Finished</span>
                        ) : (
                          <span className="text-brand">
                            In progress{c.lessons_total ? ` · ${c.lessons_done}/${c.lessons_total} lessons` : ""}
                          </span>
                        )}
                      </span>
                    ) : null}
                  </span>
                  <span className="inline-flex shrink-0 items-center gap-1 self-start rounded-full bg-[#0B1F3A] px-4 py-2 text-sm font-semibold text-white transition-colors group-hover:bg-[#E84A27] dark:bg-white dark:text-[#0B1F3A] dark:group-hover:bg-[#E84A27] dark:group-hover:text-white sm:self-center">
                    {c.finished ? "Review" : c.enrolled ? "Continue" : "View course"} <ArrowRight className="h-4 w-4" />
                  </span>
                </Link>
              </li>
            );
          })}
        </ol>
      </div>
    </div>
  );
}
