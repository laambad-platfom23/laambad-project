"use client";

import { useEffect, useMemo } from "react";
import { useRouter } from "next/navigation";
import { useQuery } from "@tanstack/react-query";
import { useAuthStore } from "@/store/auth-store";
import { isAdminUser, isStaffUser } from "@/lib/auth-routing";
import { isTeamRole, ROLE_LABELS } from "@/lib/roles";
import { dashboardApi } from "@/services/api/dashboard";
import Link from "next/link";
import {
  Users,
  BookOpen,
  FlaskConical,
  ClipboardList,
  TrendingUp,
  Activity,
  Loader2,
  BrainCircuit,
  ArrowRight,
  Award,
  CircleDollarSign,
  MessageCircleQuestion,
  Star,
  Wallet,
  Video,
  Plus,
  ChartNoAxesCombined,
  ShoppingBag,
  ClipboardCheck,
  Image as ImageIcon,
  Banknote,
  CalendarDays,
  Zap,
} from "lucide-react";
import { instructorApi } from "@/services/api/instructor";
import { liveApi } from "@/services/api/course-features";
import { cn, formatDateTime } from "@/lib/utils";
import { AreaChart, Area, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, BarChart, Bar } from "recharts";
import {
  CHART,
  CardLink,
  DashBanner,
  DashButton,
  DashCard,
  DashStack,
  Donut,
  EmptyNote,
  KpiCard,
  LegendRow,
  chartTick,
  chartTooltip,
} from "@/components/dashboard/lb-dash";

const money = (n: number) => `${n.toLocaleString("en-US", { minimumFractionDigits: 0, maximumFractionDigits: 2 })}`;

function formatCount(n: number): string {
  return new Intl.NumberFormat("en-US", { maximumFractionDigits: 0 }).format(n);
}

function formatMomPct(pct: number | undefined): string {
  if (pct === undefined || Number.isNaN(pct)) return "—";
  const sign = pct > 0 ? "+" : "";
  return `${sign}${pct.toFixed(1)}%`;
}

type Kpi = {
  title: string;
  value: string;
  change: string;
  icon: React.ComponentType<{ className?: string }>;
  tone: "orange" | "navy" | "tint" | "green";
  href?: string;
};

