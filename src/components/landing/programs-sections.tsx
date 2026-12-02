"use client";

import Link from "next/link";
import { useQuery } from "@tanstack/react-query";
import { ArrowRight, Layers, Route } from "lucide-react";
import { bundleApi } from "@/services/api/course-features";
import { learningPathsApi } from "@/services/api/student-features";
import { useAuthStore } from "@/store/auth-store";
import { Reveal } from "@/components/ui/reveal";
import { DiplomaCard, PathCard, ProgramCardSkeleton } from "@/components/programs/program-parts";

function SectionHead({
  eyebrow,
  icon: Icon,
  title,
  text,
  href,
  link,
}: {
  eyebrow: string;
  icon: React.ComponentType<{ className?: string }>;
  title: string;
  text: string;
  href: string;
  link: string;
}) {
  return (
    <Reveal className="mb-10 flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
      <div>
        <p className="inline-flex items-center gap-2 text-xs font-bold uppercase tracking-[0.2em] text-brand">
          <Icon className="h-4 w-4" /> {eyebrow}
        </p>
        <h2 className="mt-2 text-2xl font-extrabold tracking-tight text-foreground sm:text-3xl">{title}</h2>
        <p className="mt-2 max-w-2xl text-[15px] text-muted-foreground">{text}</p>
      </div>
      <Link
        href={href}
        className="inline-flex shrink-0 items-center gap-1.5 rounded-full border-2 border-brand-navy px-5 py-2 text-sm font-semibold text-brand-navy transition hover:bg-brand-navy hover:text-white dark:border-white dark:text-white dark:hover:bg-white dark:hover:text-brand-navy"
      >
        {link} <ArrowRight className="h-4 w-4" />
      </Link>
    </Reveal>
  );
}

const GRID = "grid gap-6 sm:grid-cols-2 lg:grid-cols-3";

/** Phase 2: the home page shows the diplomas and the learning paths (each section only when there are some). */
export function ProgramsSections() {
  const user = useAuthStore((s) => s.user);
  const diplomas = useQuery({
    queryKey: ["public-diplomas", user?.id ?? "guest"],
    queryFn: () => bundleApi.list().then((r) => r.data.filter((b) => b.status === "published")),
    staleTime: 5 * 60_000,
  });
  const paths = useQuery({
    queryKey: ["public-paths", user?.id ?? "guest"],
    queryFn: () => learningPathsApi.list().then((r) => r.data.filter((p) => p.status === "published")),
    staleTime: 5 * 60_000,
  });
  const d = (diplomas.data ?? []).slice(0, 3);
  const p = (paths.data ?? []).slice(0, 3);

  return (
    <>
      {diplomas.isLoading || d.length ? (
        <section id="diplomas" className="scroll-mt-20 border-t border-border bg-white py-16 dark:bg-background sm:py-20">
          <div className="mx-auto max-w-7xl px-4 sm:px-6">
            <SectionHead
              eyebrow="Diplomas"
              icon={Layers}
              title="Several courses, one price"
              text="A diploma opens a whole set of courses with one payment — and every course you finish gives you its certificate."
              href="/diplomas"
              link="All diplomas"
            />
            <div className={GRID}>
              {diplomas.isLoading
                ? [1, 2, 3].map((i) => <ProgramCardSkeleton key={i} />)
                : d.map((b, i) => (
                    <Reveal key={b.id} delay={i * 70}>
                      <DiplomaCard b={b} />
                    </Reveal>
                  ))}
            </div>
          </div>
        </section>
      ) : null}

      {paths.isLoading || p.length ? (
        <section id="learning-paths" className="scroll-mt-20 border-t border-border bg-muted/30 py-16 sm:py-20">
          <div className="mx-auto max-w-7xl px-4 sm:px-6">
            <SectionHead
              eyebrow="Learning paths"
              icon={Route}
              title="Learn step by step"
              text="Follow a path: the right courses in the right order, from your first lesson to a real skill."
              href="/learning-paths"
              link="All learning paths"
            />
            <div className={GRID}>
              {paths.isLoading
                ? [1, 2, 3].map((i) => <ProgramCardSkeleton key={i} />)
                : p.map((x, i) => (
                    <Reveal key={x.id} delay={i * 70}>
                      <PathCard p={x} />
                    </Reveal>
                  ))}
            </div>
          </div>
        </section>
      ) : null}
    </>
  );
}
