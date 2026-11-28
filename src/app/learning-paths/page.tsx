"use client";

import Link from "next/link";
import { useQuery } from "@tanstack/react-query";
import { ArrowRight, Route } from "lucide-react";
import { learningPathsApi } from "@/services/api/student-features";
import { useAuthStore } from "@/store/auth-store";
import { Reveal } from "@/components/ui/reveal";
import { PathCard, ProgramCardSkeleton } from "@/components/programs/program-parts";
import { ProgramHero } from "@/components/programs/program-hero";

/** Phase 2: every published learning path on the public website. */
export default function LearningPathsPage() {
  const user = useAuthStore((s) => s.user);
  const { data, isLoading } = useQuery({
    queryKey: ["public-paths", user?.id ?? "guest"],
    queryFn: () => learningPathsApi.list().then((r) => r.data.filter((p) => p.status === "published")),
    staleTime: 60_000,
  });
  const list = data ?? [];
  const courses = list.reduce((n, p) => n + p.course_count, 0);

  return (
    <>
      <ProgramHero
        eyebrow="Programs"
        title="Learning paths"
        icon={Route}
        text="Step-by-step programs: take the courses in the right order and master a skill from the first lesson to the last."
        chips={[
          list.length ? `${list.length} ${list.length === 1 ? "path" : "paths"}` : "",
          courses ? `${courses} courses in order` : "",
          "Track your progress",
        ].filter(Boolean)}
      />
      <div className="mx-auto max-w-6xl px-4 py-10 sm:px-6 lg:py-14">
        {isLoading ? (
          <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
            {[1, 2, 3].map((i) => (
              <ProgramCardSkeleton key={i} />
            ))}
          </div>
        ) : !list.length ? (
          <div className="rounded-2xl border border-dashed px-6 py-16 text-center">
            <Route className="mx-auto h-10 w-10 text-muted-foreground/40" />
            <p className="mt-3 font-semibold">No learning paths yet</p>
            <p className="mt-1 text-sm text-muted-foreground">New programs are coming soon. Meanwhile, browse the courses.</p>
            <Link href="/courses" className="mt-4 inline-flex items-center gap-1 text-sm font-semibold text-brand hover:underline">
              Browse courses <ArrowRight className="h-4 w-4" />
            </Link>
          </div>
        ) : (
          <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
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
          <Link href="/diplomas" className="inline-flex items-center gap-1.5 rounded-full border-2 border-[#0B1F3A] px-5 py-2 text-sm font-semibold text-[#0B1F3A] transition hover:bg-[#0B1F3A] hover:text-white dark:border-white dark:text-white dark:hover:bg-white dark:hover:text-[#0B1F3A]">
            See diplomas <ArrowRight className="h-4 w-4" />
          </Link>
        </div>
      </div>
    </>
  );
}
