"use client";

/**
 * The right side of the home hero: the header slides shown inside a "Laambad dashboard" window — the time now
 * (East Africa Time) and a greeting, the week's study days, the slides, then this week's top learners and the
 * course to continue. Floating cards: the streak, a certificate and "lesson complete". Signed-in learners see
 * their own streak and progress; visitors only see real public numbers (never made-up ones).
 */
import { useEffect, useMemo, useState, type ReactNode } from "react";
import Link from "next/link";
import { useQuery } from "@tanstack/react-query";
import { Award, BadgeCheck, Flame, Play, Trophy, Users } from "lucide-react";
import apiClient from "@/services/api/client";
import { dashboardApi } from "@/services/api/dashboard";
import { learningApi } from "@/services/api/student-features";
import { useAuthStore } from "@/store/auth-store";
import { cn } from "@/lib/utils";
import { Face } from "./lb-ui";
import { useHomeStats } from "./home-data";

const TZ = "Africa/Mogadishu";
const WEEK = ["M", "T", "W", "T", "F", "S", "S"];

type Leader = { rank: number; name: string; avatar_url: string | null; points: number };

/** the time now, refreshed every 30 s (null on the server, so the first render matches) */
function useNow() {
  const [now, setNow] = useState<Date | null>(null);
  useEffect(() => {
    setNow(new Date());
    const t = window.setInterval(() => setNow(new Date()), 30_000);
    return () => window.clearInterval(t);
  }, []);
  return now;
}

function eatParts(d: Date) {
  const get = (o: Intl.DateTimeFormatOptions) => new Intl.DateTimeFormat("en-GB", { timeZone: TZ, ...o }).format(d);
  const hour = Number(get({ hour: "numeric", hour12: false }));
  const iso = new Intl.DateTimeFormat("en-CA", { timeZone: TZ, year: "numeric", month: "2-digit", day: "2-digit" }).format(d);
  return {
    label: `${get({ weekday: "short" })} ${get({ day: "numeric" })} ${get({ month: "short" })} · ${get({ hour: "2-digit", minute: "2-digit", hour12: false })} EAT`.toUpperCase(),
    hour,
    iso,
  };
}

function greeting(hour: number) {
  if (hour < 12) return "Good morning";
  if (hour < 17) return "Good afternoon";
  return "Good evening";
}

/** Monday … Sunday of the week that holds `iso` (YYYY-MM-DD) */
function weekOf(iso: string) {
  const d = new Date(`${iso}T00:00:00Z`);
  const monday = new Date(d);
  monday.setUTCDate(d.getUTCDate() - ((d.getUTCDay() + 6) % 7));
  return Array.from({ length: 7 }, (_, n) => {
    const x = new Date(monday);
    x.setUTCDate(monday.getUTCDate() + n);
    return x.toISOString().slice(0, 10);
  });
}

function Card({ className, children }: { className?: string; children: ReactNode }) {
  return <div className={cn("rounded-[18px] border border-lb-line bg-lb-card shadow-lb-landing", className)}>{children}</div>;
}

