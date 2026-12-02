"use client";

import Link from "next/link";
import { useQuery } from "@tanstack/react-query";
import { ArrowRight, Route } from "lucide-react";
import { learningPathsApi } from "@/services/api/student-features";
import { useAuthStore } from "@/store/auth-store";
import { Reveal } from "@/components/ui/reveal";
import { ProgramCardSkeleton } from "@/components/programs/program-parts";
import { HowPathsWork, PathCard, hoursLabel } from "@/components/programs/path-parts";

/** Every published learning path: guided routes through several courses (they must not look like courses). */
export default function LearningPathsPage() {
  const user = useAuthStore((s) => s.user);
  const { data, isLoading } = useQuery({
    queryKey: ["public-paths", user?.id ?? "guest"],
    queryFn: () => learningPathsApi.list().then((r) => r.data.filter((p) => p.status === "published")),
    staleTime: 60_000,
  });
  const list = data ?? [];
  const courses = list.reduce((n, p) => n + p.course_count, 0);
  const hours = hoursLabel(list.reduce((n, p) => n + (p.minutes ?? 0), 0));

  return (
    <>
      {/* hero: what a path is */}
      <section className="relative overflow-hidden bg-brand-navy text-white dark:bg-brand-navy-deep">
        <svg className="pointer-events-none absolute inset-0 h-full w-full opacity-[0.12]" aria-hidden preserveAspectRatio="none" viewBox="0 0 1200 400">
          <path d="M-20 330 C 200 330, 260 120, 470 160 S 760 360, 960 220 S 1140 60, 1240 90" fill="none" stroke="#FF8A66" strokeWidth="4" strokeDasharray="14 14" />
        </svg>
        <div className="relative mx-auto max-w-6xl px-4 py-12 sm:px-6 lg:py-16">
          <p className="inline-flex items-center gap-2 text-xs font-bold uppercase tracking-[0.2em] text-brand-orange-light">
            <Route className="h-4 w-4" /> Learning paths
          </p>
          <h1 className="mt-3 max-w-3xl text-3xl font-extrabold tracking-tight sm:text-5xl">Follow a route, not just a course</h1>
          <p className="mt-4 max-w-2xl text-base leading-relaxed text-white/80 sm:text-lg">
            A learning path puts several courses in the right order — from your first lesson to a real skill. You take the courses one after the other, and
            every stop brings you closer to the finish.
          </p>
          <div className="mt-6 flex flex-wrap gap-2 text-sm font-semibold">
            {list.length ? <span className="rounded-full bg-white/10 px-3 py-1.5">{list.length} {list.length === 1 ? "path" : "paths"}</span> : null}
            {courses ? <span className="rounded-full bg-white/10 px-3 py-1.5">{courses} courses in order</span> : null}
            {hours ? <span className="rounded-full bg-white/10 px-3 py-1.5">{hours} of video</span> : null}
          </div>
        </div>
      </section>

      <div className="mx-auto max-w-6xl px-4 py-10 sm:px-6 lg:py-14">
        <HowPathsWork />

        <h2 className="mt-12 text-xl font-bold tracking-tight">Choose your path</h2>
        <p className="mt-1 text-sm text-muted-foreground">Open a path to see every stop on the route.</p>
        {isLoading ? (
          <div className="mt-6 grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
            {[1, 2, 3].map((i) => (
              <ProgramCardSkeleton key={i} />
            ))}
          </div>
        ) : !list.length ? (
          <div className="mt-6 rounded-2xl border border-dashed px-6 py-16 text-center">
            <Route className="mx-auto h-10 w-10 text-muted-foreground/40" />
            <p className="mt-3 font-semibold">No learning paths yet</p>
            <p className="mt-1 text-sm text-muted-foreground">New paths are coming soon. Meanwhile, browse the courses.</p>
            <Link href="/courses" className="mt-4 inline-flex items-center gap-1 text-sm font-semibold text-brand hover:underline">
              Browse courses <ArrowRight className="h-4 w-4" />
            </Link>
          </div>
        ) : (
          <div className="mt-6 grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
            {list.map((p, i) => (
              <Reveal key={p.id} delay={i * 60}>
                <PathCard p={p} />
              </Reveal>
            ))}
          </div>
        )}

        <div className="mt-12 flex flex-col items-start justify-between gap-3 rounded-2xl border border-border bg-muted/30 p-6 sm:flex-row sm:items-center">
          <div>
            <p className="font-bold">Want all the courses at one price?</p>
            <p className="text-sm text-muted-foreground">Diplomas open several courses with one payment.</p>
          </div>
          <Link
            href="/diplomas"
            className="inline-flex items-center gap-1.5 rounded-full border-2 border-brand-navy px-5 py-2 text-sm font-semibold text-brand-navy transition hover:bg-brand-navy hover:text-white dark:border-white dark:text-white dark:hover:bg-white dark:hover:text-brand-navy"
          >
            See diplomas <ArrowRight className="h-4 w-4" />
          </Link>
        </div>
      </div>
    </>
  );
}
