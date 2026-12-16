"use client";

/** A83 — small pieces shared by the learner's and the team's mentorship class workspaces. */
import { CalendarClock } from "lucide-react";
import { cn } from "@/lib/utils";
import { STAGE_LABEL, STAGE_STYLE, type ClassProgress, type ClassStage, type StageStatus } from "@/services/api/mentorship";

export function shortDate(iso: string | null | undefined, withYear = true) {
  if (!iso) return "";
  const d = new Date(iso.length === 10 ? `${iso}T00:00:00Z` : iso);
  return d.toLocaleDateString("en-GB", { day: "numeric", month: "short", ...(withYear ? { year: "numeric" } : {}), timeZone: iso.length === 10 ? "UTC" : undefined });
}

export function dateTime(iso: string) {
  return new Date(iso).toLocaleString("en-GB", { weekday: "short", day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" });
}

export function Bar({ value, tone = "orange", className }: { value: number; tone?: "orange" | "navy" | "green"; className?: string }) {
  const v = Math.max(0, Math.min(100, Math.round(value)));
  return (
    <div className={cn("h-2.5 w-full overflow-hidden rounded-full bg-lb-muted", className)} role="progressbar" aria-valuenow={v} aria-valuemin={0} aria-valuemax={100}>
      <div
        className={cn("h-full rounded-full transition-[width]", tone === "navy" ? "bg-lb-navy dark:bg-sky-400" : tone === "green" ? "bg-success" : "bg-lb-orange")}
        style={{ width: `${v}%` }}
      />
    </div>
  );
}

/** "Program completion" (courses) and "Duration progress" (weeks) — two separate bars */
export function DualProgress({ progress, compact }: { progress: ClassProgress; compact?: boolean }) {
  return (
    <div className={cn("grid gap-4", compact ? "sm:grid-cols-2" : "sm:grid-cols-2 sm:gap-6")}>
      <div className="min-w-0">
        <p className="m-0 text-[12px] font-semibold uppercase tracking-[0.06em] text-lb-soft">Program completion</p>
        <p className={cn("m-0 font-extrabold text-lb-ink", compact ? "text-lg" : "text-2xl")}>
          {progress.completion_percent}%
          <span className="ml-2 text-[12.5px] font-medium text-lb-soft">
            {progress.completed_courses} of {progress.total_courses} courses
          </span>
        </p>
        <Bar value={progress.completion_percent} className="mt-2" />
      </div>
      <div className="min-w-0">
        <p className="m-0 text-[12px] font-semibold uppercase tracking-[0.06em] text-lb-soft">Duration progress</p>
        <p className={cn("m-0 font-extrabold text-lb-ink", compact ? "text-lg" : "text-2xl")}>
          {progress.duration_total ? `${progress.duration_elapsed} of ${progress.duration_total} ${progress.duration_unit}` : "—"}
        </p>
        <Bar value={progress.duration_percent} tone="navy" className="mt-2" />
      </div>
    </div>
  );
}

/**
 * A course's scheduled time, so a learner sees where the class is: "16 Dec – 22 Dec · Now · 4 days left",
 * with a thin bar of the days gone.
 */
export function StageSchedule({ stage, className }: { stage: ClassStage; className?: string }) {
  if (!stage.unlock_on) return null;
  const range = stage.closes_on ? `${shortDate(stage.unlock_on, false)} – ${shortDate(stage.closes_on, false)}` : `From ${shortDate(stage.unlock_on, false)}`;
  const when =
    stage.period === "current"
      ? stage.days_left == null
        ? "Now"
        : stage.days_left === 0
          ? "Now · last day"
          : `Now · ${stage.days_left} day${stage.days_left === 1 ? "" : "s"} left`
      : stage.period === "past"
        ? "Time over"
        : stage.period === "future"
          ? "Not yet"
          : null;
  return (
    <div className={cn("min-w-0", className)}>
      <p className="m-0 flex flex-wrap items-center gap-x-1.5 text-[12px] text-lb-soft">
        <CalendarClock className="h-3.5 w-3.5 shrink-0" />
        <span className="tabular-nums">{range}</span>
        {when ? <span className={cn("font-semibold", stage.period === "current" ? "text-lb-orange" : "")}>· {when}</span> : null}
      </p>
      {stage.period === "current" && stage.closes_on ? <Bar value={stage.period_percent} tone="navy" className="mt-1 h-1 max-w-[220px]" /> : null}
    </div>
  );
}

export function StagePill({ status, className }: { status: StageStatus; className?: string }) {
  return <span className={cn("inline-flex shrink-0 items-center rounded-full px-2.5 py-1 text-[11px] font-bold", STAGE_STYLE[status], className)}>{STAGE_LABEL[status]}</span>;
}

/** horizontal tabs that scroll on phones */
export function ClassTabs<T extends string>({ tabs, value, onChange }: { tabs: readonly (readonly [T, string])[]; value: T; onChange: (v: T) => void }) {
  return (
    <div className="lb-no-scrollbar -mx-1 overflow-x-auto px-1">
      <div className="inline-flex min-w-max gap-1 border-b border-lb-line">
        {tabs.map(([id, label]) => (
          <button
            key={id}
            type="button"
            onClick={() => onChange(id)}
            className={cn(
              "-mb-px border-b-2 px-3.5 py-2.5 text-[14px] font-semibold transition-colors",
              value === id ? "border-lb-orange text-lb-ink" : "border-transparent text-lb-soft hover:text-lb-ink"
            )}
          >
            {label}
          </button>
        ))}
      </div>
    </div>
  );
}

export function Stat({ label, value, hint }: { label: string; value: string | number; hint?: string }) {
  return (
    <div className="min-w-0 rounded-2xl border border-lb-line bg-lb-card p-4">
      <p className="m-0 text-[12px] font-semibold uppercase tracking-[0.06em] text-lb-soft">{label}</p>
      <p className="m-0 mt-1 text-2xl font-extrabold tabular-nums text-lb-ink">{value}</p>
      {hint ? <p className="m-0 mt-0.5 text-[12px] text-lb-soft">{hint}</p> : null}
    </div>
  );
}

export const STATUS_BADGE: Record<string, string> = {
  accepted: "bg-success/15 text-success",
  pending: "bg-amber-500/15 text-amber-700 dark:text-amber-300",
  declined: "bg-destructive/10 text-destructive",
  ended: "bg-lb-muted text-lb-soft",
};
