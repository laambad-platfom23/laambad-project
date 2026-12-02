"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { keepPreviousData, useQuery } from "@tanstack/react-query";
import { AlertTriangle, BarChart3, CalendarCheck2, Flame, Medal, Search, Trophy, Users } from "lucide-react";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Card, CardContent } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Skeleton } from "@/components/ui/skeleton";
import { PaginationBar } from "@/components/ui/pagination-bar";
import { progressApi, shortDay, type StaffStreakRow, type StreakReport } from "@/services/api/progress";
import { useAuthStore } from "@/store/auth-store";
import { isAdminUser, isStaffUser } from "@/lib/auth-routing";
import { cn, getInitials } from "@/lib/utils";
import { PageTitle } from "@/components/dashboard/page-header";
import { BadgesSection } from "@/components/learning/badges";

/** A17: Streak report — students see their own history; instructors the students of their courses (admins: all). */
export default function StreakReportPage() {
  const user = useAuthStore((s) => s.user);
  if (!user) return <Skeleton className="h-64 rounded-xl" />;
  return isStaffUser(user) ? <StaffReport admin={isAdminUser(user)} /> : <MyReport />;
}

// ───────────────────────── learner ─────────────────────────

const WEEKDAYS = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];

function Stat({ label, value, sub, icon: Icon, tone }: { label: string; value: React.ReactNode; sub?: string; icon: React.ComponentType<{ className?: string }>; tone: string }) {
  return (
    <Card className="border-none shadow-sm">
      <CardContent className="flex items-center gap-3 p-4">
        <span className={cn("flex h-11 w-11 shrink-0 items-center justify-center rounded-xl", tone)}>
          <Icon className="h-5 w-5" />
        </span>
        <div className="min-w-0">
          <p className="text-xs font-medium text-muted-foreground">{label}</p>
          <p className="text-2xl font-bold leading-tight">{value}</p>
          {sub ? <p className="truncate text-xs text-muted-foreground">{sub}</p> : null}
        </div>
      </CardContent>
    </Card>
  );
}

