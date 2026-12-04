"use client";

import { useState } from "react";
import { keepPreviousData, useQuery } from "@tanstack/react-query";
import { BookCheck, Clock, Crown, Flame, GraduationCap, Info, Medal, Trophy, CalendarDays } from "lucide-react";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Card, CardContent } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { progressApi, type LeaderRow } from "@/services/api/progress";
import { cn, getInitials } from "@/lib/utils";
import { PageTitle } from "@/components/dashboard/page-header";
import { BADGE_ICON } from "@/components/learning/badges";

const PERIODS = [
  { key: "week", label: "This week" },
  { key: "month", label: "This month" },
  { key: "all", label: "All time" },
] as const;

/**
 * A17: Leaderboard — points from lessons completed, minutes watched, courses completed, active days
 * (learning sessions) and the current streak. Students only; a period and (optionally) one course.
 */
export default function LeaderboardPage() {
  const [period, setPeriod] = useState<string>("month");
  const [course, setCourse] = useState("all");
  const { data, isLoading, isFetching } = useQuery({
    queryKey: ["leaderboard", period, course],
    queryFn: () => progressApi.leaderboard({ period, course }).then((r) => r.data),
    placeholderData: keepPreviousData,
    staleTime: 60_000,
  });
  const podium = (data?.top ?? []).slice(0, 3);
  const rest = (data?.top ?? []).slice(3);
  const meOutside = data?.me && !data.top.some((r) => r.me) ? data.me : null;

  return (
    <div className="space-y-6">
      <div>
        <PageTitle icon={Trophy}>Leaderboard</PageTitle>
        <p className="mt-1 text-muted-foreground">
          The most active learners. Points come from lessons, minutes watched, finished courses, learning days and your streak.
        </p>
      </div>

      <div className="flex flex-wrap items-center gap-2">
        <div className="inline-flex rounded-full border bg-card p-1">
          {PERIODS.map((p) => (
            <button
              key={p.key}
              type="button"
              onClick={() => setPeriod(p.key)}
              className={cn(
                "rounded-full px-3.5 py-1.5 text-sm font-semibold transition",
                period === p.key ? "bg-brand text-white" : "text-muted-foreground hover:text-foreground"
              )}
            >
              {p.label}
            </button>
          ))}
        </div>
        <select
          value={course}
          onChange={(e) => setCourse(e.target.value)}
          className="h-10 w-full rounded-md border bg-background px-3 text-sm sm:w-80"
          aria-label="Course"
        >
          <option value="all">Everyone on Laambad</option>
          {(data?.courses ?? []).map((c) => (
            <option key={c.id} value={c.id}>
              {c.title}
            </option>
          ))}
        </select>
        {isFetching && !isLoading ? <span className="text-xs text-muted-foreground">Loading…</span> : null}
      </div>

      {isLoading ? (
        <Skeleton className="h-96 rounded-xl" />
      ) : !data?.top.length ? (
        <Card className="border-dashed">
          <CardContent className="py-14 text-center text-sm text-muted-foreground">
            <Trophy className="mx-auto mb-3 h-10 w-10 text-muted-foreground/40" />
            Nobody has points in this period yet. Complete a lesson to be first!
          </CardContent>
        </Card>
      ) : (
        <>
          {data.me ? <MyRank me={data.me} ranked={data.ranked} /> : null}

          <div className="grid gap-3 sm:grid-cols-3">
            {podium.map((r) => (
              <PodiumCard key={`${r.rank}-${r.name}`} r={r} />
            ))}
          </div>

          {rest.length || meOutside ? (
            <div className="overflow-hidden rounded-xl border bg-card">
              <div className="hidden grid-cols-[3rem_minmax(0,1fr)_5rem_5rem_5rem_5rem_5rem_6rem] gap-3 border-b bg-muted/40 px-4 py-2.5 text-xs font-semibold uppercase tracking-wide text-muted-foreground md:grid">
                <span>#</span>
                <span>Learner</span>
                <span title="Lessons completed">Lessons</span>
                <span title="Minutes watched">Minutes</span>
                <span title="Courses completed">Courses</span>
                <span title="Learning days">Days</span>
                <span title="Current streak">Streak</span>
                <span className="text-right">Points</span>
              </div>
              <ul className="divide-y">
                {rest.map((r) => (
                  <Line key={`${r.rank}-${r.name}`} r={r} />
                ))}
                {meOutside ? (
                  <>
                    <li className="px-4 py-1 text-center text-xs text-muted-foreground">…</li>
                    <Line r={meOutside} />
                  </>
                ) : null}
              </ul>
            </div>
          ) : null}

          <Card className="border-none bg-muted/40 shadow-none">
            <CardContent className="flex flex-wrap items-start gap-x-6 gap-y-2 p-4 text-xs text-muted-foreground">
              <span className="flex items-center gap-1.5 font-semibold text-foreground">
                <Info className="h-4 w-4" /> How points work
              </span>
              <span>Lesson completed: {data.points.lesson}</span>
              <span>Minute watched: {data.points.minute}</span>
              <span>Course completed: {data.points.course}</span>
              <span>Learning day (session): {data.points.active_day}</span>
              <span>Each day of your current streak: {data.points.streak_day}</span>
              {/* A46 */}
              {data.points.book_page ? <span>Book page read: {data.points.book_page}</span> : null}
              {data.points.exam_practice ? <span>Exam prep practice: {data.points.exam_practice} (+{data.points.exam_passed ?? 0} if passed)</span> : null}
            </CardContent>
          </Card>
        </>
      )}
    </div>
  );
}

