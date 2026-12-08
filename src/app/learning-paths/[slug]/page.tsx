"use client";

import { InstructorName } from "@/components/courses/instructor-name";
import Link from "next/link";
import { useParams } from "next/navigation";
import { useQuery } from "@tanstack/react-query";
import { ArrowDown, ArrowRight, Award, BookOpen, CheckCircle2, ChevronRight, Clock3, Flag, Info, MapPin, PlayCircle, Route, Signal, Users } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { learningPathsApi, type LearningPathCourse } from "@/services/api/student-features";
import { useAuthStore } from "@/store/auth-store";
import { ProgramCover, levelLabel } from "@/components/programs/program-parts";
import { HowPathsWork, RouteStops, hoursLabel } from "@/components/programs/path-parts";
import { cn } from "@/lib/utils";

/**
 * One learning path: a ROUTE through several courses (start → stops → finish), with the learner's position
 * when signed in. Designed so nobody takes the path for a single course.
 */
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
      <div className="mx-auto max-w-6xl space-y-4 px-4 py-10 sm:px-6">
        <Skeleton className="h-56 w-full rounded-3xl" />
        <Skeleton className="h-24 w-full rounded-2xl" />
        <Skeleton className="h-24 w-full rounded-2xl" />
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
  const done = p.courses.length > 0 && p.courses.every((c) => c.finished);
  const next = p.courses.find((c) => !c.finished) ?? p.courses[0];
  const nextIndex = next ? p.courses.indexOf(next) : 0;
  const hrefOf = (c: LearningPathCourse) => (c.enrolled ? `/learn/${encodeURIComponent(c.slug)}` : `/courses/${encodeURIComponent(c.slug)}`);
  const level = levelLabel(p.level);
  const hours = hoursLabel(p.minutes);

  return (
    <div className="bg-[#F5F8FC] dark:bg-background">
      {/* ── hero ── */}
      <section className="relative overflow-hidden bg-brand-navy text-white dark:bg-brand-navy-deep">
        <svg className="pointer-events-none absolute inset-0 h-full w-full opacity-[0.1]" aria-hidden preserveAspectRatio="none" viewBox="0 0 1200 400">
          <path d="M-20 340 C 220 340, 280 110, 500 150 S 780 370, 980 230 S 1150 70, 1240 100" fill="none" stroke="#FF8A66" strokeWidth="4" strokeDasharray="14 14" />
        </svg>
        <div className="relative mx-auto max-w-6xl px-4 py-10 sm:px-6 lg:py-14">
          <nav className="mb-5 flex items-center gap-1 text-sm text-white/70" aria-label="Breadcrumb">
            <Link href="/learning-paths" className="hover:text-white">
              Learning paths
            </Link>
            <ChevronRight className="h-4 w-4" />
            <span className="truncate text-white">{p.title}</span>
          </nav>
          <div className="grid gap-8 lg:grid-cols-[minmax(0,1fr)_360px] lg:items-end">
            <div>
              <span className="inline-flex items-center gap-1.5 rounded-full bg-brand-orange px-3 py-1 text-[11px] font-bold uppercase tracking-[0.14em]">
                <Route className="h-3.5 w-3.5" /> Learning path · {p.course_count} courses in order
              </span>
              <h1 className="mt-4 text-3xl font-extrabold tracking-tight sm:text-4xl lg:text-[2.6rem] lg:leading-tight">{p.title}</h1>
              {p.description ? <p className="mt-3 max-w-2xl whitespace-pre-wrap text-base leading-relaxed text-white/80">{p.description}</p> : null}
              <div className="mt-5 flex flex-wrap gap-2 text-sm font-semibold">
                <span className="inline-flex items-center gap-1.5 rounded-full bg-white/10 px-3 py-1.5">
                  <BookOpen className="h-4 w-4 text-brand-orange-light" /> {p.course_count} courses
                </span>
                {p.lesson_count ? <span className="inline-flex items-center gap-1.5 rounded-full bg-white/10 px-3 py-1.5">{p.lesson_count} lessons</span> : null}
                {hours ? (
                  <span className="inline-flex items-center gap-1.5 rounded-full bg-white/10 px-3 py-1.5">
                    <Clock3 className="h-4 w-4 text-brand-orange-light" /> {hours}
                  </span>
                ) : null}
                {level ? (
                  <span className="inline-flex items-center gap-1.5 rounded-full bg-white/10 px-3 py-1.5">
                    <Signal className="h-4 w-4 text-brand-orange-light" /> {level}
                  </span>
                ) : null}
                {p.instructors?.length ? (
                  <span className="inline-flex items-center gap-1.5 rounded-full bg-white/10 px-3 py-1.5">
                    <Users className="h-4 w-4 text-brand-orange-light" /> {p.instructors.length === 1 ? p.instructors[0] : `${p.instructors.length} instructors`}
                  </span>
                ) : null}
              </div>
              <div className="mt-7 flex flex-wrap gap-3">
                {next ? (
                  <Button asChild size="lg" className="rounded-full bg-brand-orange text-white hover:bg-brand-orange-hover">
                    <Link href={hrefOf(next)}>
                      <PlayCircle className="h-5 w-5" />
                      {done ? "Review the path" : started ? `Continue: step ${nextIndex + 1}` : "Start with step 1"}
                    </Link>
                  </Button>
                ) : null}
                <Button asChild size="lg" variant="outline" className="rounded-full border-white/30 bg-transparent text-white hover:bg-white/10 hover:text-white">
                  <a href="#route">
                    See the route <ArrowDown className="h-4 w-4" />
                  </a>
                </Button>
              </div>
            </div>

            {/* the route at a glance (or my position on it) */}
            <div className="rounded-3xl border border-white/10 bg-white/[0.06] p-5 backdrop-blur">
              <p className="text-xs font-bold uppercase tracking-[0.14em] text-white/60">{started ? "Your position" : "The route at a glance"}</p>
              <div className="mt-4">
                <RouteStops p={p} max={5} dark />
              </div>
              {started && p.progress_percent !== undefined ? (
                <div className="mt-5 space-y-1.5">
                  <div className="flex justify-between text-sm text-white/85">
                    <span>
                      {p.finished_courses}/{p.course_count} stops done
                    </span>
                    <span className="font-bold text-white">{p.progress_percent}%</span>
                  </div>
                  <div className="h-2 overflow-hidden rounded-full bg-white/15">
                    <div className="h-full rounded-full bg-brand-orange" style={{ width: `${Math.max(p.progress_percent, 3)}%` }} />
                  </div>
                  {next && !done ? <p className="pt-1 text-sm text-white/80">Next stop: <b className="text-white">{next.title}</b></p> : null}
                </div>
              ) : (
                <p className="mt-5 text-sm leading-relaxed text-white/75">
                  Start at <b className="text-white">step 1</b> and finish all {p.course_count} courses in order to complete the path.
                </p>
              )}
            </div>
          </div>
        </div>
      </section>

      {/* ── what a path is ── */}
      <div className="mx-auto max-w-6xl px-4 pt-10 sm:px-6">
        <div className="mb-4 flex items-start gap-2 rounded-2xl border border-brand/20 bg-brand-soft/50 px-4 py-3 text-sm">
          <Info className="mt-0.5 h-4 w-4 shrink-0 text-brand" />
          <p>
            <b>This is a learning path, not a single course.</b> It groups {p.course_count} separate courses in the order they should be taken. You enroll
            in each course on its own page.
          </p>
        </div>
        <HowPathsWork />
      </div>

      {/* ── the route ── */}
      <div id="route" className="mx-auto max-w-4xl scroll-mt-24 px-4 py-12 sm:px-6 lg:py-14">
        <h2 className="text-2xl font-bold tracking-tight">The route, stop by stop</h2>
        <p className="mt-1 text-sm text-muted-foreground">Each course builds on the one before it.</p>

        <ol className="mt-8">
          {/* start */}
          <Milestone icon={MapPin} tone="navy" title="Start here" text={user ? "You are signed in — your progress shows on every stop." : "Sign in to keep track of your progress on the route."} />
          {p.courses.map((c, i) => (
            <Stop key={c.id} c={c} i={i} total={p.course_count} isNext={!done && next?.id === c.id} href={hrefOf(c)} />
          ))}
          {/* finish */}
          <Milestone
            icon={done ? Award : Flag}
            tone={done ? "success" : "brand"}
            title={done ? "Path completed 🎉" : "Finish line"}
            text={done ? "You finished every course on this path." : `Finish all ${p.course_count} courses to complete “${p.title}”. Every course gives its own certificate.`}
            last
          />
        </ol>

        <div className="mt-10 flex flex-col items-center gap-3 rounded-3xl bg-brand-navy px-6 py-8 text-center text-white">
          <p className="text-lg font-bold">{done ? "Well done — the whole route is behind you." : started ? "Keep going — your next stop is waiting." : "Ready to start the route?"}</p>
          {next ? (
            <Link href={hrefOf(next)} className="inline-flex items-center gap-2 rounded-full bg-brand-orange px-6 py-3 text-sm font-semibold hover:bg-brand-orange-hover">
              {done ? "Review" : started ? `Continue with step ${nextIndex + 1}` : "Start with step 1"} <ArrowRight className="h-4 w-4" />
            </Link>
          ) : null}
        </div>
      </div>
    </div>
  );
}