function MyReport() {
  const { data, isLoading } = useQuery({
    queryKey: ["my-streak-report"],
    queryFn: () => progressApi.streakReport().then((r) => r.data),
    staleTime: 60_000,
  });
  if (isLoading || !data) return <Skeleton className="h-96 rounded-xl" />;
  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <PageTitle icon={BarChart3}>Streak report</PageTitle>
          <p className="mt-1 text-muted-foreground">
            A learning day is any day you watch or complete a lesson. {data.active_today ? "You already learned today. 🔥" : "Study one lesson today to keep the fire going."}
          </p>
        </div>
        <Link href="/dashboard/leaderboard" className="inline-flex items-center gap-1.5 rounded-full border px-3 py-1.5 text-sm font-semibold hover:bg-muted">
          <Trophy className="h-4 w-4 text-amber-500" /> Leaderboard
          {data.month_rank ? <span className="text-muted-foreground">· #{data.month_rank.rank} this month</span> : null}
        </Link>
      </div>

      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        <Stat label="Current streak" value={`${data.current_streak} ${data.current_streak === 1 ? "day" : "days"}`} sub={data.active_today ? "Active today" : "Not yet today"} icon={Flame} tone="bg-brand-soft text-brand" />
        <Stat label="Longest streak" value={`${data.longest_streak} ${data.longest_streak === 1 ? "day" : "days"}`} sub={`${data.total_active_days} learning days in total`} icon={Medal} tone="bg-amber-500/10 text-amber-600" />
        <Stat label="This week" value={`${data.this_week.active_days} / 7`} sub={`${data.this_week.lessons} lessons completed`} icon={CalendarCheck2} tone="bg-success-soft text-success" />
        <Stat label="Last 30 days" value={`${data.last_30_days.active_days} days`} sub={`${data.last_30_days.lessons} lessons completed`} icon={BarChart3} tone="bg-primary/10 text-primary" />
      </div>

      <Card className="border-none shadow-sm">
        <CardContent className="p-5">
          <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
            <p className="font-semibold">Your learning year</p>
            <Legend />
          </div>
          <Heatmap data={data} />
        </CardContent>
      </Card>

      <div className="grid gap-4 lg:grid-cols-[minmax(0,1.3fr)_minmax(0,1fr)]">
        <Card className="border-none shadow-sm">
          <CardContent className="p-5">
            <p className="mb-3 flex items-center gap-2 font-semibold">
              <CalendarCheck2 className="h-5 w-5 text-brand" /> Today&apos;s plan
            </p>
            {!data.plan.courses.length ? (
              <p className="text-sm text-muted-foreground">No open course plan. Enroll in a course to get a day-by-day schedule.</p>
            ) : (
              <ul className="divide-y">
                {data.plan.courses.slice(0, 6).map((c) => (
                  <li key={c.course.id} className="flex items-center gap-3 py-2.5">
                    <div className="min-w-0 flex-1">
                      <Link href={`/learn/${encodeURIComponent(c.course.slug)}?tab=schedule`} className="block truncate text-sm font-semibold hover:underline">
                        {c.course.title}
                      </Link>
                      <p className="truncate text-xs text-muted-foreground">
                        {c.lessons_done}/{c.lessons_total} lessons
                        {c.next_section ? ` · next: ${c.next_section.title} (due ${shortDay(c.next_section.due_on, data.today)})` : ""}
                      </p>
                    </div>
                    <PlanBadge status={c.status} goal={c.today_goal} />
                  </li>
                ))}
              </ul>
            )}
          </CardContent>
        </Card>

        <Card className="border-none shadow-sm">
          <CardContent className="space-y-5 p-5">
            <div>
              <p className="mb-2 font-semibold">Best streaks</p>
              {!data.best_runs.length ? (
                <p className="text-sm text-muted-foreground">No learning days yet.</p>
              ) : (
                <ul className="space-y-1.5">
                  {data.best_runs.map((r, i) => (
                    <li key={r.start} className="flex items-center gap-2 text-sm">
                      <span className="w-5 text-xs font-bold text-muted-foreground">{i + 1}.</span>
                      <span className="flex-1 text-muted-foreground">
                        {shortDay(r.start, data.today)}
                        {r.start !== r.end ? ` – ${shortDay(r.end, data.today)}` : ""}
                      </span>
                      <span className="font-semibold">
                        {r.days} {r.days === 1 ? "day" : "days"}
                      </span>
                    </li>
                  ))}
                </ul>
              )}
            </div>
            <div>
              <p className="mb-2 font-semibold">Your study days</p>
              <Weekdays counts={data.weekdays} />
            </div>
          </CardContent>
        </Card>
      </div>
      {/* A38: streak badges (levels an admin names, some with a gift) */}
      <BadgesSection />
    </div>
  );
}

function PlanBadge({ status, goal }: { status: string; goal: number }) {
  if (status === "behind")
    return <span className="shrink-0 rounded-full bg-warning-soft px-2 py-0.5 text-[11px] font-semibold text-warning">{goal} to catch up</span>;
  if (status === "ended") return <span className="shrink-0 rounded-full bg-destructive/10 px-2 py-0.5 text-[11px] font-semibold text-destructive">Plan ended</span>;
  return <span className="shrink-0 rounded-full bg-success-soft px-2 py-0.5 text-[11px] font-semibold text-success">On schedule</span>;
}

const level = (n: number) => (n <= 0 ? 0 : n <= 2 ? 1 : n <= 5 ? 2 : n <= 10 ? 3 : 4);
const LEVELS = ["bg-muted", "bg-brand/30", "bg-brand/55", "bg-brand/80", "bg-brand"];

function Legend() {
  return (
    <span className="flex items-center gap-1 text-[11px] text-muted-foreground">
      Less
      {LEVELS.map((c) => (
        <span key={c} className={cn("h-3 w-3 rounded-[3px]", c)} />
      ))}
      More
    </span>
  );
}