function MyRank({ me, ranked }: { me: LeaderRow; ranked: number }) {
  return (
    <Card className="border-brand/30 bg-brand-soft/40 shadow-sm">
      <CardContent className="flex flex-wrap items-center gap-4 p-4">
        <span className="flex h-12 w-12 items-center justify-center rounded-full bg-brand text-lg font-bold text-white">#{me.rank}</span>
        <div className="min-w-0 flex-1">
          <p className="font-semibold">Your place</p>
          <p className="text-sm text-muted-foreground">
            {me.points.toLocaleString()} points · #{me.rank} of {ranked.toLocaleString()} learners
          </p>
        </div>
        <Breakdown r={me} />
      </CardContent>
    </Card>
  );
}

function Breakdown({ r }: { r: LeaderRow }) {
  const items = [
    { icon: BookCheck, v: r.lessons, t: "lessons" },
    { icon: Clock, v: r.minutes, t: "min" },
    { icon: GraduationCap, v: r.courses, t: "courses" },
    { icon: CalendarDays, v: r.active_days, t: "days" },
    { icon: Flame, v: r.streak, t: "streak" },
  ];
  return (
    <div className="flex flex-wrap gap-2">
      {items.map((x) => (
        <span key={x.t} className="inline-flex items-center gap-1 rounded-full bg-background px-2 py-1 text-xs">
          <x.icon className="h-3.5 w-3.5 text-brand" />
          <b className="tabular-nums">{x.v.toLocaleString()}</b> {x.t}
        </span>
      ))}
    </div>
  );
}

const MEDAL = ["text-amber-500", "text-slate-400", "text-orange-700"];

function PodiumCard({ r }: { r: LeaderRow }) {
  const i = r.rank - 1;
  return (
    <Card className={cn("border-none shadow-sm", r.me && "ring-2 ring-brand")}>
      <CardContent className="flex flex-col items-center gap-2 p-5 text-center">
        {r.rank === 1 ? <Crown className="h-6 w-6 text-amber-500" /> : <Medal className={cn("h-6 w-6", MEDAL[i] ?? "text-muted-foreground")} />}
        <Avatar className="h-16 w-16">
          {r.avatar_url ? <AvatarImage src={r.avatar_url} alt="" className="object-cover" /> : null}
          <AvatarFallback>{getInitials(r.name)}</AvatarFallback>
        </Avatar>
        <p className="font-semibold">
          #{r.rank} {r.name}
          {r.me ? " (you)" : ""}
        </p>
        {r.badge ? <BadgeChip badge={r.badge} /> : null}
        <p className="text-2xl font-bold text-brand">{r.points.toLocaleString()}</p>
        <p className="text-xs text-muted-foreground">
          {r.lessons} lessons · {r.minutes} min · {r.streak}🔥
        </p>
      </CardContent>
    </Card>
  );
}

function Line({ r }: { r: LeaderRow }) {
  return (
    <li
      className={cn(
        "grid grid-cols-[3rem_minmax(0,1fr)_auto] items-center gap-3 px-4 py-2.5 md:grid-cols-[3rem_minmax(0,1fr)_5rem_5rem_5rem_5rem_5rem_6rem]",
        r.me && "bg-brand-soft/50"
      )}
    >
      <span className="text-sm font-bold tabular-nums text-muted-foreground">#{r.rank}</span>
      <span className="flex min-w-0 items-center gap-2.5">
        <Avatar className="h-8 w-8">
          {r.avatar_url ? <AvatarImage src={r.avatar_url} alt="" className="object-cover" /> : null}
          <AvatarFallback className="text-[10px]">{getInitials(r.name)}</AvatarFallback>
        </Avatar>
        <span className="min-w-0">
          <span className="block truncate text-sm font-semibold">
            {r.name}
            {r.me ? " (you)" : ""}
          </span>
          {r.badge ? <BadgeChip badge={r.badge} small /> : null}
        </span>
      </span>
      <span className="hidden text-sm tabular-nums md:block">{r.lessons}</span>
      <span className="hidden text-sm tabular-nums md:block">{r.minutes}</span>
      <span className="hidden text-sm tabular-nums md:block">{r.courses}</span>
      <span className="hidden text-sm tabular-nums md:block">{r.active_days}</span>
      <span className="hidden text-sm tabular-nums md:block">{r.streak}</span>
      <span className="text-right text-sm font-bold tabular-nums">{r.points.toLocaleString()}</span>
    </li>
  );
}

/** A38: the learner's best streak badge next to the name */
function BadgeChip({ badge, small }: { badge: { title: string; icon: string; days: number }; small?: boolean }) {
  const I = BADGE_ICON[badge.icon] ?? Flame;
  return (
    <span className={cn("inline-flex items-center gap-1 rounded-full bg-brand-orange/10 font-semibold text-brand-orange", small ? "mt-0.5 px-1.5 py-px text-[10px]" : "px-2 py-0.5 text-xs")} title={`${badge.days} days in a row`}>
      <I className={small ? "h-3 w-3" : "h-3.5 w-3.5"} /> {badge.title}
    </span>
  );
}
