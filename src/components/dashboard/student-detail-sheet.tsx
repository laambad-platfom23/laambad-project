"use client";

import { useState } from "react";
import Link from "next/link";
import { useQuery } from "@tanstack/react-query";
import { Activity, BookOpen, BrainCircuit, CheckCircle2, CircleDashed, ClipboardList, Flame, PlayCircle } from "lucide-react";
import { Sheet, SheetContent, SheetDescription, SheetTitle } from "@/components/ui/sheet";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Skeleton } from "@/components/ui/skeleton";
import { studentDetailApi, type StudentDetail } from "@/services/api/instructor";
import { cn, formatDate, getApiErrorMessage, getInitials, timeAgo } from "@/lib/utils";

const TABS = [
  { id: "lessons", label: "Lessons", icon: PlayCircle },
  { id: "quizzes", label: "Quizzes", icon: BrainCircuit },
  { id: "assignments", label: "Assignments", icon: ClipboardList },
  { id: "activity", label: "Activity", icon: Activity },
] as const;

const ACTIVENESS: Record<StudentDetail["summary"]["activeness"], [string, string]> = {
  very_active: ["Very active", "bg-success-soft text-success"],
  active: ["Active", "bg-lb-tint text-lb-accent"],
  low: ["Low activity", "bg-warning-soft text-warning"],
  inactive: ["Not active (30 days)", "bg-destructive/10 text-destructive"],
};

function Tile({ label, value, sub }: { label: string; value: React.ReactNode; sub?: string }) {
  return (
    <div className="rounded-xl border bg-card p-3">
      <p className="text-[11px] font-semibold uppercase tracking-wide text-muted-foreground">{label}</p>
      <p className="mt-0.5 text-lg font-bold leading-tight tabular-nums">{value}</p>
      {sub ? <p className="text-[11px] text-muted-foreground">{sub}</p> : null}
    </div>
  );
}

/**
 * A68: "My students" → one student's details in one course: which lessons they watched, their quizzes and
 * assignments, and how active they are (learning days of the last 30 days).
 */
export function StudentDetailSheet({ enrollmentId, onClose }: { enrollmentId: string | null; onClose: () => void }) {
  const [tab, setTab] = useState<(typeof TABS)[number]["id"]>("lessons");
  const { data, isLoading, error } = useQuery({
    queryKey: ["staff-student-detail", enrollmentId],
    queryFn: () => studentDetailApi.get(enrollmentId!).then((r) => r.data),
    enabled: !!enrollmentId,
    staleTime: 30_000,
  });

  return (
    <Sheet open={!!enrollmentId} onOpenChange={(o) => !o && onClose()}>
      <SheetContent side="right" className="flex w-full flex-col gap-0 overflow-hidden p-0 sm:max-w-2xl">
        {isLoading || !data ? (
          <div className="space-y-3 p-6">
            <SheetTitle className="sr-only">Student details</SheetTitle>
            <SheetDescription className="sr-only">Loading</SheetDescription>
            {error ? (
              <p className="text-sm text-destructive">{getApiErrorMessage(error, "Could not load the student")}</p>
            ) : (
              <>
                <Skeleton className="h-16 rounded-xl" />
                <Skeleton className="h-24 rounded-xl" />
                <Skeleton className="h-64 rounded-xl" />
              </>
            )}
          </div>
        ) : (
          <>
            <div className="border-b p-5 pr-12">
              <div className="flex items-center gap-3">
                <Avatar className="h-12 w-12">
                  {data.student.avatar_url ? <AvatarImage src={data.student.avatar_url} alt="" className="object-cover" /> : null}
                  <AvatarFallback>{getInitials(data.student.name || "?")}</AvatarFallback>
                </Avatar>
                <div className="min-w-0">
                  <SheetTitle className="truncate text-lg">{data.student.name}</SheetTitle>
                  <SheetDescription className="truncate text-xs">
                    {data.student.email}
                    {data.student.phone ? ` · ${data.student.phone}` : ""}
                  </SheetDescription>
                </div>
                <span className={cn("ml-auto shrink-0 rounded-full px-2.5 py-1 text-[11px] font-semibold", ACTIVENESS[data.summary.activeness][1])}>
                  {ACTIVENESS[data.summary.activeness][0]}
                </span>
              </div>
              <p className="mt-3 flex items-center gap-2 text-sm">
                <BookOpen className="h-4 w-4 shrink-0 text-muted-foreground" />
                <Link href={`/courses/${encodeURIComponent(data.course.slug)}`} className="truncate font-medium hover:underline">
                  {data.course.title}
                </Link>
              </p>
              <p className="mt-1 text-xs text-muted-foreground">
                Enrolled {data.enrollment.enrolled_at ? formatDate(data.enrollment.enrolled_at) : "—"}
                {data.summary.last_activity_at ? ` · last activity ${timeAgo(data.summary.last_activity_at)}` : ""}
                {data.enrollment.completed_at ? ` · completed ${formatDate(data.enrollment.completed_at)}` : ""}
              </p>
              <div className="mt-4 grid grid-cols-2 gap-2 sm:grid-cols-4">
                <Tile label="Lessons" value={`${data.summary.lessons_done}/${data.summary.lessons_total}`} sub={`${data.summary.percent}% done`} />
                <Tile label="Quizzes passed" value={`${data.summary.quizzes_passed}/${data.summary.quizzes_total}`} />
                <Tile label="Assignments" value={`${data.summary.assignments_submitted}/${data.summary.assignments_total}`} sub="submitted" />
                <Tile label="Active days" value={data.summary.active_days_30} sub={`last 30 days · ${data.summary.active_days_7} this week`} />
              </div>
            </div>

            <div className="lb-no-scrollbar flex gap-1 overflow-x-auto border-b px-5 py-2" role="tablist">
              {TABS.map((t) => (
                <button
                  key={t.id}
                  type="button"
                  role="tab"
                  aria-selected={tab === t.id}
                  onClick={() => setTab(t.id)}
                  className={cn(
                    "flex shrink-0 items-center gap-1.5 rounded-lg px-3 py-1.5 text-[13px] font-semibold transition-colors",
                    tab === t.id ? "bg-lb-navy text-white dark:bg-lb-orange dark:text-lb-navy" : "text-muted-foreground hover:bg-muted hover:text-foreground",
                  )}
                >
                  <t.icon className="h-4 w-4" /> {t.label}
                </button>
              ))}
            </div>

            <div className="min-h-0 flex-1 overflow-y-auto p-5">
              {tab === "lessons" ? <LessonsTab d={data} /> : tab === "quizzes" ? <QuizzesTab d={data} /> : tab === "assignments" ? <AssignmentsTab d={data} /> : <ActivityTab d={data} />}
            </div>
          </>
        )}
      </SheetContent>
    </Sheet>
  );
}

