"use client";

import { useEffect, useMemo } from "react";
import { useRouter } from "next/navigation";
import { useQuery } from "@tanstack/react-query";
import { useAuthStore } from "@/store/auth-store";
import { isStaffUser } from "@/lib/auth-routing";
import { dashboardApi } from "@/services/api/dashboard";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import Link from "next/link";
import { Users, BookOpen, FlaskConical, ClipboardList, TrendingUp, Activity, Loader2, BrainCircuit, ArrowRight, LayoutDashboard } from "lucide-react";
import { instructorApi } from "@/services/api/instructor";
import { cn, formatDateTime } from "@/lib/utils";
import {
  AreaChart,
  Area,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
  BarChart,
  Bar,
} from "recharts";
import { PageTitle, Panel, StatTile } from "@/components/dashboard/page-header";
import { Award, CircleDollarSign, MessageCircleQuestion, Star, Wallet } from "lucide-react";

const money = (n: number) => `${n.toLocaleString("en-US", { minimumFractionDigits: 0, maximumFractionDigits: 2 })}`;

function formatCount(n: number): string {
  return new Intl.NumberFormat("en-US", { maximumFractionDigits: 0 }).format(n);
}

function formatMomPct(pct: number | undefined): string {
  if (pct === undefined || Number.isNaN(pct)) return "—";
  const sign = pct > 0 ? "+" : "";
  return `${sign}${pct.toFixed(1)}%`;
}

/** One brand style for KPI icons: navy tiles, orange for the headline metric. */
const statStyles = [
  "bg-brand-soft text-brand",
  "bg-brand-navy/10 text-brand-navy dark:bg-white/10 dark:text-white",
  "bg-brand-navy/10 text-brand-navy dark:bg-white/10 dark:text-white",
  "bg-brand-navy/10 text-brand-navy dark:bg-white/10 dark:text-white",
];

