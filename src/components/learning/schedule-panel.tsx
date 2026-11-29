"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import Link from "next/link";
import { CalendarCheck2, CheckCircle2, Clock, Flame, Loader2, RotateCcw } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { progressApi, shortDay, type CoursePlan, type PlanSection } from "@/services/api/progress";
import { cn } from "@/lib/utils";

const STATUS: Record<CoursePlan["status"], { label: string; tone: string }> = {
  finished: { label: "Plan complete", tone: "bg-success-soft text-success" },
  on_track: { label: "On schedule", tone: "bg-success-soft text-success" },
  ahead: { label: "Ahead of schedule", tone: "bg-success-soft text-success" },
  behind: { label: "Behind schedule", tone: "bg-warning-soft text-warning" },
  ended: { label: "Plan time is over", tone: "bg-destructive/10 text-destructive" },
};

/** A17: the course contents schedule — every topic with its days and due date, linked to the streak. */
export function SchedulePanel({ courseId, onOpenSection }: { courseId: string; onOpenSection?: (sectionId: string) => void }) {
  const qc = useQueryClient();
  const { data, isLoading } = useQuery({
    queryKey: ["study-plan", courseId],
    queryFn: () => progressApi.coursePlan(courseId).then((r) => r.data),
    staleTime: 30_000,
  });
  const restart = useMutation({
    mutationFn: () => progressApi.restartPlan(courseId).then((r) => r.data),
    onSuccess: (plan) => {
      qc.setQueryData(["study-plan", courseId], plan);
      qc.invalidateQueries({ queryKey: ["my-study-plan"] });
      toast.success("Your plan starts again today");
    },
    onError: () => toast.error("Could not restart the plan"),
  });

  if (isLoading) return <Skeleton className="h-64 rounded-xl" />;
  if (!data || !data.sections.length) {
    return <p className="py-10 text-center text-sm text-muted-foreground">This course has no topics to schedule yet.</p>;
  }
  const st = STATUS[data.status];
  const pct = data.lessons_total ? Math.round((data.lessons_done / data.lessons_total) * 100) : 0;
  const expectedPct = data.lessons_total ? Math.round((data.expected_done / data.lessons_total) * 100) : 0;

  return (
    <div className="space-y-4">
      <div className="rounded-xl border bg-card p-4">
        <div className="flex flex-wrap items-start gap-3">
          <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-brand-soft text-brand">
            <CalendarCheck2 className="h-5 w-5" />
          </div>
          <div className="min-w-0 flex-1">
            <div className="flex flex-wrap items-center gap-2">
              <p className="font-semibold">Study plan</p>
              <span className={cn("rounded-full px-2 py-0.5 text-[11px] font-semibold", st.tone)}>{st.label}</span>
              {data.preview ? <span className="rounded-full bg-muted px-2 py-0.5 text-[11px] font-semibold">Preview (starts today)</span> : null}
            </div>
            <p className="mt-0.5 text-sm text-muted-foreground">
              {shortDay(data.started_on, data.today)} → {shortDay(data.ends_on, data.today)} · {data.total_days} {data.total_days === 1 ? "day" : "days"}
              {data.status !== "finished" && data.day_number >= 1 && data.day_number <= data.total_days ? ` · today is day ${data.day_number}` : ""}
            </p>
          </div>
          {!data.preview && (data.status === "ended" || data.status === "behind") ? (
            <Button size="sm" variant="outline" onClick={() => restart.mutate()} disabled={restart.isPending}>
              {restart.isPending ? <Loader2 className="h-4 w-4 animate-spin" /> : <RotateCcw className="h-4 w-4" />} Restart from today
            </Button>
          ) : null}
        </div>

        <div className="mt-4">
          <div className="mb-1 flex justify-between text-xs text-muted-foreground">
            <span>
              {data.lessons_done} / {data.lessons_total} lessons done
            </span>
            <span>Plan for today: {data.expected_done}</span>
          </div>
          <div className="relative h-2.5 overflow-hidden rounded-full bg-muted">
            <div className="absolute inset-y-0 left-0 rounded-full bg-brand" style={{ width: `${pct}%` }} />
            <div className="absolute inset-y-0 w-0.5 bg-foreground/60" style={{ left: `calc(${expectedPct}% - 1px)` }} title="Where the plan expects you today" />
          </div>
        </div>

        {data.status !== "finished" ? (
          <p className="mt-3 flex items-start gap-2 rounded-lg bg-muted/50 px-3 py-2 text-sm">
            <Flame className="mt-0.5 h-4 w-4 shrink-0 text-brand" />
            {data.status === "ended" ? (
              <span>The planned time is over. Restart the plan from today to get new due dates for the topics you have left.</span>
            ) : data.today_goal > 0 ? (
              <span>
                Today&apos;s goal: <b>{data.today_goal}</b> {data.today_goal === 1 ? "lesson" : "lessons"} to be back on schedule. Every lesson you
                study also keeps your streak alive.
              </span>
            ) : (
              <span>You are on schedule. Study a little today to keep your streak alive.</span>
            )}
          </p>
        ) : null}
      </div>

      <ol className="space-y-2">
        {data.sections.map((s, i) => (
          <SectionLine key={s.id} s={s} index={i} today={data.today} onOpen={onOpenSection ? () => onOpenSection(s.id) : undefined} />
        ))}
      </ol>
      <p className="text-xs text-muted-foreground">
        Days marked “auto” follow a pace of about 2 lessons a day. See your history in the{" "}
        <Link href="/dashboard/streak" className="font-medium text-brand hover:underline">
          streak report
        </Link>
        .
      </p>
    </div>
  );
}

