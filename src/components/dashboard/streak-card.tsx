"use client";

import Link from "next/link";
import { useQuery } from "@tanstack/react-query";
import { BarChart3, CalendarCheck2, Flame, Trophy } from "lucide-react";
import { Card, CardContent } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { learningApi } from "@/services/api/student-features";
import { progressApi } from "@/services/api/progress";
import { cn } from "@/lib/utils";

/**
 * A2: daily learning streak (any saved lesson progress counts as a learning day).
 * A17: plus today's plan from the course schedules, and links to the streak report and leaderboard.
 */
export function StreakCard() {
  const { data, isLoading } = useQuery({
    queryKey: ["my-streak"],
    queryFn: () => learningApi.streak().then((r) => r.data),
    staleTime: 60_000,
  });
  const { data: plans } = useQuery({
    queryKey: ["my-study-plan"],
    queryFn: () => progressApi.myPlans().then((r) => r.data),
    staleTime: 60_000,
  });

  if (isLoading) return <Skeleton className="h-36 rounded-[20px]" />;
  if (!data) return null;

  const current = data.current_streak;
  const message = data.active_today
    ? "You learned today — keep it going tomorrow!"
    : current > 0
      ? "Watch a lesson today to keep your streak alive."
      : "Watch a lesson today to start a streak.";
  const focus = plans?.courses.find((c) => c.status === "behind" && c.started) ?? plans?.courses.find((c) => c.started) ?? null;

  return (
    <Card className="h-full rounded-[20px] border border-lb-line shadow-lb-card">
      <CardContent className="space-y-4 p-5">
        <div className="flex flex-col gap-4 sm:flex-row sm:items-center">
          <div className="flex items-center gap-4">
            <div
              className={cn(
                "flex h-14 w-14 shrink-0 items-center justify-center rounded-2xl",
                current > 0 ? "bg-brand-soft text-brand" : "bg-muted text-muted-foreground"
              )}
            >
              <Flame className="h-7 w-7" aria-hidden />
            </div>
            <div>
              <p className="text-sm font-medium text-muted-foreground">Learning streak</p>
              <p className="text-3xl font-bold">
                {current} <span className="text-base font-semibold text-muted-foreground">{current === 1 ? "day" : "days"}</span>
              </p>
              <p className="text-xs text-muted-foreground">
                Best: {data.longest_streak} · {message}
              </p>
            </div>
          </div>
          <div className="sm:ml-auto">
            <p className="mb-1.5 text-[11px] font-medium uppercase tracking-wide text-muted-foreground">Last 4 weeks</p>
            <div className="grid gap-1" style={{ gridTemplateColumns: "repeat(14, minmax(0, 1fr))" }}>
              {data.last_28_days.map((d) => (
                <span
                  key={d.day}
                  title={`${d.day}${d.active ? " — learned" : ""}`}
                  className={cn(
                    "h-3.5 w-3.5 rounded-[4px]",
                    d.active ? "bg-brand" : "bg-muted",
                    d.day === data.today && "ring-2 ring-brand/40 ring-offset-1 ring-offset-background"
                  )}
                />
              ))}
            </div>
          </div>
        </div>

        <div className="flex flex-col gap-3 border-t pt-3 sm:flex-row sm:items-center">
          <div className="flex min-w-0 flex-1 items-start gap-2.5 text-sm">
            <CalendarCheck2 className="mt-0.5 h-4 w-4 shrink-0 text-brand" aria-hidden />
            {focus ? (
              <p className="min-w-0">
                <span className="font-semibold">Today&apos;s plan: </span>
                {plans && plans.today_goal > 0 ? (
                  <>
                    {plans.today_goal} {plans.today_goal === 1 ? "lesson" : "lessons"} to stay on schedule
                  </>
                ) : (
                  <>you are on schedule</>
                )}
                {" · "}
                <Link href={`/learn/${encodeURIComponent(focus.course.slug)}?tab=schedule`} className="font-medium text-brand hover:underline">
                  {focus.course.title}
                </Link>
              </p>
            ) : (
              <p className="text-muted-foreground">Start a course to get a day-by-day study plan.</p>
            )}
          </div>
          <div className="flex shrink-0 gap-2">
            <Link
              href="/dashboard/streak"
              className="inline-flex items-center gap-1.5 rounded-full border px-3 py-1.5 text-xs font-semibold hover:bg-muted"
            >
              <BarChart3 className="h-3.5 w-3.5" /> Streak report
            </Link>
            <Link
              href="/dashboard/leaderboard"
              className="inline-flex items-center gap-1.5 rounded-full border px-3 py-1.5 text-xs font-semibold hover:bg-muted"
            >
              <Trophy className="h-3.5 w-3.5 text-amber-500" /> Leaderboard
            </Link>
          </div>
        </div>
      </CardContent>
    </Card>
  );
}