function Heatmap({ data }: { data: StreakReport }) {
  const weeks: StreakReport["calendar"][] = [];
  for (let i = 0; i < data.calendar.length; i += 7) weeks.push(data.calendar.slice(i, i + 7));
  return (
    <div className="overflow-x-auto pb-1">
      <div className="flex min-w-max gap-[3px]">
        {weeks.map((w, wi) => (
          <div key={wi} className="flex flex-col gap-[3px]">
            {w.map((d) => (
              <span
                key={d.day}
                title={d.future ? "" : `${shortDay(d.day, data.today)}: ${d.activity ? `${d.activity} activities, ${d.lessons} lessons done` : "no learning"}`}
                className={cn(
                  "h-3 w-3 rounded-[3px]",
                  d.future ? "bg-transparent" : LEVELS[level(d.activity)],
                  d.day === data.today && "ring-2 ring-brand/50 ring-offset-1 ring-offset-background"
                )}
              />
            ))}
          </div>
        ))}
      </div>
      <p className="mt-2 text-xs text-muted-foreground">Each square is a day (Saturday at the top); the darker, the more you studied.</p>
    </div>
  );
}

function Weekdays({ counts }: { counts: number[] }) {
  // Saturday first (the Somali week)
  const order = [6, 0, 1, 2, 3, 4, 5];
  const max = Math.max(1, ...counts);
  return (
    <div className="flex h-28 items-end gap-2">
      {order.map((i) => (
        <div key={i} className="flex flex-1 flex-col items-center gap-1">
          <span className="text-[10px] tabular-nums text-muted-foreground">{counts[i]}</span>
          <div className="w-full rounded-t-md bg-brand/80" style={{ height: `${Math.max(4, (counts[i] / max) * 72)}px` }} />
          <span className="text-[11px] text-muted-foreground">{WEEKDAYS[i]}</span>
        </div>
      ))}
    </div>
  );
}

// ───────────────────────── staff ─────────────────────────

function StaffReport({ admin }: { admin: boolean }) {
  const [course, setCourse] = useState("all");
  const [sort, setSort] = useState("streak");
  const [text, setText] = useState("");
  const [q, setQ] = useState("");
  const [page, setPage] = useState(1);
  useEffect(() => {
    const t = setTimeout(() => {
      setQ(text.trim());
      setPage(1);
    }, 300);
    return () => clearTimeout(t);
  }, [text]);
  const { data, isLoading, isFetching } = useQuery({
    queryKey: ["staff-streaks", course, sort, q, page],
    queryFn: () => progressApi.staffStreaks({ course, sort, q, page }).then((r) => r.data),
    placeholderData: keepPreviousData,
  });
  const s = data?.summary;
  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <PageTitle icon={BarChart3}>Streak report</PageTitle>
          <p className="mt-1 text-muted-foreground">
            Who studies every day in {admin ? "all courses" : "your courses"}. A learning day is a day with saved lesson progress (Mogadishu time).
          </p>
        </div>
        <Link href="/dashboard/leaderboard" className="inline-flex items-center gap-1.5 rounded-full border px-3 py-1.5 text-sm font-semibold hover:bg-muted">
          <Trophy className="h-4 w-4 text-amber-500" /> Leaderboard
        </Link>
      </div>

      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        <Stat label="Students" value={s ? s.students.toLocaleString() : "—"} sub={s ? `${s.active_7.toLocaleString()} studied in the last 7 days` : undefined} icon={Users} tone="bg-primary/10 text-primary" />
        <Stat label="Active today" value={s ? s.active_today.toLocaleString() : "—"} icon={Flame} tone="bg-brand-soft text-brand" />
        <Stat label="On a streak" value={s ? s.on_streak.toLocaleString() : "—"} sub={s ? `average ${s.avg_streak} days` : undefined} icon={Medal} tone="bg-success-soft text-success" />
        <Stat label="Streak at risk" value={s ? s.at_risk.toLocaleString() : "—"} sub="on a streak but not active today" icon={AlertTriangle} tone="bg-warning-soft text-warning" />
      </div>

      <div className="flex flex-wrap items-center gap-2">
        <div className="relative w-full sm:w-72">
          <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
          <Input value={text} onChange={(e) => setText(e.target.value)} placeholder="Search a name or e-mail" className="pl-9" />
        </div>
        <select
          value={course}
          onChange={(e) => {
            setCourse(e.target.value);
            setPage(1);
          }}
          className="h-10 w-full rounded-md border bg-background px-3 text-sm sm:w-72"
          aria-label="Course"
        >
          <option value="all">{admin ? "All courses" : "All my courses"}</option>
          {(data?.courses ?? []).map((c) => (
            <option key={c.id} value={c.id}>
              {c.title}
            </option>
          ))}
        </select>
        <select
          value={sort}
          onChange={(e) => {
            setSort(e.target.value);
            setPage(1);
          }}
          className="h-10 rounded-md border bg-background px-3 text-sm"
          aria-label="Sort"
        >
          <option value="streak">Longest current streak</option>
          <option value="longest">Best streak ever</option>
          <option value="active">Recently active</option>
          <option value="inactive">Inactive longest</option>
          <option value="name">Name</option>
        </select>
        {isFetching && !isLoading ? <span className="text-xs text-muted-foreground">Loading…</span> : null}
      </div>

      {isLoading ? (
        <Skeleton className="h-64 rounded-xl" />
      ) : !data?.data.length ? (
        <Card className="border-dashed">
          <CardContent className="py-14 text-center text-sm text-muted-foreground">No students match.</CardContent>
        </Card>
      ) : (
        <div className="space-y-4">
          <div className="overflow-hidden rounded-xl border bg-card">
            <div className="hidden grid-cols-[minmax(0,1.6fr)_6rem_6rem_7rem_6rem_7rem] gap-4 border-b bg-muted/40 px-4 py-2.5 text-xs font-semibold uppercase tracking-wide text-muted-foreground lg:grid">
              <span>Student</span>
              <span>Streak</span>
              <span>Best</span>
              <span>Days (7 / 30)</span>
              <span>Lessons 30d</span>
              <span>Last active</span>
            </div>
            <ul className="divide-y">
              {data.data.map((r) => (
                <StaffLine key={r.student.id} r={r} today={data.today} />
              ))}
            </ul>
          </div>
          <PaginationBar page={data.page} pageSize={data.page_size} total={data.total} onPage={setPage} noun="students" />
        </div>
      )}
    </div>
  );
}