function SectionLine({ s, index, today, onOpen }: { s: PlanSection; index: number; today: string; onOpen?: () => void }) {
  const tone =
    s.status === "done"
      ? "border-success/30"
      : s.status === "late"
        ? "border-destructive/40"
        : s.status === "current"
          ? "border-brand/50 ring-1 ring-brand/20"
          : "";
  const label =
    s.status === "done"
      ? "Done"
      : s.status === "late"
        ? `Late · was due ${shortDay(s.due_on, today)}`
        : s.status === "current"
          ? s.due_on === today
            ? "Due today"
            : `Now · due ${shortDay(s.due_on, today)}`
          : `Starts ${shortDay(s.starts_on, today)}`;
  const Body = (
    <>
      <span
        className={cn(
          "flex h-7 w-7 shrink-0 items-center justify-center rounded-full text-xs font-bold",
          s.status === "done" ? "bg-success-soft text-success" : s.status === "current" ? "bg-brand text-white" : "bg-muted text-muted-foreground"
        )}
      >
        {s.status === "done" ? <CheckCircle2 className="h-4 w-4" /> : index + 1}
      </span>
      <span className="min-w-0 flex-1">
        <span className="block truncate text-sm font-semibold">{s.title}</span>
        <span className="text-xs text-muted-foreground">
          {s.lessons ? `${s.lessons_done}/${s.lessons} lessons` : ""}
          {s.lessons && s.quizzes ? " · " : ""}
          {s.quizzes ? `${s.quizzes_passed}/${s.quizzes} ${s.quizzes === 1 ? "quiz" : "quizzes"}` : ""}
          {" · "}
          {s.days} {s.days === 1 ? "day" : "days"}
          {s.auto ? " (auto)" : ""}
        </span>
      </span>
      <span
        className={cn(
          "inline-flex shrink-0 items-center gap-1 rounded-full px-2 py-0.5 text-[11px] font-semibold",
          s.status === "done"
            ? "bg-success-soft text-success"
            : s.status === "late"
              ? "bg-destructive/10 text-destructive"
              : s.status === "current"
                ? "bg-brand-soft text-brand"
                : "bg-muted text-muted-foreground"
        )}
      >
        {s.status !== "done" ? <Clock className="h-3 w-3" /> : null}
        {label}
      </span>
    </>
  );
  return (
    <li className={cn("rounded-xl border bg-card", tone)}>
      {onOpen ? (
        <button type="button" onClick={onOpen} className="flex w-full items-center gap-3 px-3 py-2.5 text-left hover:bg-muted/40">
          {Body}
        </button>
      ) : (
        <div className="flex items-center gap-3 px-3 py-2.5">{Body}</div>
      )}
    </li>
  );
}