function Empty({ children }: { children: React.ReactNode }) {
  return <p className="rounded-xl border border-dashed p-8 text-center text-sm text-muted-foreground">{children}</p>;
}

function LessonsTab({ d }: { d: StudentDetail }) {
  if (!d.summary.lessons_total) return <Empty>This course has no lessons yet.</Empty>;
  return (
    <div className="space-y-5">
      {d.sections.map((s) =>
        s.lessons.length ? (
          <section key={s.id}>
            <h3 className="mb-2 text-xs font-semibold uppercase tracking-wide text-muted-foreground">{s.title}</h3>
            <ul className="divide-y rounded-xl border">
              {s.lessons.map((l) => (
                <li key={l.id} className="flex items-center gap-3 px-3 py-2.5">
                  {l.completed ? (
                    <CheckCircle2 className="h-4 w-4 shrink-0 text-success" aria-label="Completed" />
                  ) : l.percent > 0 ? (
                    <PlayCircle className="h-4 w-4 shrink-0 text-lb-orange" aria-label="Started" />
                  ) : (
                    <CircleDashed className="h-4 w-4 shrink-0 text-muted-foreground/50" aria-label="Not started" />
                  )}
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-sm">{l.title}</span>
                    {l.at ? <span className="block text-[11px] text-muted-foreground">{timeAgo(l.at)}</span> : null}
                  </span>
                  <span className="w-20 shrink-0">
                    <span className="block h-1.5 overflow-hidden rounded-full bg-muted">
                      <span className={cn("block h-full rounded-full", l.completed ? "bg-success" : "bg-lb-orange")} style={{ width: `${l.percent}%` }} />
                    </span>
                    <span className="mt-0.5 block text-right text-[11px] tabular-nums text-muted-foreground">{l.completed ? "Done" : `${l.percent}%`}</span>
                  </span>
                </li>
              ))}
            </ul>
          </section>
        ) : null,
      )}
    </div>
  );
}

