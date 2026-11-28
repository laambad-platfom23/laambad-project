"use client";

import { useState } from "react";
import Link from "next/link";
import { ArrowRight, BookOpen, CheckCircle2, GraduationCap, Layers, Route } from "lucide-react";
import { money, type Bundle } from "@/services/api/course-features";
import type { LearningPath } from "@/services/api/student-features";
import { cn } from "@/lib/utils";

/** Phase 2: diplomas and learning paths on the public website (home page, /diplomas, /learning-paths). */

export function diplomaSaving(b: Pick<Bundle, "courses_value" | "effective_price">) {
  return b.courses_value > b.effective_price ? b.courses_value - b.effective_price : 0;
}
export function diplomaPrice(b: Pick<Bundle, "effective_price" | "currency">) {
  return b.effective_price === 0 ? "Free" : money(b.effective_price, b.currency);
}
const LEVELS: Record<string, string> = { all: "All levels", beginner: "Beginner", intermediate: "Intermediate", advanced: "Advanced", expert: "Expert" };
export const levelLabel = (l: string | null | undefined) => (l ? LEVELS[l.toLowerCase()] ?? l : null);

/** The cover of a diploma / path (or a navy panel with its icon when there is no picture). */
export function ProgramCover({ url, kind, className }: { url: string | null; kind: "diploma" | "path"; className?: string }) {
  const [broken, setBroken] = useState(false);
  const Icon = kind === "diploma" ? Layers : Route;
  return (
    <div className={cn("relative overflow-hidden bg-[#0B1F3A]", className)}>
      {url && !broken ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img
          src={url}
          alt=""
          className="h-full w-full object-cover transition-transform duration-500 group-hover:scale-[1.03]"
          loading="lazy"
          onError={() => setBroken(true)}
        />
      ) : (
        <div className="flex h-full w-full items-center justify-center">
          <Icon className="h-14 w-14 text-white/25" strokeWidth={1.25} />
        </div>
      )}
    </div>
  );
}

function Tag({ children, tone = "light" }: { children: React.ReactNode; tone?: "light" | "brand" | "success" }) {
  return (
    <span
      className={cn(
        "inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-[11px] font-bold uppercase tracking-wide shadow-sm",
        tone === "light" && "bg-white/95 text-[#0B1F3A]",
        tone === "brand" && "bg-[#E84A27] text-white",
        tone === "success" && "bg-success text-success-foreground"
      )}
    >
      {children}
    </span>
  );
}

/** A diploma: several courses at one price. */
export function DiplomaCard({ b }: { b: Bundle }) {
  const save = diplomaSaving(b);
  const shown = b.courses.slice(0, 3);
  return (
    <Link
      href={`/diplomas/${encodeURIComponent(b.slug)}`}
      className="group flex h-full flex-col overflow-hidden rounded-2xl border border-border bg-card shadow-[0_10px_30px_-22px_rgba(11,31,58,0.45)] transition-all duration-300 hover:-translate-y-1 hover:border-brand/40 hover:shadow-[0_18px_40px_-22px_rgba(11,31,58,0.55)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
    >
      <div className="relative">
        <ProgramCover url={b.cover_url} kind="diploma" className="aspect-[16/9] w-full" />
        <div className="absolute left-3 top-3 flex flex-wrap gap-1.5">
          <Tag>
            <GraduationCap className="h-3.5 w-3.5" /> Diploma
          </Tag>
          {b.owned ? <Tag tone="success">Yours</Tag> : null}
        </div>
        {save && !b.owned ? (
          <div className="absolute right-3 top-3">
            <Tag tone="brand">Save {money(save, b.currency)}</Tag>
          </div>
        ) : null}
      </div>
      <div className="flex flex-1 flex-col gap-3 p-5">
        <h3 className="line-clamp-2 text-lg font-bold leading-snug text-foreground transition-colors group-hover:text-brand">{b.title}</h3>
        {b.description ? <p className="line-clamp-2 text-sm leading-relaxed text-muted-foreground">{b.description}</p> : null}
        <ul className="space-y-1.5 text-sm">
          {shown.map((c) => (
            <li key={c.id} className="flex items-start gap-2">
              <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-success" />
              <span className="line-clamp-1 text-foreground/85">{c.title}</span>
            </li>
          ))}
          {b.course_count > shown.length ? (
            <li className="pl-6 text-xs font-medium text-muted-foreground">+ {b.course_count - shown.length} more courses</li>
          ) : null}
        </ul>
        <div className="mt-auto flex items-end justify-between gap-3 border-t border-border pt-4">
          <div>
            <p className="flex items-center gap-1 text-xs font-medium text-muted-foreground">
              <BookOpen className="h-3.5 w-3.5" /> {b.course_count} courses
            </p>
            <p className="mt-0.5 flex items-baseline gap-2">
              <span className="text-2xl font-extrabold text-foreground">{diplomaPrice(b)}</span>
              {save ? <span className="text-sm text-muted-foreground line-through">{money(b.courses_value, b.currency)}</span> : null}
            </p>
          </div>
          <span className="inline-flex shrink-0 items-center gap-1.5 rounded-full bg-[#0B1F3A] px-4 py-2 text-sm font-semibold text-white transition-colors group-hover:bg-[#E84A27] dark:bg-white dark:text-[#0B1F3A] dark:group-hover:bg-[#E84A27] dark:group-hover:text-white">
            {b.owned ? "Open" : "View"} <ArrowRight className="h-4 w-4" />
          </span>
        </div>
      </div>
    </Link>
  );
}

