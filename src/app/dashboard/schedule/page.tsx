"use client";

/**
 * A44 — My schedule: the lessons my study plans put on each day, over all my courses.
 * Today / This week / This month / This year / a date range, plus filters (course, to do / done / overdue,
 * search). Each lesson opens in the player.
 */
import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { keepPreviousData, useQuery } from "@tanstack/react-query";
import { AlertTriangle, CalendarDays, CheckCircle2, Circle, Clock, PlayCircle, Search, SlidersHorizontal } from "lucide-react";
import { Card, CardContent } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { PageTitle } from "@/components/dashboard/page-header";
import { progressApi, type MySchedule } from "@/services/api/progress";
import { cn } from "@/lib/utils";

type Period = "today" | "week" | "month" | "year" | "custom";
const PERIODS: { id: Period; label: string }[] = [
  { id: "today", label: "Today" },
  { id: "week", label: "This week" },
  { id: "month", label: "This month" },
  { id: "year", label: "This year" },
  { id: "custom", label: "Dates…" },
];

/** YYYY-MM-DD in Mogadishu time (the plans' calendar) */
function todayKey() {
  return new Date(Date.now() + 3 * 3_600_000).toISOString().slice(0, 10);
}
function addDays(key: string, n: number) {
  const d = new Date(`${key}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() + n);
  return d.toISOString().slice(0, 10);
}
function range(period: Period, today: string): { from: string; to: string } {
  const d = new Date(`${today}T00:00:00Z`);
  if (period === "today") return { from: today, to: today };
  if (period === "week") {
    // Saturday → Friday (the Somali week)
    const back = (d.getUTCDay() + 1) % 7;
    const from = addDays(today, -back);
    return { from, to: addDays(from, 6) };
  }
  if (period === "month") {
    const from = `${today.slice(0, 7)}-01`;
    const end = new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth() + 1, 0)).toISOString().slice(0, 10);
    return { from, to: end };
  }
  return { from: `${today.slice(0, 4)}-01-01`, to: `${today.slice(0, 4)}-12-31` };
}
function dayLabel(key: string, today: string) {
  if (key === today) return "Today";
  if (key === addDays(today, 1)) return "Tomorrow";
  if (key === addDays(today, -1)) return "Yesterday";
  const d = new Date(`${key}T00:00:00Z`);
  return d.toLocaleDateString("en-GB", { weekday: "long", day: "numeric", month: "long", ...(key.slice(0, 4) !== today.slice(0, 4) ? { year: "numeric" } : {}), timeZone: "UTC" });
}

export default function MySchedulePage() {
  const today = todayKey();
  const [period, setPeriod] = useState<Period>("week");
  const [custom, setCustom] = useState({ from: today, to: addDays(today, 30) });
  const [course, setCourse] = useState("all");
  const [status, setStatus] = useState("all");
  const [search, setSearch] = useState("");
  const [q, setQ] = useState("");
  const [showFilters, setShowFilters] = useState(false);
  useEffect(() => {
    const t = setTimeout(() => setQ(search.trim()), 300);
    return () => clearTimeout(t);
  }, [search]);

  const win = period === "custom" ? custom : range(period, today);
  const { data, isLoading, isError } = useQuery({
    queryKey: ["my-schedule", win.from, win.to, course, status, q],
    queryFn: () =>
      progressApi
        .mySchedule({ from: win.from, to: win.to, course: course === "all" ? undefined : course, status, q: q || undefined })
        .then((r) => r.data),
    placeholderData: keepPreviousData,
  });

  const groups = useMemo(() => {
    const m = new Map<string, MySchedule["items"]>();
    for (const it of data?.items ?? []) m.set(it.date, [...(m.get(it.date) ?? []), it]);
    return [...m];
  }, [data]);
  const c = data?.counts;
  const pct = c && c.planned ? Math.round((100 * c.done) / c.planned) : 0;

  return (
    <div className="space-y-6">
      <div>
        <PageTitle icon={CalendarDays}>My schedule</PageTitle>
        <p className="text-muted-foreground">The lessons your study plans set for each day, across all your courses.</p>
      </div>

      {/* period */}
      <div className="flex flex-wrap items-center gap-2">
        {PERIODS.map((p) => (
          <Button
            key={p.id}
            size="sm"
            variant={period === p.id && status !== "overdue" ? "default" : "outline"}
            onClick={() => {
              setPeriod(p.id);
              if (status === "overdue") setStatus("all");
            }}
          >
            {p.label}
          </Button>
        ))}
        <Button size="sm" variant="outline" className="ml-auto" onClick={() => setShowFilters((v) => !v)}>
          <SlidersHorizontal className="h-4 w-4" /> Filters
        </Button>
      </div>

      {period === "custom" ? (
        <div className="flex flex-wrap items-end gap-3">
          <label className="space-y-1 text-sm">
            <span className="text-muted-foreground">From</span>
            <Input type="date" value={custom.from} onChange={(e) => e.target.value && setCustom((x) => ({ ...x, from: e.target.value }))} />
          </label>
          <label className="space-y-1 text-sm">
            <span className="text-muted-foreground">To</span>
            <Input type="date" value={custom.to} min={custom.from} onChange={(e) => e.target.value && setCustom((x) => ({ ...x, to: e.target.value }))} />
          </label>
        </div>
      ) : null}

      {showFilters ? (
        <div className="grid gap-3 rounded-xl border bg-card p-3 sm:grid-cols-3">
          <Select value={course} onValueChange={setCourse}>
            <SelectTrigger>
              <SelectValue placeholder="All courses" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">All courses</SelectItem>
              {(data?.courses ?? []).map((x) => (
                <SelectItem key={x.id} value={x.id}>
                  {x.title}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
          <Select value={status} onValueChange={setStatus}>
            <SelectTrigger>
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">All lessons</SelectItem>
              <SelectItem value="todo">To do</SelectItem>
              <SelectItem value="done">Done</SelectItem>
              <SelectItem value="overdue">Overdue (any date)</SelectItem>
            </SelectContent>
          </Select>
          <div className="relative">
            <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
            <Input value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Search lesson or course…" className="pl-9" />
          </div>
        </div>
      ) : null}

      {/* summary */}
      <div className="grid gap-3 sm:grid-cols-4">
        <Stat label="Planned" value={c?.planned} />
        <Stat label="Done" value={c?.done} tone="success" sub={c?.planned ? `${pct}%` : undefined} />
        <Stat label="To do" value={c?.todo} />
        <button type="button" className="text-left" onClick={() => setStatus(status === "overdue" ? "all" : "overdue")}>
          <Stat label="Overdue (all)" value={c?.overdue} tone={c?.overdue ? "danger" : undefined} sub={c?.overdue ? (status === "overdue" ? "showing" : "show them") : undefined} />
        </button>
      </div>

      {isLoading ? (
        <div className="space-y-3">
          {Array.from({ length: 4 }).map((_, i) => (
            <Skeleton key={i} className="h-20 w-full rounded-xl" />
          ))}
        </div>
      ) : isError ? (
        <p className="rounded-xl border border-destructive/30 bg-destructive/5 p-4 text-sm text-destructive">Could not load your schedule — try again.</p>
      ) : !groups.length ? (
        <Card>
          <CardContent className="py-12 text-center text-muted-foreground">
            {data?.courses.length ? "No lessons planned for these dates." : "Enrol in a course and its study plan shows here, day by day."}
          </CardContent>
        </Card>
      ) : (
        <div className="space-y-5">
          {groups.map(([day, items]) => {
            const left = items.filter((i) => !i.done).length;
            const late = day < today && left > 0;
            return (
              <section key={day}>
                <h2 className={cn("mb-2 flex items-center gap-2 text-sm font-bold", day === today ? "text-brand-orange" : late ? "text-destructive" : "text-foreground")}>
                  {late ? <AlertTriangle className="h-4 w-4" /> : <CalendarDays className="h-4 w-4" />}
                  {dayLabel(day, today)}
                  <span className="font-normal text-muted-foreground">
                    · {items.length} lesson{items.length === 1 ? "" : "s"}
                    {left ? `, ${left} to do` : ", all done"}
                  </span>
                </h2>
                <ul className="divide-y rounded-xl border bg-card">
                  {items.map((it) => (
                    <li key={`${it.course.id}:${it.lesson.id}`} className="flex items-center gap-3 px-4 py-3">
                      {it.done ? <CheckCircle2 className="h-5 w-5 shrink-0 text-success" /> : <Circle className={cn("h-5 w-5 shrink-0", late ? "text-destructive" : "text-muted-foreground")} />}
                      <div className="min-w-0 flex-1">
                        <p className={cn("truncate text-sm font-medium", it.done && "text-muted-foreground line-through")}>{it.lesson.title}</p>
                        <p className="truncate text-xs text-muted-foreground">
                          {it.course.title} · {it.section}
                          {it.lesson.minutes ? (
                            <span className="ml-1 inline-flex items-center gap-0.5">
                              · <Clock className="h-3 w-3" /> {it.lesson.minutes} min
                            </span>
                          ) : null}
                        </p>
                      </div>
                      <Button size="sm" variant={it.done ? "ghost" : "outline"} asChild>
                        <Link href={`/learn/${encodeURIComponent(it.course.slug)}?lesson=${it.lesson.id}`}>
                          <PlayCircle className="h-4 w-4" /> {it.done ? "Again" : "Watch"}
                        </Link>
                      </Button>
                    </li>
                  ))}
                </ul>
              </section>
            );
          })}
          {data?.truncated ? <p className="text-xs text-muted-foreground">Showing the first 600 lessons — choose shorter dates or a course to see the rest.</p> : null}
        </div>
      )}
    </div>
  );
}

function Stat({ label, value, sub, tone }: { label: string; value?: number; sub?: string; tone?: "success" | "danger" }) {
  return (
    <Card>
      <CardContent className="p-4">
        <p className="text-xs font-medium uppercase tracking-wide text-muted-foreground">{label}</p>
        <p className={cn("mt-1 text-2xl font-bold tabular-nums", tone === "success" && "text-success", tone === "danger" && "text-destructive")}>
          {value ?? "–"}
          {sub ? <span className="ml-2 text-xs font-medium text-muted-foreground">{sub}</span> : null}
        </p>
      </CardContent>
    </Card>
  );
}
