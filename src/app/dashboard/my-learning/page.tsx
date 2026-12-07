"use client";

import Link from "next/link";
import { useMemo } from "react";
import { useQuery } from "@tanstack/react-query";
import { Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { Award, BookOpen, CalendarDays, CheckCircle2, Clock, Flame, PlayCircle, Trophy, TrendingUp, Video } from "lucide-react";
import { useAuthStore } from "@/store/auth-store";
import { dashboardApi } from "@/services/api/dashboard";
import { certificatesApi } from "@/services/api/certificates";
import { learningApi } from "@/services/api/student-features";
import { progressApi, shortDay } from "@/services/api/progress";
import { liveApi } from "@/services/api/course-features";
import { Skeleton } from "@/components/ui/skeleton";
import { StreakCard } from "@/components/dashboard/streak-card";
import { EnrolledCoursesList } from "@/components/dashboard/enrolled-courses-list";
import { EnrolledCourseCoverImage } from "@/components/dashboard/enrolled-course-card";
import {
  CHART,
  CardLink,
  DashBanner,
  DashButton,
  DashCard,
  DashStack,
  Donut,
  EmptyNote,
  Initials,
  KpiCard,
  LegendRow,
  Progress,
  chartTick,
  chartTooltip,
} from "@/components/dashboard/lb-dash";
import { cn } from "@/lib/utils";
import type { DashboardOverview, Certificate, EnrolledCourseDTO } from "@/types";

const pct = (n: number) => Math.min(100, Math.max(0, Math.round(n)));
const isDone = (c: EnrolledCourseDTO) => c.status === "completed" || pct(c.completion_percent) >= 100;
const learnHref = (c: EnrolledCourseDTO) =>
  c.payment_status === "paid" ? `/learn/${encodeURIComponent(c.course_slug)}` : `/courses/${encodeURIComponent(c.course_slug)}`;

function isoDay(d: Date) {
  return d.toISOString().slice(0, 10);
}

/** A60 — student dashboard (Figma "Student Dashboard · v2"), on the same data as before. */
export default function MyLearningPage() {
  const user = useAuthStore((s) => s.user);
  const userId = user?.id ?? "";
  const first = user?.name?.trim().split(/\s+/)[0] ?? "";

  const { data: overview, isLoading } = useQuery<DashboardOverview>({
    queryKey: ["dashboard-overview", userId],
    queryFn: async () => {
      const res = await dashboardApi.overview();
      return res.data;
    },
    enabled: !!userId,
  });

  const { data: certificates } = useQuery<Certificate[]>({
    queryKey: ["my-certificates"],
    queryFn: async () => {
      const res = await certificatesApi.list();
      return res.data.data;
    },
  });

  const { data: streak } = useQuery({
    queryKey: ["my-streak"],
    queryFn: () => learningApi.streak().then((r) => r.data),
    staleTime: 60_000,
  });
  const { data: report } = useQuery({
    queryKey: ["my-streak-report"],
    queryFn: () => progressApi.streakReport().then((r) => r.data),
    staleTime: 60_000,
    enabled: !!userId,
  });
  const { data: board } = useQuery({
    queryKey: ["leaderboard", "month", "all"],
    queryFn: () => progressApi.leaderboard({ period: "month" }).then((r) => r.data),
    staleTime: 5 * 60_000,
    enabled: !!userId,
  });
  const range = useMemo(() => {
    const now = new Date();
    const to = new Date(now.getTime() + 7 * 86_400_000);
    return { from: isoDay(now), to: isoDay(to) };
  }, []);
  const { data: schedule } = useQuery({
    queryKey: ["my-schedule-week", range.from],
    queryFn: () => progressApi.mySchedule({ from: range.from, to: range.to, status: "todo" }).then((r) => r.data),
    staleTime: 5 * 60_000,
    enabled: !!userId,
  });
  const { data: live } = useQuery({
    queryKey: ["my-live-sessions"],
    queryFn: () => liveApi.mine().then((r) => r.data),
    staleTime: 60_000,
    enabled: !!userId,
  });

  const courses = useMemo(() => overview?.courses ?? [], [overview]);
  const inProgress = useMemo(
    () => courses.filter((c) => !isDone(c) && c.payment_status === "paid").sort((a, b) => b.completion_percent - a.completion_percent),
    [courses],
  );
  const resume = inProgress.find((c) => c.completed_lessons > 0) ?? inProgress[0] ?? null;
  const split = useMemo(() => {
    const done = courses.filter(isDone).length;
    const started = courses.filter((c) => !isDone(c) && (c.completed_lessons > 0 || c.completion_percent > 0)).length;
    return { done, started, fresh: courses.length - done - started };
  }, [courses]);

  const activity = useMemo(
    () =>
      (report?.calendar ?? [])
        .filter((d) => !d.future)
        .slice(-14)
        .map((d) => ({ day: shortDay(d.day, report?.today), lessons: d.lessons })),
    [report],
  );
  const lessons14 = activity.reduce((s, d) => s + d.lessons, 0);

  const upcoming = useMemo(() => {
    const items: { key: string; icon: typeof Video; title: string; sub: string; href: string; when: string; live?: boolean }[] = [];
    for (const s of (live ?? []).filter((x) => x.phase !== "ended" && x.phase !== "cancelled" && !x.is_past).slice(0, 2)) {
      items.push({
        key: `live-${s.id}`,
        icon: Video,
        title: s.title,
        sub: s.course_title ?? "Live session",
        href: "/dashboard/live-sessions",
        when: s.is_live ? "Live now" : new Date(s.starts_at).toLocaleString("en-GB", { weekday: "short", hour: "2-digit", minute: "2-digit" }),
        live: s.is_live,
      });
    }
    for (const it of (schedule?.items ?? []).slice(0, 4 - items.length)) {
      items.push({
        key: `lesson-${it.lesson.id}-${it.date}`,
        icon: PlayCircle,
        title: it.lesson.title,
        sub: it.course.title,
        href: `/learn/${encodeURIComponent(it.course.slug)}`,
        when: it.date === schedule?.today ? "Today" : shortDay(it.date, schedule?.today),
      });
    }
    return items;
  }, [live, schedule]);

  if (isLoading) {
    return (
      <DashStack>
        <Skeleton className="h-[190px] rounded-[24px]" />
        <div className="grid gap-5 sm:grid-cols-2 xl:grid-cols-4">
          {[1, 2, 3, 4].map((i) => (
            <Skeleton key={i} className="h-[150px] rounded-[20px]" />
          ))}
        </div>
        <Skeleton className="h-96 rounded-[20px]" />
      </DashStack>
    );
  }

  const todayGoal = report?.plan?.today_goal ?? 0;

  return (
    <DashStack>
      {/* welcome banner */}
      <DashBanner
        eyebrow="My learning"
        title={`Welcome back${first ? `, ${first}` : ""}!`}
        summary={
          courses.length
            ? `You have ${overview?.active_courses ?? 0} active course${overview?.active_courses === 1 ? "" : "s"}${todayGoal ? ` and ${todayGoal} lesson${todayGoal === 1 ? "" : "s"} planned for today` : ""}. Keep going — small steps every day.`
            : "Start your first course today and track your progress here."
        }
        actions={
          <>
            {resume ? (
              <DashButton href={learnHref(resume)}>
                <PlayCircle className="h-4 w-4" /> Resume learning
              </DashButton>
            ) : null}
            <DashButton href="/courses" tone="glass">
              Explore courses
            </DashButton>
          </>
        }
        aside={
          resume ? (
            <Link href={learnHref(resume)} className="flex items-center gap-3 rounded-2xl bg-white/[0.08] p-3 ring-1 ring-white/10 transition hover:bg-white/[0.12]">
              <span className="relative h-[58px] w-[84px] shrink-0 overflow-hidden rounded-xl bg-white/10">
                <EnrolledCourseCoverImage description={resume.description} coverUrl={resume.cover_image_url} />
              </span>
              <span className="min-w-0 flex-1">
                <span className="block text-[11px] font-semibold uppercase tracking-[0.1em] text-lb-orange">Continue</span>
                <span className="mt-0.5 block truncate text-sm font-semibold text-white">{resume.course_title}</span>
                <span className="mt-2 flex items-center gap-2">
                  <span className="block h-1.5 flex-1 overflow-hidden rounded-full bg-white/15">
                    <span className="block h-full rounded-full bg-lb-orange" style={{ width: `${pct(resume.completion_percent)}%` }} />
                  </span>
                  <span className="text-xs font-semibold tabular-nums text-white/80">{pct(resume.completion_percent)}%</span>
                </span>
              </span>
            </Link>
          ) : null
        }
      />

      {/* KPIs */}
      <div className="grid grid-cols-2 gap-3 sm:gap-5 xl:grid-cols-4">
        <KpiCard icon={CheckCircle2} tone="orange" label="Courses completed" value={overview?.completed_courses ?? 0} hint={`of ${overview?.total_enrolled ?? 0} enrolled`} href="/dashboard/my-courses" />
        <KpiCard icon={Award} tone="navy" label="Certificates earned" value={overview?.total_certificates ?? 0} hint="ready to download" href="/dashboard/certificates" />
        <KpiCard
          icon={Clock}
          tone="tint"
          label="Lessons this month"
          value={report?.this_month.lessons ?? 0}
          hint={report ? `${report.this_month.active_days} active day${report.this_month.active_days === 1 ? "" : "s"}` : undefined}
          href="/dashboard/streak"
        />
        <KpiCard
          icon={Flame}
          tone="tint"
          label="Streak (days)"
          value={streak?.current_streak ?? 0}
          hint={streak ? `best ${streak.longest_streak} days` : undefined}
          href="/dashboard/streak"
        />
      </div>

      {/* charts */}
      <div className="grid gap-5 lg:grid-cols-[minmax(0,2fr)_minmax(0,1fr)] lg:gap-6">
        <DashCard
          title="Learning activity"
          subtitle={`Lessons completed · last 14 days · ${lessons14} in total`}
          icon={TrendingUp}
          action={<CardLink href="/dashboard/streak">Report</CardLink>}
        >
          {activity.length ? (
            <div className="h-[260px]">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={activity} margin={{ top: 8, right: 4, left: -18, bottom: 0 }} barCategoryGap="28%">
                  <CartesianGrid vertical={false} stroke={CHART.grid} />
                  <XAxis dataKey="day" tick={chartTick} axisLine={false} tickLine={false} interval="preserveStartEnd" minTickGap={12} />
                  <YAxis allowDecimals={false} tick={chartTick} axisLine={false} tickLine={false} width={40} />
                  <Tooltip {...chartTooltip} formatter={(v: number) => [v, "Lessons"]} />
                  <Bar dataKey="lessons" name="Lessons" fill={CHART.orange} radius={[4, 4, 0, 0]} maxBarSize={28} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          ) : (
            <EmptyNote>Your daily lessons show here once you start learning.</EmptyNote>
          )}
        </DashCard>

        <DashCard title="Course progress" subtitle={`${courses.length} course${courses.length === 1 ? "" : "s"}`}>
          <div className="flex flex-col items-center gap-5 sm:flex-row lg:flex-col">
            <Donut
              segments={[
                { label: "Completed", value: split.done, color: CHART.neutral },
                { label: "In progress", value: split.started, color: CHART.orange },
                { label: "Not started", value: split.fresh, color: CHART.muted },
              ]}
              centerValue={courses.length ? `${Math.round((split.done / courses.length) * 100)}%` : "—"}
              centerLabel="completed"
            />
            <ul className="m-0 flex w-full list-none flex-col gap-2.5 p-0">
              <LegendRow color={CHART.neutral} label="Completed" value={split.done} />
              <LegendRow color={CHART.orange} label="In progress" value={split.started} />
              <LegendRow color={CHART.muted} label="Not started" value={split.fresh} />
            </ul>
          </div>
        </DashCard>
      </div>

      {/* continue learning + upcoming */}
      <div className="grid gap-5 lg:grid-cols-[minmax(0,2fr)_minmax(0,1fr)] lg:gap-6">
        <DashCard title="Continue learning" icon={BookOpen} action={<CardLink href="/dashboard/my-courses">All courses</CardLink>}>
          {inProgress.length ? (
            <ul className="m-0 flex list-none flex-col divide-y divide-lb-line p-0">
              {inProgress.slice(0, 3).map((c) => (
                <li key={c.course_id} className="flex items-center gap-3 py-3 first:pt-0 last:pb-0 sm:gap-4">
                  <span className="relative h-[58px] w-[84px] shrink-0 overflow-hidden rounded-xl bg-lb-muted">
                    <EnrolledCourseCoverImage description={c.description} coverUrl={c.cover_image_url} />
                  </span>
                  <span className="min-w-0 flex-1">
                    <Link href={learnHref(c)} className="block truncate text-[15px] font-semibold text-lb-ink hover:text-lb-accent">
                      {c.course_title}
                    </Link>
                    <span className="mt-0.5 block truncate text-xs text-lb-soft">
                      {c.instructor_name} · {c.completed_lessons}/{c.total_lessons} lessons
                    </span>
                    <span className="mt-2 flex items-center gap-2">
                      <Progress value={c.completion_percent} />
                      <span className="w-9 shrink-0 text-right text-xs font-semibold tabular-nums text-lb-ink">{pct(c.completion_percent)}%</span>
                    </span>
                  </span>
                  <DashButton href={learnHref(c)} tone="outline" className="hidden h-9 px-3.5 text-[13px] sm:inline-flex">
                    {c.completed_lessons > 0 ? "Resume" : "Start"}
                  </DashButton>
                </li>
              ))}
            </ul>
          ) : (
            <EmptyNote>
              {courses.length ? "All your courses are complete — well done!" : "Enroll in a course to start learning."}{" "}
              <Link href="/courses" className="font-semibold text-lb-accent hover:underline">
                Browse catalog
              </Link>
            </EmptyNote>
          )}
        </DashCard>

        <DashCard title="Upcoming" icon={CalendarDays} action={<CardLink href="/dashboard/schedule">Schedule</CardLink>}>
          {upcoming.length ? (
            <ul className="m-0 flex list-none flex-col gap-3 p-0">
              {upcoming.map((u) => (
                <li key={u.key}>
                  <Link href={u.href} className="flex items-center gap-3 rounded-xl p-1.5 -m-1.5 transition-colors hover:bg-lb-subtle">
                    <span className={cn("flex h-10 w-10 shrink-0 items-center justify-center rounded-xl", u.live ? "bg-lb-orange text-lb-navy" : "bg-lb-tint text-lb-accent")}>
                      <u.icon className="h-[18px] w-[18px]" />
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className="block truncate text-sm font-semibold text-lb-ink">{u.title}</span>
                      <span className="block truncate text-xs text-lb-soft">{u.sub}</span>
                    </span>
                    <span className={cn("shrink-0 text-xs font-semibold", u.live ? "text-lb-accent" : "text-lb-soft")}>{u.when}</span>
                  </Link>
                </li>
              ))}
            </ul>
          ) : (
            <EmptyNote>Nothing planned for the next 7 days.</EmptyNote>
          )}
        </DashCard>
      </div>

      {/* leaderboard + streak / today's plan */}
      <div className="grid gap-5 lg:grid-cols-[minmax(0,1fr)_minmax(0,2fr)] lg:gap-6">
        <DashCard title="Leaderboard" subtitle="This month" icon={Trophy} action={<CardLink href="/dashboard/leaderboard">See all</CardLink>}>
          {board?.top?.length ? (
            <ul className="m-0 flex list-none flex-col gap-2 p-0">
              {board.top.slice(0, 4).map((r, i) => (
                <li key={`${i}-${r.rank}-${r.name}`} className={cn("flex items-center gap-3 rounded-xl px-2 py-1.5", r.me && "bg-lb-tint")}>
                  <span className={cn("w-5 text-center text-sm font-bold tabular-nums", r.rank === 1 ? "text-lb-accent" : "text-lb-soft")}>{r.rank}</span>
                  <Initials name={r.name} src={r.avatar_url} className="h-[34px] w-[34px]" />
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-sm font-semibold text-lb-ink">{r.me ? "You" : r.name}</span>
                    <span className="block truncate text-xs text-lb-soft">
                      {r.lessons} lessons · {r.streak}d streak
                    </span>
                  </span>
                  <span className="text-sm font-bold tabular-nums text-lb-ink">{r.points.toLocaleString("en-US")}</span>
                </li>
              ))}
              {board.me && !board.top.slice(0, 4).some((r) => r.me) ? (
                <li className="mt-1 flex items-center gap-3 rounded-xl bg-lb-tint px-2 py-1.5">
                  <span className="w-5 text-center text-sm font-bold tabular-nums text-lb-accent">{board.me.rank}</span>
                  <Initials name={board.me.name} src={board.me.avatar_url} className="h-[34px] w-[34px]" />
                  <span className="min-w-0 flex-1 truncate text-sm font-semibold text-lb-ink">You</span>
                  <span className="text-sm font-bold tabular-nums text-lb-ink">{board.me.points.toLocaleString("en-US")}</span>
                </li>
              ) : null}
            </ul>
          ) : (
            <EmptyNote>Learn this month to join the leaderboard.</EmptyNote>
          )}
        </DashCard>

        {/* A2: daily learning streak + today's plan */}
        <StreakCard />
      </div>

      {/* Enrolled Courses */}
      <DashCard title="My courses" icon={TrendingUp} action={<CardLink href="/dashboard/my-courses">Manage</CardLink>}>
        {!courses.length ? (
          <div className="py-12 text-center">
            <BookOpen className="mx-auto h-12 w-12 text-lb-soft/40" />
            <h3 className="mt-4 text-lg font-semibold text-lb-ink">No courses yet</h3>
            <p className="mt-1 text-sm text-lb-soft">Enroll in a course to start learning!</p>
            <DashButton href="/courses" className="mt-4">
              Browse catalog
            </DashButton>
          </div>
        ) : (
          <EnrolledCoursesList courses={courses} />
        )}
      </DashCard>

      {/* Certificates */}
      {certificates && certificates.length > 0 && (
        <DashCard title="My certificates" icon={Award} action={<CardLink href="/dashboard/certificates">View all</CardLink>}>
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {certificates.slice(0, 3).map((cert) => (
              <Link
                key={cert.id}
                href={`/dashboard/certificates/${cert.id}`}
                className="rounded-2xl border border-lb-line bg-lb-tint/60 p-4 transition hover:-translate-y-0.5 hover:shadow-lb-hover"
              >
                <div className="flex items-center gap-3">
                  <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-lb-orange text-lb-navy">
                    <Award className="h-5 w-5" />
                  </span>
                  <div className="min-w-0">
                    <p className="truncate text-sm font-semibold text-lb-ink">{cert.course?.title ?? "Course"}</p>
                    <p className="text-xs text-lb-soft">Issued {new Date(cert.issued_at).toLocaleDateString()}</p>
                  </div>
                </div>
                <p className="mt-2 font-mono text-[11px] text-lb-soft">ID: {cert.verification_id}</p>
              </Link>
            ))}
          </div>
        </DashCard>
      )}
    </DashStack>
  );
}