export function HeroShowcase({ children, className }: { children: ReactNode; className?: string }) {
  const user = useAuthStore((s) => s.user);
  const now = useNow();
  const t = now ? eatParts(now) : null;

  const streak = useQuery({
    queryKey: ["hero-streak", user?.id ?? ""],
    queryFn: () => learningApi.streak().then((r) => r.data),
    enabled: !!user,
    retry: false,
    staleTime: 60_000,
  });
  const overview = useQuery({
    queryKey: ["dashboard-overview", "hero", user?.id ?? ""],
    queryFn: () => dashboardApi.overview().then((r) => r.data),
    enabled: !!user,
    retry: false,
    staleTime: 60_000,
  });
  const leaders = useQuery({
    queryKey: ["public-leaderboard", "week"],
    queryFn: () => apiClient.get<{ top: Leader[] }>("/api/public/leaderboard", { params: { period: "week" } }).then((r) => r.data.top ?? []),
    staleTime: 5 * 60_000,
  });
  const stats = useHomeStats();

  const s = streak.data;
  const days = s?.current_streak ?? 0;
  const activeDays = useMemo(() => new Set((s?.last_28_days ?? []).filter((d) => d.active).map((d) => d.day)), [s]);
  const today = s?.today ?? t?.iso ?? null;
  const week = today ? weekOf(today) : [];

  // the course to continue: the one furthest along that is not finished yet
  const next = useMemo(() => {
    const list = (overview.data?.courses ?? []).filter((c) => c.payment_status === "paid" && c.completion_percent < 100);
    return [...list].sort((a, b) => b.completion_percent - a.completion_percent)[0] ?? null;
  }, [overview.data]);
  const certificates = overview.data?.total_certificates ?? 0;
  const top = (leaders.data ?? []).slice(0, 3);
  const firstName = user?.name?.trim().split(/\s+/)[0] ?? "";
  const learners = stats.data?.students ?? 0;

  const accent = user
    ? s?.active_today
      ? "Today's lesson is done."
      : days > 0
        ? "One lesson keeps your streak."
        : "Start your streak today."
    : "Ready to learn something new?";

  return (
    <div className={cn("relative w-full lg:py-6 lg:pl-8 lg:pr-6", className)}>
      {/* the window */}
      <div className="relative flex h-full flex-col overflow-hidden rounded-[26px] border border-lb-line bg-lb-card shadow-lb-media">
        <div className="flex h-10 shrink-0 items-center gap-1.5 border-b border-lb-line bg-lb-muted/60 px-4">
          <span className="h-2.5 w-2.5 rounded-full bg-[#ff5f57]" aria-hidden />
          <span className="h-2.5 w-2.5 rounded-full bg-[#febc2e]" aria-hidden />
          <span className="h-2.5 w-2.5 rounded-full bg-[#28c840]" aria-hidden />
          <span className="mx-auto truncate rounded-full bg-lb-card px-4 py-1 text-[11px] font-medium text-lb-soft sm:px-10">laambad.online/dashboard</span>
          <span className="w-[42px]" aria-hidden />
        </div>

        <div className="flex min-h-0 flex-1 flex-col gap-3 p-3 sm:gap-4 sm:p-5">
          {/* time, greeting, the week */}
          <div className="flex flex-col gap-3">
            <div className="min-w-0">
              <p className="m-0 h-4 text-[11px] font-semibold tracking-[0.08em] text-lb-soft" suppressHydrationWarning>
                {t?.label ?? ""}
              </p>
              <p className="m-0 mt-1 text-[18px] font-extrabold leading-tight tracking-[-0.01em] text-lb-ink sm:text-[22px]">
                {t ? greeting(t.hour) : "Welcome"}
                {firstName ? <>, {firstName}.</> : "."} <span className="text-lb-orange">{accent}</span>
              </p>
            </div>
            {week.length ? (
              <div className="flex flex-wrap items-center gap-x-3 gap-y-1.5">
                <span className="inline-flex items-center gap-1 text-[10px] font-bold uppercase tracking-[0.1em] text-lb-soft">
                  {user && days > 0 ? <Flame className="h-3.5 w-3.5 text-lb-orange" aria-hidden /> : null}
                  {user && days > 0 ? `${days}-day streak` : "This week"}
                </span>
                <ol className="m-0 flex list-none gap-1 p-0" aria-label="Study days this week">
                  {week.map((d, n) => {
                    const on = activeDays.has(d);
                    const isToday = d === today;
                    const future = today ? d > today : false;
                    return (
                      <li
                        key={d}
                        title={d}
                        className={cn(
                          "flex h-7 w-7 items-center justify-center rounded-[8px] text-[11px] font-bold sm:h-8 sm:w-8",
                          on ? "bg-lb-orange text-lb-navy" : future ? "bg-lb-muted text-lb-soft/60" : "bg-lb-muted text-lb-soft",
                          isToday && "ring-2 ring-lb-orange ring-offset-2 ring-offset-lb-card"
                        )}
                      >
                        {WEEK[n]}
                      </li>
                    );
                  })}
                </ol>
              </div>
            ) : null}
          </div>

          {/* the slides */}
          <div className="relative min-h-[220px] flex-1 sm:min-h-[260px]">{children}</div>

          {/* top learners · up next */}
          <div className="grid shrink-0 gap-3 sm:grid-cols-2">
            <Link href="/leaderboard" className="group flex items-center gap-3 rounded-[16px] bg-lb-muted px-3 py-2.5 transition-colors hover:bg-lb-muted/70">
              <span className="flex -space-x-2.5">
                {top.length ? (
                  top.map((r) => <Face key={r.rank} name={r.name} src={r.avatar_url} className="h-8 w-8 ring-2 ring-lb-card" textClassName="text-[11px]" />)
                ) : (
                  <span className="flex h-8 w-8 items-center justify-center rounded-full bg-lb-card">
                    <Trophy className="h-4 w-4 text-[#F5B301]" aria-hidden />
                  </span>
                )}
              </span>
              <span className="min-w-0 flex-1">
                <span className="block text-[10px] font-bold uppercase tracking-[0.1em] text-lb-soft">Top learners · this week</span>
                <span className="block truncate text-[13px] font-bold text-lb-ink">
                  {top[0] ? (
                    <>
                      {top[0].name} · <span className="text-lb-orange">{top[0].points.toLocaleString("en-US")} pts</span>
                    </>
                  ) : (
                    "Learn today and lead the board"
                  )}
                </span>
              </span>
              <Trophy className="h-4 w-4 shrink-0 text-[#F5B301]" aria-hidden />
            </Link>

            {next ? (
              <Link href={`/learn/${encodeURIComponent(next.course_slug)}`} className="group flex items-center gap-3 rounded-[16px] bg-lb-navy px-3 py-2.5 text-white">
                <span className="min-w-0 flex-1">
                  <span className="block text-[10px] font-bold uppercase tracking-[0.1em] text-white/60">Up next</span>
                  <span className="block truncate text-[13px] font-bold">{next.course_title}</span>
                  <span className="mt-1.5 flex items-center gap-2">
                    <span className="h-1.5 flex-1 overflow-hidden rounded-full bg-white/15">
                      <span className="block h-full rounded-full bg-lb-orange" style={{ width: `${Math.max(3, next.completion_percent)}%` }} />
                    </span>
                    <span className="text-[11px] font-bold tabular-nums text-white/80">{Math.round(next.completion_percent)}%</span>
                  </span>
                </span>
                <span className="flex h-9 shrink-0 items-center gap-1 rounded-full bg-lb-orange px-3 text-[12px] font-bold text-lb-navy">
                  <Play className="h-3.5 w-3.5 fill-current" aria-hidden /> Resume
                </span>
              </Link>
            ) : (
              <Link
                href={user ? "/courses" : "/register"}
                className="group flex items-center gap-3 rounded-[16px] bg-lb-navy px-3 py-2.5 text-white"
              >
                <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-white/10">
                  <Flame className="h-4 w-4 text-lb-orange" aria-hidden />
                </span>
                <span className="min-w-0 flex-1">
                  <span className="block text-[10px] font-bold uppercase tracking-[0.1em] text-white/60">Daily habit</span>
                  <span className="block truncate text-[13px] font-bold">{user ? "Pick your next course" : "Start your streak"}</span>
                </span>
                <span className="flex h-9 shrink-0 items-center rounded-full bg-lb-orange px-3 text-[12px] font-bold text-lb-navy">{user ? "Browse" : "Join free"}</span>
              </Link>
            )}
          </div>
        </div>
      </div>

      {/* floating cards (large screens) */}
      <Card className="absolute -top-1 right-0 z-[3] hidden items-center gap-3 px-4 py-3 lg:flex">
        {user ? (
          <>
            <span className="text-[30px] font-extrabold leading-none tabular-nums text-lb-ink">{days}</span>
            <span className="flex flex-col">
              <Flame className="h-4 w-4 text-lb-orange" aria-hidden />
              <span className="text-[10px] font-bold uppercase tracking-[0.1em] text-lb-soft">Day streak</span>
            </span>
          </>
        ) : learners > 0 ? (
          <>
            <span className="relative flex h-2.5 w-2.5">
              <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-lb-success opacity-60" />
              <span className="relative inline-flex h-2.5 w-2.5 rounded-full bg-lb-success" />
            </span>
            <span className="text-[12px] font-bold uppercase tracking-[0.06em] text-lb-ink">
              {learners.toLocaleString("en-US")}+ learners
            </span>
            <Users className="h-4 w-4 text-lb-orange" aria-hidden />
          </>
        ) : (
          <>
            <Flame className="h-5 w-5 text-lb-orange" aria-hidden />
            <span className="text-[12px] font-bold uppercase tracking-[0.06em] text-lb-ink">Learn every day</span>
          </>
        )}
      </Card>

      {user && s?.active_today ? (
        <Card className="absolute -bottom-5 left-0 z-[3] hidden items-center gap-3 px-3.5 py-3 lg:flex">
          <span className="flex h-10 w-10 items-center justify-center rounded-[12px] bg-lb-orange/[0.14]">
            <Flame className="h-5 w-5 text-lb-orange" aria-hidden />
          </span>
          <span className="flex flex-col">
            <b className="text-[14px] font-bold text-lb-ink">Lesson complete</b>
            <span className="text-[10px] font-bold uppercase tracking-[0.08em] text-lb-soft">Streak · day {days}</span>
          </span>
          <span className="rounded-full bg-lb-success/15 px-2 py-0.5 text-[11px] font-bold text-lb-success">+1</span>
        </Card>
      ) : null}

      <div className="absolute bottom-[150px] -right-2 z-[3] hidden w-[230px] rotate-[-3deg] overflow-hidden rounded-[16px] border border-lb-line bg-lb-card shadow-lb-media xl:block">
        <div className="flex items-center gap-2 bg-lb-orange px-3.5 py-2 text-[11px] font-extrabold uppercase tracking-[0.08em] text-lb-navy">
          <Award className="h-4 w-4" aria-hidden /> Laambad certified
        </div>
        <div className="px-3.5 py-3">
          <b className="block text-[14px] font-bold leading-snug text-lb-ink">
            {user && certificates > 0 ? `${certificates} ${certificates === 1 ? "certificate" : "certificates"} earned` : "A certificate for every course"}
          </b>
          <span className="mt-0.5 block text-[11px] text-lb-soft">{user && certificates > 0 ? `Awarded to ${firstName || user.name}` : "Finish a course, get it at once"}</span>
          <span className="mt-2 flex items-center justify-between gap-2">
            <span className="truncate text-[10px] text-lb-soft">laambad.online/verify</span>
            <span className="inline-flex items-center gap-1 rounded-full bg-lb-success/15 px-2 py-0.5 text-[10px] font-bold text-lb-success">
              <BadgeCheck className="h-3 w-3" aria-hidden /> Verified
            </span>
          </span>
        </div>
      </div>
    </div>
  );
}