/** A60 — staff home (Figma "Teacher Dashboard · v2"): banner, KPIs, charts, courses, live sessions, activity. */
export default function DashboardPage() {
  const router = useRouter();
  const user = useAuthStore((s) => s.user);
  const staff = !!(user && isStaffUser(user));
  const admin = !!(user && isAdminUser(user));
  // A82: editor / staff get the institute view without the money buttons
  const team = !!user && isTeamRole(user.role);
  const institute = admin || team;
  const first = user?.name?.trim().split(/\s+/)[0] ?? "";

  const { data, isLoading, isError, error } = useQuery({
    queryKey: ["dashboard-institute-stats", user?.id],
    queryFn: async () => {
      const res = await dashboardApi.instituteStats();
      return res.data;
    },
    enabled: staff,
  });

  useEffect(() => {
    if (user && !isStaffUser(user)) {
      router.replace("/dashboard/my-learning");
    }
  }, [user, router]);

  // Phase 2: an instructor's home = their own courses and students (never the institute's numbers)
  const instructorScope = data?.scope === "instructor";
  const recentAttempts = useQuery({
    queryKey: ["dashboard-recent-attempts", user?.id],
    queryFn: () => instructorApi.quizAttempts({ page: 1 }).then((r) => r.data.data.slice(0, 6)),
    enabled: instructorScope,
  });
  const live = useQuery({
    queryKey: ["my-live-sessions"],
    queryFn: () => liveApi.mine().then((r) => r.data),
    staleTime: 60_000,
    enabled: staff,
  });
  const sessions = useMemo(
    () => (live.data ?? []).filter((s) => s.phase !== "ended" && s.phase !== "cancelled" && !s.is_past).slice(0, 3),
    [live.data],
  );
  const next = sessions[0] ?? null;

  const stats = useMemo<Kpi[]>(() => {
    if (!data) return [];
    if (data.scope === "instructor") {
      return [
        { title: "Enrollments", value: formatCount(data.counts.learners), change: `${formatMomPct(data.learners_mom_pct)} vs last month`, icon: Users, tone: "orange", href: "/dashboard/students" },
        {
          title: "My published courses",
          value: formatCount(data.counts.programmes),
          change: `${formatCount(data.counts.courses_total ?? 0)} in total`,
          icon: BookOpen,
          tone: "navy",
          href: "/dashboard/courses",
        },
        { title: "Quiz attempts", value: formatCount(data.counts.quiz_attempts ?? 0), change: "on your quizzes", icon: BrainCircuit, tone: "tint", href: "/dashboard/quiz-attempts" },
        { title: "To grade", value: formatCount(data.counts.to_grade ?? 0), change: "assignment submissions", icon: ClipboardList, tone: "tint", href: "/dashboard/assignments" },
      ];
    }
    return [
      {
        // A47: Enrollments = every registered student account (same number as the home page)
        title: "Enrollments",
        value: formatCount(data.counts.students ?? 0),
        change: `${formatCount(data.counts.learners)} studying a course now`,
        icon: Users,
        tone: "orange",
        href: "/dashboard/reports?tab=users",
      },
      { title: "Programmes", value: formatCount(data.counts.programmes), change: "published courses", icon: BookOpen, tone: "navy", href: "/dashboard/courses" },
      { title: "Research papers", value: formatCount(data.counts.research_papers ?? 0), change: "—", icon: FlaskConical, tone: "tint" },
      { title: "Case & finance tasks", value: formatCount(data.counts.assignment_tasks ?? 0), change: "—", icon: ClipboardList, tone: "tint", href: "/dashboard/assignments" },
    ];
  }, [data]);

  const enrollmentChart = useMemo(
    () =>
      (data?.enrollment_trend ?? []).map((row) => ({
        month: row.month,
        enrollments: row.count,
      })),
    [data],
  );

  const activityChart = useMemo(() => data?.weekly_activity ?? [], [data]);

  if (!user) {
    return (
      <div className="flex min-h-[280px] flex-col items-center justify-center gap-3">
        <Loader2 className="h-8 w-8 animate-spin text-muted-foreground" />
        <p className="text-sm text-muted-foreground">Loading…</p>
      </div>
    );
  }

  if (!isStaffUser(user)) {
    return (
      <div className="flex min-h-[280px] flex-col items-center justify-center gap-3">
        <Loader2 className="h-8 w-8 animate-spin text-muted-foreground" />
        <p className="text-sm text-muted-foreground">Opening your learning space…</p>
      </div>
    );
  }

  const perf = instructorScope ? data?.performance : undefined;
  const summary = !data
    ? "Your courses and your students at a glance."
    : instructorScope
      ? `${formatCount(data.counts.learners)} enrollments on ${formatCount(data.counts.programmes)} published course${data.counts.programmes === 1 ? "" : "s"}${data.counts.to_grade ? ` · ${formatCount(data.counts.to_grade)} submission${data.counts.to_grade === 1 ? "" : "s"} to grade` : ""}.`
      : `${formatCount(data.counts.students ?? 0)} students · ${formatCount(data.counts.learners)} studying a course now · ${formatCount(data.counts.programmes)} published courses.`;

  const weeklyNames = !institute ? (["Assignment submissions", "Quiz attempts"] as const) : (["Assignment submissions", "Research reviews"] as const);
  const weeklyTotals = activityChart.reduce(
    (s, d) => ({ a: s.a + (d.submissions ?? 0), b: s.b + ((instructorScope ? d.quiz_attempts : d.reviews) ?? 0) }),
    { a: 0, b: 0 },
  );

  return (
    <DashStack>
      <DashBanner
        eyebrow={admin ? "Admin console" : team ? `${ROLE_LABELS[(user?.role ?? "").toLowerCase()] ?? "Team"} console` : "Instructor studio"}
        title={`Welcome back${first ? `, ${first}` : ""}!`}
        summary={summary}
        actions={
          team ? (
            <>
              <DashButton href="/dashboard/courses">
                <BookOpen className="h-4 w-4" /> Courses
              </DashButton>
              <DashButton href="/dashboard/campaigns" tone="glass">
                Discounts
              </DashButton>
            </>
          ) : admin ? (
            <>
              <DashButton href="/dashboard/reports">
                <ChartNoAxesCombined className="h-4 w-4" /> Reports
              </DashButton>
              <DashButton href="/dashboard/orders" tone="glass">
                Orders &amp; payments
              </DashButton>
            </>
          ) : (
            <>
              <DashButton href="/dashboard/courses">
                <Plus className="h-4 w-4" /> Create course
              </DashButton>
              <DashButton href="/dashboard/reports" tone="glass">
                Course analytics
              </DashButton>
            </>
          )
        }
        aside={
          <div className="rounded-2xl bg-white/[0.08] p-4 ring-1 ring-white/10">
            <span className="flex items-center gap-2 text-[11px] font-semibold uppercase tracking-[0.1em] text-lb-orange">
              <Video className="h-3.5 w-3.5" /> {next?.is_live ? "Live now" : "Next live session"}
            </span>
            {next ? (
              <>
                <p className="m-0 mt-2 truncate text-[15px] font-semibold text-white">{next.title}</p>
                <p className="m-0 mt-0.5 truncate text-xs text-white/70">
                  {next.course_title ? `${next.course_title} · ` : ""}
                  {formatDateTime(next.starts_at)}
                </p>
                <DashButton href="/dashboard/live-sessions" className="mt-3 h-9 w-full text-[13px]">
                  {next.is_live ? "Join now" : "Open live sessions"}
                </DashButton>
              </>
            ) : (
              <>
                <p className="m-0 mt-2 text-sm text-white/75">No live session scheduled.</p>
                <DashButton href="/dashboard/live-sessions" tone="glass" className="mt-3 h-9 w-full text-[13px]">
                  <CalendarDays className="h-4 w-4" /> Schedule one
                </DashButton>
              </>
            )}
          </div>
        }
      />

      {isError && <p className="text-sm text-destructive">{error instanceof Error ? error.message : "Could not load institute statistics."}</p>}

      {/* KPI row */}
      <div className="grid grid-cols-2 gap-3 sm:gap-5 xl:grid-cols-4">
        {isLoading
          ? [0, 1, 2, 3].map((i) => <KpiCard key={i} icon={Activity} label="Loading" value="" loading />)
          : stats.map((s) => <KpiCard key={s.title} icon={s.icon} tone={s.tone} label={s.title} value={s.value} hint={s.change} href={s.href} />)}
      </div>

      {/* A25: an instructor's revenue and performance */}
      {instructorScope && data?.revenue && perf ? (
        <div className="grid grid-cols-2 gap-3 sm:gap-5 xl:grid-cols-4">
          <KpiCard
            icon={CircleDollarSign}
            tone="orange"
            label="Sales of my courses"
            value={money(data.revenue.sales)}
            hint={`${money(data.revenue.month_sales)} this month`}
            href="/dashboard/earnings"
          />
          <KpiCard icon={Wallet} tone="green" label="My net earnings" value={money(data.revenue.earned)} hint={`${money(data.revenue.month_earned)} this month`} href="/dashboard/earnings" />
          <KpiCard
            icon={Award}
            tone="navy"
            label="Completion rate"
            value={`${perf.completion_rate}%`}
            hint={`${perf.completed} of ${perf.enrollments} enrollments · quiz avg ${perf.avg_quiz_score}%`}
            href="/dashboard/reports?tab=learning"
          />
          <KpiCard
            icon={perf.open_questions ? MessageCircleQuestion : Star}
            tone="tint"
            label={perf.open_questions ? "Questions to answer" : "Average rating"}
            value={perf.open_questions ? perf.open_questions : perf.rating ? `${perf.rating.toFixed(1)} ★` : "—"}
            hint={perf.open_questions ? `rating ${perf.rating ? perf.rating.toFixed(1) : "—"} ★ (${perf.reviews} reviews)` : `${perf.reviews} reviews`}
            href="/dashboard/questions"
          />
        </div>
      ) : null}

      {/* charts row */}
      <div className="grid gap-5 lg:grid-cols-[minmax(0,2fr)_minmax(0,1fr)] lg:gap-6">
        <DashCard title="Enrollment trend" subtitle="New enrollments per month" icon={TrendingUp}>
          <div className="h-[280px]">
            {isLoading ? (
              <div className="flex h-full items-center justify-center text-lb-soft">
                <Loader2 className="h-8 w-8 animate-spin" />
              </div>
            ) : (
              <ResponsiveContainer width="100%" height="100%">
                <AreaChart data={enrollmentChart} margin={{ top: 8, right: 8, left: -12, bottom: 0 }}>
                  <CartesianGrid vertical={false} stroke={CHART.grid} />
                  <XAxis dataKey="month" tick={chartTick} axisLine={false} tickLine={false} />
                  <YAxis allowDecimals={false} tick={chartTick} axisLine={false} tickLine={false} width={48} />
                  <Tooltip {...chartTooltip} cursor={{ stroke: CHART.muted, strokeWidth: 1 }} formatter={(v: number) => [formatCount(v), "Enrollments"]} />
                  <Area
                    type="monotone"
                    dataKey="enrollments"
                    stroke={CHART.orange}
                    strokeWidth={2}
                    fill="#FF8F00"
                    fillOpacity={0.14}
                    activeDot={{ r: 5, stroke: "rgb(var(--lb-surface-card))", strokeWidth: 2 }}
                  />
                </AreaChart>
              </ResponsiveContainer>
            )}
          </div>
        </DashCard>

        {perf ? (
          <DashCard title="Course completion" subtitle={`${perf.enrollments} enrollments`}>
            <div className="flex flex-col items-center gap-5 sm:flex-row lg:flex-col">
              <Donut
                segments={[
                  { label: "Completed", value: perf.completed, color: CHART.neutral },
                  { label: "In progress", value: Math.max(0, perf.enrollments - perf.completed), color: CHART.orange },
                ]}
                centerValue={`${perf.completion_rate}%`}
                centerLabel="completed"
              />
              <ul className="m-0 flex w-full list-none flex-col gap-2.5 p-0">
                <LegendRow color={CHART.neutral} label="Completed" value={perf.completed} />
                <LegendRow color={CHART.orange} label="In progress" value={Math.max(0, perf.enrollments - perf.completed)} />
                <LegendRow color={CHART.muted} label="Quiz average" value={`${perf.avg_quiz_score}%`} />
              </ul>
            </div>
          </DashCard>
        ) : (
          <WeeklyCard data={activityChart} names={weeklyNames} totals={weeklyTotals} loading={isLoading} instructor={!institute} />
        )}
      </div>

      {/* courses + live sessions */}
      <div className="grid gap-5 lg:grid-cols-[minmax(0,2fr)_minmax(0,1fr)] lg:gap-6">
        {!institute ? (
          <DashCard title="My top courses" icon={BookOpen} action={<CardLink href="/dashboard/reports?tab=courses">Course analytics</CardLink>}>
            {data?.top_courses?.length ? (
              <div className="-mx-1 overflow-x-auto">
                <table className="w-full min-w-[420px] table-fixed border-separate border-spacing-0 text-sm">
                  <thead>
                    <tr className="text-left text-xs font-semibold uppercase tracking-[0.06em] text-lb-soft">
                      <th className="w-14 rounded-l-lg bg-lb-subtle px-3 py-2.5 font-semibold">#</th>
                      <th className="bg-lb-subtle px-3 py-2.5 font-semibold">Course</th>
                      <th className="w-32 bg-lb-subtle px-3 py-2.5 text-right font-semibold">Enrollments</th>
                      <th className="w-24 rounded-r-lg bg-lb-subtle px-3 py-2.5 text-right font-semibold">Sales</th>
                    </tr>
                  </thead>
                  <tbody>
                    {data.top_courses.map((c, i) => (
                      <tr key={c.id} className="[&>td]:border-b [&>td]:border-lb-line last:[&>td]:border-0">
                        <td className="px-3 py-3">
                          <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-lb-tint text-xs font-bold text-lb-accent">{i + 1}</span>
                        </td>
                        <td className="px-3 py-3">
                          <Link href={`/courses/${encodeURIComponent(c.slug)}`} className="block truncate font-semibold text-lb-ink hover:text-lb-accent">
                            {c.title}
                          </Link>
                        </td>
                        <td className="px-3 py-3 text-right tabular-nums text-lb-soft">{formatCount(c.learners)}</td>
                        <td className="px-3 py-3 text-right font-bold tabular-nums text-lb-ink">{money(c.sales)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            ) : (
              <EmptyNote>{isLoading ? "Loading…" : "Your best-selling courses show here."}</EmptyNote>
            )}
          </DashCard>
        ) : (
          <DashCard title="Quick actions" icon={Zap}>
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
              {[
                { label: "Orders & payments", href: "/dashboard/orders", icon: ShoppingBag },
                { label: "Course reviews", href: "/dashboard/course-reviews", icon: ClipboardCheck },
                { label: "Users", href: "/dashboard/users", icon: Users },
                { label: "Reports", href: "/dashboard/reports", icon: ChartNoAxesCombined },
                { label: "Site CMS", href: "/dashboard/site", icon: ImageIcon },
                { label: "Withdrawals", href: "/dashboard/withdrawals", icon: Banknote },
              ].map((q) => (
                <Link
                  key={q.href}
                  href={q.href}
                  className="group flex flex-col gap-3 rounded-2xl border border-lb-line bg-lb-subtle p-4 transition hover:-translate-y-0.5 hover:border-lb-orange/50 hover:bg-lb-card hover:shadow-lb-hover"
                >
                  <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-lb-navy text-lb-orange dark:bg-lb-inverse">
                    <q.icon className="h-[18px] w-[18px]" />
                  </span>
                  <span className="text-sm font-semibold text-lb-ink">{q.label}</span>
                </Link>
              ))}
            </div>
          </DashCard>
        )}

        <DashCard title="Upcoming sessions" subtitle="Live classes" icon={Video}>
          {sessions.length ? (
            <ul className="m-0 flex list-none flex-col gap-3 p-0">
              {sessions.map((s) => {
                const d = new Date(s.starts_at);
                return (
                  <li key={s.id} className="flex items-center gap-3 rounded-2xl border border-lb-line p-3">
                    <span className={cn("flex h-12 w-12 shrink-0 flex-col items-center justify-center rounded-xl", s.is_live ? "bg-lb-orange text-lb-navy" : "bg-lb-tint text-lb-accent")}>
                      <span className="text-[10px] font-semibold uppercase leading-none">{d.toLocaleDateString("en-GB", { month: "short" })}</span>
                      <span className="text-lg font-bold leading-5">{d.getDate()}</span>
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className="block truncate text-sm font-semibold text-lb-ink">{s.title}</span>
                      <span className="block truncate text-xs text-lb-soft">
                        {s.is_live ? "Live now" : d.toLocaleTimeString("en-GB", { hour: "2-digit", minute: "2-digit" })} · {s.duration_min} min
                      </span>
                    </span>
                  </li>
                );
              })}
            </ul>
          ) : (
            <EmptyNote>{live.isLoading ? "Loading…" : "No upcoming sessions."}</EmptyNote>
          )}
          <DashButton href="/dashboard/live-sessions" tone="outline" className="mt-4 w-full">
            <CalendarDays className="h-4 w-4" /> Live sessions
          </DashButton>
        </DashCard>
      </div>

      {/* activity row (instructors: their latest quiz attempts + the weekly chart) */}
      {instructorScope ? (
      <div className={cn("grid gap-5 lg:gap-6", perf && "lg:grid-cols-[minmax(0,2fr)_minmax(0,1fr)]")}>
        <DashCard title="Latest quiz attempts" icon={Activity}>
          {!recentAttempts.data?.length ? (
              <EmptyNote>{recentAttempts.isLoading ? "Loading…" : "No quiz attempts on your courses yet."}</EmptyNote>
            ) : (
              <div className="space-y-3">
                <ul className="m-0 flex list-none flex-col divide-y divide-lb-line p-0">
                  {recentAttempts.data.map((a) => (
                    <li key={a.id} className="flex items-center gap-3 py-2.5 text-sm first:pt-0">
                      <span className="min-w-0 flex-1">
                        <span className="block truncate font-semibold text-lb-ink">{a.student.name}</span>
                        <span className="block truncate text-xs text-lb-soft">
                          {a.quiz.title} · {a.course.title}
                        </span>
                      </span>
                      <span
                        className={cn(
                          "shrink-0 rounded-full px-2.5 py-1 text-xs font-semibold",
                          a.passed ? "bg-lb-success/12 text-lb-success" : "bg-destructive/10 text-destructive",
                        )}
                      >
                        {Math.round(a.percent)}% {a.passed ? "passed" : "failed"}
                      </span>
                      <span className="hidden shrink-0 text-xs text-lb-soft sm:block">{formatDateTime(a.finished_at)}</span>
                    </li>
                  ))}
                </ul>
                <Link href="/dashboard/quiz-attempts" className="inline-flex items-center gap-1 text-sm font-semibold text-lb-accent hover:underline">
                  All quiz attempts <ArrowRight className="h-4 w-4" />
                </Link>
              </div>
            )}
        </DashCard>

        {perf ? <WeeklyCard data={activityChart} names={weeklyNames} totals={weeklyTotals} loading={isLoading} instructor={instructorScope} /> : null}
      </div>
      ) : null}
    </DashStack>
  );
}

/** Figma "Dash · Weekly Engagement": two series over the last 7 days, legend with totals. */
function WeeklyCard({
  data,
  names,
  totals,
  loading,
  instructor,
}: {
  data: { day: string; submissions: number; reviews?: number; quiz_attempts?: number }[];
  names: readonly [string, string];
  totals: { a: number; b: number };
  loading: boolean;
  instructor: boolean;
}) {
  return (
    <DashCard title="Weekly activity" subtitle="Last 7 days">
      <div className="h-[200px]">
        {loading ? (
          <div className="flex h-full items-center justify-center text-lb-soft">
            <Loader2 className="h-7 w-7 animate-spin" />
          </div>
        ) : (
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={data} margin={{ top: 8, right: 0, left: -24, bottom: 0 }} barGap={2} barCategoryGap="24%">
              <CartesianGrid vertical={false} stroke={CHART.grid} />
              <XAxis dataKey="day" tick={chartTick} axisLine={false} tickLine={false} />
              <YAxis allowDecimals={false} tick={chartTick} axisLine={false} tickLine={false} width={40} />
              <Tooltip {...chartTooltip} />
              <Bar dataKey="submissions" name={names[0]} fill={CHART.orange} radius={[4, 4, 0, 0]} maxBarSize={14} />
              <Bar dataKey={instructor ? "quiz_attempts" : "reviews"} name={names[1]} fill={CHART.neutral} radius={[4, 4, 0, 0]} maxBarSize={14} />
            </BarChart>
          </ResponsiveContainer>
        )}
      </div>
      <ul className="m-0 mt-4 flex list-none flex-col gap-2 p-0">
        <LegendRow color={CHART.orange} label={names[0]} value={totals.a} />
        <LegendRow color={CHART.neutral} label={names[1]} value={totals.b} />
      </ul>
    </DashCard>
  );
}