function Milestone({
  icon: Icon,
  tone,
  title,
  text,
  last,
}: {
  icon: React.ComponentType<{ className?: string }>;
  tone: "navy" | "brand" | "success";
  title: string;
  text: string;
  last?: boolean;
}) {
  return (
    <li className="grid grid-cols-[3rem_minmax(0,1fr)] gap-4">
      <div className="flex flex-col items-center">
        <span
          className={cn(
            "flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl text-white shadow-md",
            tone === "navy" && "bg-brand-navy dark:bg-white dark:text-brand-navy",
            tone === "brand" && "bg-brand-orange",
            tone === "success" && "bg-success"
          )}
        >
          <Icon className="h-6 w-6" />
        </span>
        {!last ? <span className="w-1 flex-1 rounded-full bg-brand-navy/20 dark:bg-white/20" aria-hidden /> : null}
      </div>
      <div className={cn("pb-8 pt-2", last && "pb-0")}>
        <p className="font-bold text-foreground">{title}</p>
        <p className="text-sm text-muted-foreground">{text}</p>
      </div>
    </li>
  );
}

function Stop({ c, i, total, isNext, href }: { c: LearningPathCourse; i: number; total: number; isNext: boolean; href: string }) {
  const hours = hoursLabel(c.minutes);
  return (
    <li className="grid grid-cols-[3rem_minmax(0,1fr)] gap-4">
      <div className="flex flex-col items-center">
        <span
          className={cn(
            "flex h-12 w-12 shrink-0 items-center justify-center rounded-full border-4 border-[#F5F8FC] text-base font-extrabold dark:border-background",
            c.finished ? "bg-success text-white" : isNext ? "bg-brand-orange text-white shadow-lg shadow-brand-orange/30" : "bg-white text-brand-navy ring-2 ring-brand-navy/15 dark:bg-white/10 dark:text-white"
          )}
        >
          {c.finished ? <CheckCircle2 className="h-6 w-6" /> : i + 1}
        </span>
        <span className="w-1 flex-1 rounded-full bg-brand-navy/10 dark:bg-white/10" aria-hidden />
      </div>
      <div className="pb-6">
        <Link
          href={href}
          className={cn(
            "group flex items-center gap-4 rounded-2xl border bg-card p-3 pr-4 transition hover:-translate-y-0.5 hover:shadow-lg",
            isNext ? "border-brand-orange/50 shadow-md ring-1 ring-brand-orange/20" : "border-border hover:border-brand/40"
          )}
        >
          <ProgramCover url={c.cover_url} kind="path" className="hidden aspect-[4/3] w-24 shrink-0 rounded-xl sm:block" />
          <span className="min-w-0 flex-1">
            <span className="flex flex-wrap items-center gap-2">
              <span className="text-[11px] font-bold uppercase tracking-wide text-muted-foreground">
                Stop {i + 1} of {total}
              </span>
              {isNext ? <span className="rounded-full bg-brand-orange px-2 py-0.5 text-[10px] font-bold uppercase text-white">You are here</span> : null}
              {c.finished ? <span className="rounded-full bg-success-soft px-2 py-0.5 text-[10px] font-bold uppercase text-success">Done</span> : null}
            </span>
            <span className="mt-0.5 block font-bold leading-snug text-foreground group-hover:text-brand">{c.title}</span>
            <span className="mt-0.5 block truncate text-xs text-muted-foreground">
              {[c.lesson_count ? `${c.lesson_count} lessons` : null, hours].filter(Boolean).join(" · ")}
              {c.instructor_name ? (
                <>
                  {c.lesson_count || hours ? " · " : ""}
                  <InstructorName id={c.instructor_id} name={c.instructor_name} nested />
                </>
              ) : null}
            </span>
            {c.enrolled && !c.finished && c.lessons_total ? (
              <span className="mt-1.5 flex items-center gap-2">
                <span className="h-1.5 w-28 overflow-hidden rounded-full bg-muted">
                  <span className="block h-full rounded-full bg-brand" style={{ width: `${Math.round(((c.lessons_done ?? 0) / c.lessons_total) * 100)}%` }} />
                </span>
                <span className="text-[11px] font-semibold text-brand">
                  {c.lessons_done}/{c.lessons_total}
                </span>
              </span>
            ) : null}
          </span>
          <span className="hidden shrink-0 items-center gap-1 text-sm font-semibold text-brand sm:inline-flex">
            {c.finished ? "Review" : c.enrolled ? "Continue" : "Open course"} <ArrowRight className="h-4 w-4 transition-transform group-hover:translate-x-0.5" />
          </span>
          <ArrowRight className="h-4 w-4 shrink-0 text-brand sm:hidden" />
        </Link>
      </div>
    </li>
  );
}

