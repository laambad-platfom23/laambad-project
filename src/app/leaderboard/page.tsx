"use client";

/**
 * A45 — the public leaderboard: the top 20 learners of the week / month / all time with their best streak badge,
 * and the badge levels explained. First name + initial only (same as the home page).
 */
import { useState } from "react";
import Link from "next/link";
import { useQuery } from "@tanstack/react-query";
import { Crown, Flame, Trophy } from "lucide-react";
import apiClient from "@/services/api/client";
import { MarketingSiteHeader } from "@/components/landing/marketing-site-header";
import { SiteFooter } from "@/components/landing/site-footer";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { BadgeChip, BadgeLevels, type PublicBadge } from "@/components/landing/badge-levels";
import { useAuthStore } from "@/store/auth-store";
import { cn, getInitials } from "@/lib/utils";

type Row = { rank: number; name: string; avatar_url: string | null; points: number; lessons: number; active_days: number; streak: number; pages?: number; exams?: number; badge: PublicBadge | null };
type Board = { period: string; points: Record<string, number>; ranked: number; top: Row[] };
const PERIODS = [
  { id: "week", label: "This week" },
  { id: "month", label: "This month" },
  { id: "all", label: "All time" },
] as const;

function Photo({ name, src }: { name: string; src: string | null }) {
  const [broken, setBroken] = useState(false);
  return (
    <span className="flex h-11 w-11 shrink-0 items-center justify-center overflow-hidden rounded-full bg-brand-navy text-sm font-bold text-white">
      {src && !broken ? (
        // eslint-disable-next-line @next/next/no-img-element -- profile photos of unknown size / origin
        <img src={src} alt={name} className="h-full w-full object-cover" loading="lazy" referrerPolicy="no-referrer" onError={() => setBroken(true)} />
      ) : (
        getInitials(name)
      )}
    </span>
  );
}

export default function PublicLeaderboardPage() {
  const [period, setPeriod] = useState<(typeof PERIODS)[number]["id"]>("month");
  const user = useAuthStore((s) => s.user);
  const { data, isLoading } = useQuery({
    queryKey: ["public-leaderboard", period],
    queryFn: () => apiClient.get<Board>("/api/public/leaderboard", { params: { period } }).then((r) => r.data),
    staleTime: 5 * 60 * 1000,
  });
  const p = data?.points;

  return (
    <div className="flex min-h-screen flex-col bg-[#F5F8FC] dark:bg-background">
      <MarketingSiteHeader showPromo={false} />
      <main className="flex-1">
        <section className="bg-brand-navy py-12 text-white">
          <div className="mx-auto max-w-5xl px-4 text-center sm:px-6">
            <Trophy className="mx-auto h-10 w-10 text-amber-400" />
            <h1 className="mt-3 text-3xl font-extrabold tracking-tight sm:text-4xl">Laambad leaderboard</h1>
            <p className="mx-auto mt-2 max-w-xl text-white/80">The most active learners, with the streak badges they earned.</p>
            <div className="mt-6 inline-flex rounded-full bg-white/10 p-1">
              {PERIODS.map((x) => (
                <button
                  key={x.id}
                  type="button"
                  onClick={() => setPeriod(x.id)}
                  className={cn("rounded-full px-4 py-1.5 text-sm font-semibold transition", period === x.id ? "bg-white text-brand-navy" : "text-white/80 hover:text-white")}
                >
                  {x.label}
                </button>
              ))}
            </div>
          </div>
        </section>

        <div className="mx-auto max-w-5xl space-y-10 px-4 py-10 sm:px-6">
          <ol className="divide-y overflow-hidden rounded-2xl border bg-white shadow-sm dark:bg-white/5">
            {isLoading
              ? Array.from({ length: 8 }).map((_, i) => (
                  <li key={i} className="p-4">
                    <Skeleton className="h-10 w-full" />
                  </li>
                ))
              : (data?.top ?? []).map((r, i) => (
                  <li key={`${r.rank}-${i}`} className={cn("flex items-center gap-3 px-4 py-3", r.rank <= 3 && "bg-amber-50/60 dark:bg-amber-400/5")}>
                    <span
                      className={cn(
                        "flex h-8 w-8 shrink-0 items-center justify-center rounded-full text-sm font-bold",
                        r.rank === 1 ? "bg-amber-400 text-brand-navy" : r.rank <= 3 ? "bg-brand-navy text-white" : "bg-muted text-muted-foreground"
                      )}
                    >
                      {r.rank === 1 ? <Crown className="h-4 w-4" /> : r.rank}
                    </span>
                    <Photo name={r.name} src={r.avatar_url} />
                    <div className="min-w-0 flex-1">
                      <p className="truncate font-semibold text-brand-navy dark:text-white">{r.name}</p>
                      <div className="mt-0.5 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-muted-foreground">
                        <BadgeChip badge={r.badge} />
                        <span>{r.lessons} lessons</span>
                        {r.pages ? <span>{r.pages} book pages</span> : null}
                        {r.exams ? <span>{r.exams} exam practices</span> : null}
                        <span>{r.active_days} active days</span>
                        {r.streak ? (
                          <span className="inline-flex items-center gap-0.5 font-semibold text-brand-orange">
                            <Flame className="h-3.5 w-3.5" /> {r.streak}
                          </span>
                        ) : null}
                      </div>
                    </div>
                    <span className="shrink-0 text-right">
                      <span className="block text-lg font-extrabold tabular-nums text-brand-navy dark:text-white">{r.points.toLocaleString()}</span>
                      <span className="text-[11px] text-muted-foreground">points</span>
                    </span>
                  </li>
                ))}
            {!isLoading && !data?.top.length ? <li className="p-8 text-center text-muted-foreground">No learner has points for this period yet.</li> : null}
          </ol>

          {p ? (
            <p className="text-center text-xs text-muted-foreground">
              Points: lesson finished {p.lesson} · minute watched {p.minute} · course completed {p.course} · active day {p.active_day} · each streak day {p.streak_day}
              {p.book_page ? ` · book page read ${p.book_page}` : ""}
              {p.exam_practice ? ` · exam prep practice ${p.exam_practice} (+${p.exam_passed ?? 0} if passed)` : ""}
            </p>
          ) : null}

          <BadgeLevels />

          <div className="text-center">
            <Button asChild className="rounded-full bg-brand-orange text-white hover:bg-brand-orange-hover">
              <Link href={user ? "/dashboard/leaderboard" : "/register"}>{user ? "See my place on the leaderboard" : "Join and start your streak"}</Link>
            </Button>
          </div>
        </div>
      </main>
      <SiteFooter />
    </div>
  );
}