function StaffLine({ r, today }: { r: StaffStreakRow; today: string }) {
  return (
    <li className="grid grid-cols-2 gap-3 px-4 py-3 lg:grid-cols-[minmax(0,1.6fr)_6rem_6rem_7rem_6rem_7rem] lg:items-center lg:gap-4">
      <div className="col-span-2 flex min-w-0 items-center gap-3 lg:col-span-1">
        <Avatar className="h-9 w-9">
          {r.student.avatar_url ? <AvatarImage src={r.student.avatar_url} alt="" className="object-cover" /> : null}
          <AvatarFallback className="text-xs">{getInitials(r.student.name || "?")}</AvatarFallback>
        </Avatar>
        <div className="min-w-0">
          <p className="truncate text-sm font-semibold">{r.student.name}</p>
          <p className="truncate text-xs text-muted-foreground">{r.student.email}</p>
        </div>
      </div>
      <span className="flex items-center gap-1 text-sm font-semibold">
        <Flame className={cn("h-4 w-4", r.current_streak ? "text-brand" : "text-muted-foreground/40")} />
        {r.current_streak}
        {r.at_risk ? <span className="ml-1 rounded-full bg-warning-soft px-1.5 text-[10px] font-semibold text-warning">at risk</span> : null}
        {r.active_today ? <span className="ml-1 rounded-full bg-success-soft px-1.5 text-[10px] font-semibold text-success">today</span> : null}
      </span>
      <span className="text-sm text-muted-foreground">
        <span className="lg:hidden">Best: </span>
        {r.longest_streak} d
      </span>
      <span className="text-sm tabular-nums">
        {r.active_7} / {r.active_30}
      </span>
      <span className="text-sm tabular-nums">
        <span className="lg:hidden">Lessons: </span>
        {r.lessons_30}
      </span>
      <span className="text-sm text-muted-foreground">{r.last_active ? (r.last_active === today ? "Today" : shortDay(r.last_active, today)) : "Never"}</span>
    </li>
  );
}