export default function DashboardPage() {
  const router = useRouter();
  const user = useAuthStore((s) => s.user);
  const staff = !!(user && isStaffUser(user));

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

  const stats = useMemo(() => {
    if (!data) return [];
    if (data.scope === "instructor") {
      return [
        { title: "My students", value: formatCount(data.counts.learners), change: formatMomPct(data.learners_mom_pct), icon: Users, color: statStyles[0], href: "/dashboard/students" },
        {
          title: "My published courses",
          value: formatCount(data.counts.programmes),
          change: `${formatCount(data.counts.courses_total ?? 0)} in total`,
          icon: BookOpen,
          color: statStyles[1],
          href: "/dashboard/courses",
        },
        { title: "Quiz attempts", value: formatCount(data.counts.quiz_attempts ?? 0), change: "on your quizzes", icon: BrainCircuit, color: statStyles[2], href: "/dashboard/quiz-attempts" },
        { title: "To grade", value: formatCount(data.counts.to_grade ?? 0), change: "assignment submissions", icon: ClipboardList, color: statStyles[3], href: "/dashboard/assignments" },
      ];
    }
    return [
      {
        // A21: one definition everywhere — students = registered, learners = studying an open course
        title: "Students",
        value: formatCount(data.counts.students ?? data.counts.learners),
        change: `${formatCount(data.counts.learners)} learners studying`,
        icon: Users,
        color: statStyles[0],
        href: "/dashboard/reports?tab=users",
      },
      {
        title: "Programmes",
        value: formatCount(data.counts.programmes),
        change: "—",
        icon: BookOpen,
        color: statStyles[1],
      },
      {
        title: "Research papers",
        value: formatCount(data.counts.research_papers ?? 0),
        change: "—",
        icon: FlaskConical,
        color: statStyles[2],
      },
      {
        title: "Case & finance tasks",
        value: formatCount(data.counts.assignment_tasks ?? 0),
        change: "—",
        icon: ClipboardList,
        color: statStyles[3],
      },
    ];
  }, [data]);

  const enrollmentChart = useMemo(
    () =>
      (data?.enrollment_trend ?? []).map((row) => ({
        month: row.month,
        enrollments: row.count,
      })),
    [data]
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

  return (
    <div className="space-y-6">
      <div>
        <PageTitle icon={LayoutDashboard}>Dashboard</PageTitle>
        <p className="mt-1 text-muted-foreground">
          {instructorScope ? "Your courses and your students at a glance." : "Your learning and platform activity at a glance."}
        </p>
      </div>

      {isError && (
        <p className="text-sm text-destructive">
          {error instanceof Error ? error.message : "Could not load institute statistics."}
        </p>
      )}

      {/* Stats Cards */}
      <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-4">
        {isLoading &&
          [0, 1, 2, 3].map((i) => (
            <Card key={i} className="border-brand-navy/10 shadow-sm dark:border-white/20">
              <CardContent className="p-6">
                <div className="h-20 animate-pulse rounded-lg bg-muted" />
              </CardContent>
            </Card>
          ))}
        {!isLoading &&
          stats.map((stat) => (
            <Card
              key={stat.title}
              className={cn("relative shadow-sm transition-shadow hover:border-brand/30 hover:shadow-md")}
            >
              {"href" in stat && stat.href ? (
                <Link href={stat.href as string} className="absolute inset-0 z-10 rounded-xl" aria-label={stat.title} />
              ) : null}
              <CardContent className="p-6">
                <div className="flex items-center justify-between">
                  <div>
                    <p className="text-sm text-muted-foreground">{stat.title}</p>
                    <p className="text-2xl font-bold mt-1">{stat.value}</p>
                    <div className="flex items-center gap-1 mt-1">
                      <TrendingUp className="h-3 w-3 text-success" />
                      <span className="text-xs font-medium text-muted-foreground">{stat.change}</span>
                    </div>
                  </div>
                  <div className={`p-3 rounded-xl ${stat.color}`}>
                    <stat.icon className="h-5 w-5" />
                  </div>
                </div>
              </CardContent>
            </Card>
          ))}
      </div>

      {/* A25: an instructor's revenue and performance */}
      {instructorScope && data?.revenue && data.performance ? (
        <>
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <Link href="/dashboard/earnings" className="block">
              <StatTile
                icon={CircleDollarSign}
                tone="orange"
                label="Sales of my courses"
                value={money(data.revenue.sales)}
                hint={`${money(data.revenue.month_sales)} this month`}
              />
            </Link>
            <Link href="/dashboard/earnings" className="block">
              <StatTile icon={Wallet} tone="green" label="My net earnings" value={money(data.revenue.earned)} hint={`${money(data.revenue.month_earned)} this month`} />
            </Link>
            <Link href="/dashboard/reports?tab=learning" className="block">
              <StatTile
                icon={Award}
                tone="navy"
                label="Completion rate"
                value={`${data.performance.completion_rate}%`}
                hint={`${data.performance.completed} of ${data.performance.enrollments} enrollments · quiz avg ${data.performance.avg_quiz_score}%`}
              />
            </Link>
            <Link href="/dashboard/questions" className="block">
              <StatTile
                icon={data.performance.open_questions ? MessageCircleQuestion : Star}
                tone={data.performance.open_questions ? "red" : "amber"}
                label={data.performance.open_questions ? "Questions to answer" : "Average rating"}
                value={data.performance.open_questions ? data.performance.open_questions : data.performance.rating ? `${data.performance.rating.toFixed(1)} ★` : "—"}
                hint={data.performance.open_questions ? `rating ${data.performance.rating ? data.performance.rating.toFixed(1) : "—"} ★ (${data.performance.reviews} reviews)` : `${data.performance.reviews} reviews`}
              />
            </Link>
          </div>
          {data.top_courses?.length ? (
            <Panel title="My top courses" icon={TrendingUp} action={<Link href="/dashboard/reports?tab=courses" className="text-sm font-semibold text-brand hover:underline">Course analytics →</Link>}>
              <ul className="divide-y">
                {data.top_courses.map((c, i) => (
                  <li key={c.id} className="flex items-center gap-3 py-2.5">
                    <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-brand-navy/[0.07] text-xs font-bold text-brand-navy dark:bg-white/10 dark:text-white">{i + 1}</span>
                    <Link href={`/courses/${encodeURIComponent(c.slug)}`} className="min-w-0 flex-1 truncate text-sm font-medium hover:text-brand">
                      {c.title}
                    </Link>
                    <span className="hidden text-xs text-muted-foreground sm:inline">{c.learners} learners</span>
                    <span className="w-20 text-right text-sm font-bold tabular-nums">{money(c.sales)}</span>
                  </li>
                ))}
              </ul>
            </Panel>
          ) : null}
        </>
      ) : null}

      {/* Charts */}
      <div className="grid gap-6 lg:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle className="text-lg">Enrollment Trend</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="h-[300px]">
              {isLoading ? (
                <div className="flex h-full items-center justify-center text-muted-foreground">
                  <Loader2 className="h-8 w-8 animate-spin" />
                </div>
              ) : (
                <ResponsiveContainer width="100%" height="100%">
                  <AreaChart data={enrollmentChart}>
                    <CartesianGrid strokeDasharray="3 3" className="stroke-muted" />
                    <XAxis dataKey="month" className="text-xs" tick={{ fill: "hsl(var(--muted-foreground))" }} />
                    <YAxis className="text-xs" tick={{ fill: "hsl(var(--muted-foreground))" }} />
                    <Tooltip
                      contentStyle={{
                        backgroundColor: "hsl(var(--card))",
                        border: "1px solid hsl(var(--border))",
                        borderRadius: "0.75rem",
                        color: "hsl(var(--foreground))",
                      }}
                    />
                    <Area type="monotone" dataKey="enrollments" stroke="hsl(var(--brand))" strokeWidth={2} fill="hsl(var(--brand))" fillOpacity={0.18} />
                  </AreaChart>
                </ResponsiveContainer>
              )}
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="text-lg">Weekly Activity</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="h-[300px]">
              {isLoading ? (
                <div className="flex h-full items-center justify-center text-muted-foreground">
                  <Loader2 className="h-8 w-8 animate-spin" />
                </div>
              ) : (
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={activityChart}>
                    <CartesianGrid strokeDasharray="3 3" className="stroke-muted" />
                    <XAxis dataKey="day" className="text-xs" tick={{ fill: "hsl(var(--muted-foreground))" }} />
                    <YAxis className="text-xs" tick={{ fill: "hsl(var(--muted-foreground))" }} />
                    <Tooltip
                      contentStyle={{
                        backgroundColor: "hsl(var(--card))",
                        border: "1px solid hsl(var(--border))",
                        borderRadius: "0.75rem",
                        color: "hsl(var(--foreground))",
                      }}
                    />
                    <Bar dataKey="submissions" name="Assignment submissions" fill="hsl(var(--brand))" radius={[4, 4, 0, 0]} />
                    {instructorScope ? (
                      <Bar dataKey="quiz_attempts" name="Quiz attempts" fill="hsl(var(--muted-foreground))" radius={[4, 4, 0, 0]} />
                    ) : (
                      <Bar dataKey="reviews" name="Research reviews" fill="hsl(var(--muted-foreground))" radius={[4, 4, 0, 0]} />
                    )}
                  </BarChart>
                </ResponsiveContainer>
              )}
            </div>
          </CardContent>
        </Card>
      </div>

      <Card>
        <CardHeader>
          <CardTitle className="text-lg flex items-center gap-2">
            <Activity className="h-5 w-5" />
            {instructorScope ? "Latest quiz attempts" : "Recent Activity"}
          </CardTitle>
        </CardHeader>
        <CardContent>
          {instructorScope ? (
            !recentAttempts.data?.length ? (
              <p className="text-sm text-muted-foreground">{recentAttempts.isLoading ? "Loading…" : "No quiz attempts on your courses yet."}</p>
            ) : (
              <div className="space-y-3">
                <ul className="divide-y rounded-xl border">
                  {recentAttempts.data.map((a) => (
                    <li key={a.id} className="flex items-center gap-3 px-4 py-2.5 text-sm">
                      <span className="min-w-0 flex-1">
                        <span className="block truncate font-medium">{a.student.name}</span>
                        <span className="block truncate text-xs text-muted-foreground">
                          {a.quiz.title} · {a.course.title}
                        </span>
                      </span>
                      <span className={cn("shrink-0 rounded-full px-2 py-0.5 text-xs font-semibold", a.passed ? "bg-success-soft text-success" : "bg-destructive/10 text-destructive")}>
                        {Math.round(a.percent)}% {a.passed ? "passed" : "failed"}
                      </span>
                      <span className="hidden shrink-0 text-xs text-muted-foreground sm:block">{formatDateTime(a.finished_at)}</span>
                    </li>
                  ))}
                </ul>
                <Link href="/dashboard/quiz-attempts" className="inline-flex items-center gap-1 text-sm font-semibold text-brand hover:underline">
                  All quiz attempts <ArrowRight className="h-4 w-4" />
                </Link>
              </div>
            )
          ) : (
            <p className="text-sm text-muted-foreground">
              A live activity feed is not wired yet; KPIs and charts above reflect your database.
            </p>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
