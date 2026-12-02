"use client";

import Link from "next/link";
import { useQuery } from "@tanstack/react-query";
import { ArrowRight, Layers } from "lucide-react";
import { bundleApi } from "@/services/api/course-features";
import { useAuthStore } from "@/store/auth-store";
import { Reveal } from "@/components/ui/reveal";
import { DiplomaCard, ProgramCardSkeleton } from "@/components/programs/program-parts";
import { ProgramHero } from "@/components/programs/program-hero";

/** Phase 2: every published diploma on the public website. */
export default function DiplomasPage() {
  const user = useAuthStore((s) => s.user);
  const { data, isLoading } = useQuery({
    queryKey: ["public-diplomas", user?.id ?? "guest"],
    queryFn: () => bundleApi.list().then((r) => r.data.filter((b) => b.status === "published")),
    staleTime: 60_000,
  });
  const list = data ?? [];
  const best = list.reduce((m, b) => (b.courses_value > 0 ? Math.max(m, Math.round((1 - b.effective_price / b.courses_value) * 100)) : m), 0);

  return (
    <>
      <ProgramHero
        eyebrow="Programs"
        title="Diplomas"
        icon={Layers}
        text="Several courses together at one price — one payment opens them all, and every course you finish gives you its own certificate."
        chips={[
          list.length ? `${list.length} ${list.length === 1 ? "diploma" : "diplomas"}` : "",
          best > 0 ? `Save up to ${best}%` : "",
          "Certificate for every course",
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
            <Layers className="mx-auto h-10 w-10 text-muted-foreground/40" />
            <p className="mt-3 font-semibold">No diplomas yet</p>
            <p className="mt-1 text-sm text-muted-foreground">New diplomas are coming soon. Meanwhile, browse the courses.</p>
            <Link href="/courses" className="mt-4 inline-flex items-center gap-1 text-sm font-semibold text-brand hover:underline">
              Browse courses <ArrowRight className="h-4 w-4" />
            </Link>
          </div>
        ) : (
          <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
            {list.map((b, i) => (
              <Reveal key={b.id} delay={i * 60}>
                <DiplomaCard b={b} />
              </Reveal>
            ))}
          </div>
        )}
        <div className="mt-12 flex flex-col items-start justify-between gap-3 rounded-2xl border border-border bg-muted/30 p-6 sm:flex-row sm:items-center">
          <div>
            <p className="font-bold">Prefer a guided order?</p>
            <p className="text-sm text-muted-foreground">Learning paths take you through the courses step by step.</p>
          </div>
          <Link href="/learning-paths" className="inline-flex items-center gap-1.5 rounded-full border-2 border-brand-navy px-5 py-2 text-sm font-semibold text-brand-navy transition hover:bg-brand-navy hover:text-white dark:border-white dark:text-white dark:hover:bg-white dark:hover:text-brand-navy">
            See learning paths <ArrowRight className="h-4 w-4" />
          </Link>
        </div>
      </div>
    </>
  );
}