/** A learning path: courses to take in order. */
export function PathCard({ p }: { p: LearningPath }) {
  const steps = p.courses.slice(0, 3);
  const started = p.courses.some((c) => c.enrolled);
  const level = levelLabel(p.level);
  return (
    <Link
      href={`/learning-paths/${encodeURIComponent(p.slug)}`}
      className="group flex h-full flex-col overflow-hidden rounded-2xl border border-border bg-card shadow-[0_10px_30px_-22px_rgba(11,31,58,0.45)] transition-all duration-300 hover:-translate-y-1 hover:border-brand/40 hover:shadow-[0_18px_40px_-22px_rgba(11,31,58,0.55)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
    >
      <div className="relative">
        <ProgramCover url={p.cover_url} kind="path" className="aspect-[16/9] w-full" />
        <div className="absolute left-3 top-3 flex flex-wrap gap-1.5">
          <Tag>
            <Route className="h-3.5 w-3.5" /> Learning path
          </Tag>
          {level ? <Tag tone="brand">{level}</Tag> : null}
        </div>
      </div>
      <div className="flex flex-1 flex-col gap-3 p-5">
        <h3 className="line-clamp-2 text-lg font-bold leading-snug text-foreground transition-colors group-hover:text-brand">{p.title}</h3>
        {p.description ? <p className="line-clamp-2 text-sm leading-relaxed text-muted-foreground">{p.description}</p> : null}
        <ol className="space-y-2 text-sm">
          {steps.map((c, i) => (
            <li key={c.id} className="flex items-center gap-2.5">
              <span
                className={cn(
                  "flex h-6 w-6 shrink-0 items-center justify-center rounded-full text-[11px] font-bold",
                  c.finished ? "bg-success text-success-foreground" : "bg-[#0B1F3A]/8 text-[#0B1F3A] dark:bg-white/10 dark:text-white"
                )}
              >
                {c.finished ? <CheckCircle2 className="h-3.5 w-3.5" /> : i + 1}
              </span>
              <span className="line-clamp-1 text-foreground/85">{c.title}</span>
            </li>
          ))}
          {p.course_count > steps.length ? (
            <li className="pl-8 text-xs font-medium text-muted-foreground">+ {p.course_count - steps.length} more steps</li>
          ) : null}
        </ol>
        {started && p.progress_percent !== undefined ? (
          <div className="space-y-1">
            <div className="flex justify-between text-xs text-muted-foreground">
              <span>
                {p.finished_courses}/{p.course_count} courses finished
              </span>
              <span className="font-semibold text-foreground">{p.progress_percent}%</span>
            </div>
            <div className="h-1.5 overflow-hidden rounded-full bg-muted">
              <div className="h-full rounded-full bg-brand" style={{ width: `${Math.max(p.progress_percent, 3)}%` }} />
            </div>
          </div>
        ) : null}
        <div className="mt-auto flex items-center justify-between gap-3 border-t border-border pt-4">
          <p className="flex items-center gap-1 text-xs font-medium text-muted-foreground">
            <BookOpen className="h-3.5 w-3.5" /> {p.course_count} courses, step by step
          </p>
          <span className="inline-flex shrink-0 items-center gap-1.5 rounded-full bg-[#0B1F3A] px-4 py-2 text-sm font-semibold text-white transition-colors group-hover:bg-[#E84A27] dark:bg-white dark:text-[#0B1F3A] dark:group-hover:bg-[#E84A27] dark:group-hover:text-white">
            {started ? "Continue" : "View path"} <ArrowRight className="h-4 w-4" />
          </span>
        </div>
      </div>
    </Link>
  );
}

/** Loading placeholder for a row of cards. */
export function ProgramCardSkeleton() {
  return (
    <div className="overflow-hidden rounded-2xl border border-border bg-card">
      <div className="aspect-[16/9] w-full animate-pulse bg-muted" />
      <div className="space-y-3 p-5">
        <div className="h-5 w-3/4 animate-pulse rounded bg-muted" />
        <div className="h-4 w-full animate-pulse rounded bg-muted/80" />
        <div className="h-4 w-2/3 animate-pulse rounded bg-muted/80" />
        <div className="h-10 w-full animate-pulse rounded-full bg-muted" />
      </div>
    </div>
  );
}
