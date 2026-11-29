"use client";

import Link from "next/link";
import { ArrowRight, BookOpen, CheckCircle2, Clock3, Flag, MapPin, PlayCircle, Route, Signal } from "lucide-react";
import type { LearningPath } from "@/services/api/student-features";
import { cn } from "@/lib/utils";
import { levelLabel } from "./program-parts";

/**
 * Learning paths look like a ROUTE (numbered stops on a line), never like a course card: a path is a guided
 * order of several courses, not a course of its own.
 */

/** "125 h" / "45 min" from minutes (rounded) */
export function hoursLabel(minutes: number | undefined) {
  const m = Math.max(0, Math.round(minutes ?? 0));
  if (!m) return null;
  if (m < 60) return `${m} min`;
  const h = Math.round(m / 60);
  return `${h} ${h === 1 ? "hour" : "hours"}`;
}

/** The stops of a path as a small route: ① — ② — ③ … ⚑ */
export function RouteStops({ p, max = 6, dark }: { p: LearningPath; max?: number; dark?: boolean }) {
  const stops = p.courses.slice(0, max);
  const more = p.course_count - stops.length;
  return (
    <div className="flex items-center" aria-label={`${p.course_count} steps`}>
      {stops.map((c, i) => (
        <div key={c.id} className="flex flex-1 items-center last:flex-none">
          <span
            title={`Step ${i + 1}: ${c.title}`}
            className={cn(
              "flex h-8 w-8 shrink-0 items-center justify-center rounded-full text-xs font-extrabold ring-2",
              c.finished
                ? "bg-success text-white ring-success/30"
                : dark
                  ? "bg-white text-[#0B1F3A] ring-white/20"
                  : "bg-[#0B1F3A] text-white ring-[#0B1F3A]/10 dark:bg-white dark:text-[#0B1F3A]"
            )}
          >
            {c.finished ? <CheckCircle2 className="h-4 w-4" /> : i + 1}
          </span>
          <span className={cn("mx-1 h-0.5 min-w-3 flex-1 border-t-2 border-dashed", dark ? "border-white/35" : "border-[#0B1F3A]/25 dark:border-white/25")} />
        </div>
      ))}
      {more > 0 ? (
        <>
          <span className={cn("shrink-0 rounded-full px-2 py-1 text-[11px] font-bold", dark ? "bg-white/15 text-white" : "bg-muted text-muted-foreground")}>+{more}</span>
          <span className={cn("mx-1 h-0.5 w-4 border-t-2 border-dashed", dark ? "border-white/35" : "border-[#0B1F3A]/25 dark:border-white/25")} />
        </>
      ) : null}
      <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-[#E84A27] text-white ring-2 ring-[#E84A27]/25" title="Finish">
        <Flag className="h-4 w-4" />
      </span>
    </div>
  );
}

/** A learning path in a list (home page, /learning-paths): a route card, not a course card. */
export function PathCard({ p }: { p: LearningPath }) {
  const started = p.courses.some((c) => c.enrolled);
  const level = levelLabel(p.level);
  const hours = hoursLabel(p.minutes);
  return (
    <Link
      href={`/learning-paths/${encodeURIComponent(p.slug)}`}
      className="group flex h-full flex-col overflow-hidden rounded-3xl border border-border bg-card shadow-[0_10px_30px_-22px_rgba(11,31,58,0.45)] transition-all duration-300 hover:-translate-y-1 hover:border-brand/40 hover:shadow-[0_22px_44px_-24px_rgba(11,31,58,0.6)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
    >
      {/* route band */}
      <div className="relative overflow-hidden bg-gradient-to-br from-[#0B1F3A] via-[#13325c] to-[#0B1F3A] px-5 pb-6 pt-5 text-white">
        <div className="pointer-events-none absolute -right-10 -top-10 h-40 w-40 rounded-full border-[18px] border-white/[0.04]" aria-hidden />
        <div className="flex items-center justify-between gap-2">
          <span className="inline-flex items-center gap-1.5 rounded-full bg-white/10 px-2.5 py-1 text-[11px] font-bold uppercase tracking-[0.14em]">
            <Route className="h-3.5 w-3.5 text-[#FF8A66]" /> Learning path
          </span>
          {level ? <span className="rounded-full bg-[#E84A27] px-2.5 py-1 text-[11px] font-bold uppercase tracking-wide">{level}</span> : null}
        </div>
        <p className="mt-4 text-[13px] font-medium text-white/70">{p.course_count} courses · one route</p>
        <div className="mt-3">
          <RouteStops p={p} max={4} dark />
        </div>
      </div>

      <div className="flex flex-1 flex-col gap-3 p-5">
        <h3 className="line-clamp-2 text-lg font-bold leading-snug text-foreground transition-colors group-hover:text-brand">{p.title}</h3>
        {p.description ? <p className="line-clamp-2 text-sm leading-relaxed text-muted-foreground">{p.description}</p> : null}
        <div className="flex flex-wrap gap-2 text-xs font-semibold text-muted-foreground">
          <span className="inline-flex items-center gap-1 rounded-full bg-muted px-2.5 py-1">
            <BookOpen className="h-3.5 w-3.5" /> {p.course_count} courses
          </span>
          {p.lesson_count ? <span className="inline-flex items-center gap-1 rounded-full bg-muted px-2.5 py-1">{p.lesson_count} lessons</span> : null}
          {hours ? (
            <span className="inline-flex items-center gap-1 rounded-full bg-muted px-2.5 py-1">
              <Clock3 className="h-3.5 w-3.5" /> {hours}
            </span>
          ) : null}
        </div>
        <p className="flex items-start gap-1.5 text-sm text-foreground/80">
          <MapPin className="mt-0.5 h-4 w-4 shrink-0 text-brand" />
          <span className="line-clamp-1">
            Starts with <b className="font-semibold">{p.courses[0]?.title ?? "—"}</b>
          </span>
        </p>
        {started && p.progress_percent !== undefined ? (
          <div className="space-y-1">
            <div className="flex justify-between text-xs text-muted-foreground">
              <span>
                {p.finished_courses}/{p.course_count} stops done
              </span>
              <span className="font-semibold text-foreground">{p.progress_percent}%</span>
            </div>
            <div className="h-1.5 overflow-hidden rounded-full bg-muted">
              <div className="h-full rounded-full bg-brand" style={{ width: `${Math.max(p.progress_percent, 3)}%` }} />
            </div>
          </div>
        ) : null}
        <div className="mt-auto flex items-center justify-between gap-3 border-t border-border pt-4">
          <span className="text-xs font-medium text-muted-foreground">Follow the courses in order</span>
          <span className="inline-flex shrink-0 items-center gap-1.5 rounded-full bg-[#E84A27] px-4 py-2 text-sm font-semibold text-white transition-colors group-hover:bg-[#D03F1F]">
            {started ? (
              <>
                <PlayCircle className="h-4 w-4" /> Continue
              </>
            ) : (
              <>
                Explore the path <ArrowRight className="h-4 w-4 transition-transform group-hover:translate-x-0.5" />
              </>
            )}
          </span>
        </div>
      </div>
    </Link>
  );
}

/** "What is a learning path" — three steps, shown on the paths pages. */
export function HowPathsWork({ className }: { className?: string }) {
  const steps = [
    { icon: Route, title: "Choose a path", text: "A path is a guided route through several courses — not a single course." },
    { icon: Signal, title: "Go step by step", text: "Take the courses in the order shown. Each one prepares you for the next." },
    { icon: Flag, title: "Reach the finish", text: "Finish every course on the route and earn each course's certificate." },
  ];
  return (
    <ol className={cn("grid gap-3 sm:grid-cols-3", className)}>
      {steps.map((s, i) => (
        <li key={s.title} className="flex gap-3 rounded-2xl border border-border bg-card p-4">
          <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-brand-soft text-brand">
            <s.icon className="h-5 w-5" />
          </span>
          <span>
            <span className="block text-xs font-bold uppercase tracking-wide text-muted-foreground">Step {i + 1}</span>
            <span className="block font-bold text-foreground">{s.title}</span>
            <span className="mt-0.5 block text-sm text-muted-foreground">{s.text}</span>
          </span>
        </li>
      ))}
    </ol>
  );
}