function QuizzesTab({ d }: { d: StudentDetail }) {
  if (!d.quizzes.length) return <Empty>This course has no quizzes.</Empty>;
  return (
    <ul className="divide-y rounded-xl border">
      {d.quizzes.map((q) => (
        <li key={q.id} className="flex flex-wrap items-center gap-x-3 gap-y-1 px-3 py-2.5">
          <span className="min-w-0 flex-1">
            <span className="block truncate text-sm font-medium">{q.title}</span>
            <span className="block text-[11px] text-muted-foreground">
              {q.attempts ? `${q.attempts} attempt${q.attempts === 1 ? "" : "s"}${q.last_at ? ` · last ${timeAgo(q.last_at)}` : ""}` : "Not taken yet"} · pass {q.pass_percent}%
            </span>
          </span>
          {q.best_percent != null ? <span className="text-sm font-semibold tabular-nums">{q.best_percent}%</span> : null}
          <span
            className={cn(
              "rounded-full px-2 py-0.5 text-[11px] font-semibold",
              q.passed ? "bg-success-soft text-success" : q.attempts ? "bg-destructive/10 text-destructive" : "bg-muted text-muted-foreground",
            )}
          >
            {q.passed ? "Passed" : q.attempts ? "Not passed" : "—"}
          </span>
        </li>
      ))}
    </ul>
  );
}

function AssignmentsTab({ d }: { d: StudentDetail }) {
  if (!d.assignments.length) return <Empty>This course has no assignments.</Empty>;
  return (
    <ul className="divide-y rounded-xl border">
      {d.assignments.map((a) => {
        const [label, cls] = !a.submitted_at
          ? a.due_at && new Date(a.due_at) < new Date()
            ? ["Missed", "bg-destructive/10 text-destructive"]
            : ["Not submitted", "bg-muted text-muted-foreground"]
          : !a.graded
            ? ["Waiting for a grade", "bg-warning-soft text-warning"]
            : a.passed
              ? ["Passed", "bg-success-soft text-success"]
              : ["Not passed", "bg-destructive/10 text-destructive"];
        return (
          <li key={a.id} className="flex flex-wrap items-center gap-x-3 gap-y-1 px-3 py-2.5">
            <span className="min-w-0 flex-1">
              <span className="block truncate text-sm font-medium">{a.title}</span>
              <span className="block text-[11px] text-muted-foreground">
                {a.submitted_at ? `Submitted ${formatDate(a.submitted_at)}` : a.due_at ? `Due ${formatDate(a.due_at)}` : "No due date"}
              </span>
            </span>
            {a.grade != null ? (
              <span className="text-sm font-semibold tabular-nums">
                {a.grade}/{a.max_points}
              </span>
            ) : null}
            <span className={cn("rounded-full px-2 py-0.5 text-[11px] font-semibold", cls)}>{label}</span>
          </li>
        );
      })}
    </ul>
  );
}

function ActivityTab({ d }: { d: StudentDetail }) {
  const max = Math.max(1, ...d.calendar.map((c) => c.count));
  return (
    <div className="space-y-5">
      <div className="grid grid-cols-3 gap-2">
        <Tile label="Streak" value={<span className="inline-flex items-center gap-1"><Flame className="h-4 w-4 text-lb-orange" />{d.summary.streak}</span>} sub="days in a row" />
        <Tile label="This week" value={d.summary.active_days_7} sub="learning days" />
        <Tile label="Last 30 days" value={d.summary.active_days_30} sub="learning days" />
      </div>
      <div>
        <p className="mb-2 text-xs font-semibold uppercase tracking-wide text-muted-foreground">Learning days — last 30 days</p>
        <div className="grid grid-cols-10 gap-1.5 sm:grid-cols-[repeat(15,minmax(0,1fr))]">
          {d.calendar.map((c) => (
            <span
              key={c.day}
              title={`${c.day}: ${c.count ? `${c.count} learning action${c.count === 1 ? "" : "s"}` : "no learning"}`}
              className={cn("aspect-square rounded-md", c.count ? "bg-lb-orange" : "bg-muted")}
              style={c.count ? { opacity: 0.35 + 0.65 * (c.count / max) } : undefined}
            />
          ))}
        </div>
        <p className="mt-2 text-xs text-muted-foreground">
          {d.summary.last_learning_day ? `Last learning day: ${formatDate(d.summary.last_learning_day)}.` : "No learning days in the last 30 days."} A learning day is any
          day with lesson progress, a quiz, an e-book page or exam practice (all courses).
        </p>
      </div>
    </div>
  );
}
