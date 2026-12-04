"use client";

import { useState } from "react";
import Link from "next/link";
import { useQuery } from "@tanstack/react-query";
import { Crown, Flame, Trophy } from "lucide-react";
import apiClient from "@/services/api/client";
import { Reveal } from "@/components/ui/reveal";
import { Skeleton } from "@/components/ui/skeleton";
import { cn, getInitials } from "@/lib/utils";
import { BadgeChip, BadgeLevels, type PublicBadge } from "@/components/landing/badge-levels";

type TopStreak = { rank: number; name: string; avatar_url: string | null; streak: number; best: number; active_today: boolean; badge?: PublicBadge | null };

function Photo({ name, src, big }: { name: string; src: string | null; big?: boolean }) {
  const [broken, setBroken] = useState(false);
  return (
    <span
      className={cn(
        "relative flex shrink-0 items-center justify-center overflow-hidden rounded-full bg-brand-navy font-extrabold text-white ring-4",
        big ? "h-20 w-20 text-2xl ring-amber-400/70 sm:h-24 sm:w-24" : "h-16 w-16 text-lg ring-brand-soft sm:h-20 sm:w-20"
      )}
    >
      {src && !broken ? (
        // eslint-disable-next-line @next/next/no-img-element -- profile photos of unknown size / origin
        <img src={src} alt={name} className="h-full w-full object-cover" loading="lazy" referrerPolicy="no-referrer" onError={() => setBroken(true)} />
      ) : (
        getInitials(name)
      )}
    </span>
  );
}

/** A17 home: the five learners with the longest running daily streak (nothing shown when nobody has one). */
export function TopStreaksSection() {
  const { data, isLoading } = useQuery({
    queryKey: ["public-top-streaks"],
    queryFn: () => apiClient.get<{ data: TopStreak[] }>("/api/public/top-streaks").then((r) => r.data.data),
    staleTime: 5 * 60 * 1000,
  });
  if (!isLoading && !data?.length) return null;
  return (
    <section className="border-b border-brand-navy/[0.06] bg-[#FFF6F2] py-14 dark:border-white/5 dark:bg-brand-navy/40 sm:py-16">
      <div className="mx-auto max-w-7xl px-4 sm:px-6">
        <Reveal className="mx-auto max-w-2xl text-center">
          <p className="text-xs font-bold uppercase tracking-[0.2em] text-brand">Learning streaks</p>
          <h2 className="mt-2 text-2xl font-bold tracking-tight text-brand-navy dark:text-white sm:text-3xl">Our most consistent learners</h2>
          <p className="mt-2 text-muted-foreground">They study every single day. Watch one lesson a day to keep your own streak going.</p>
        </Reveal>

        {isLoading ? (
          <div className="mt-10 grid grid-cols-2 gap-3 sm:grid-cols-3 sm:gap-4 lg:grid-cols-5">
            {[1, 2, 3, 4, 5].map((i) => (
              <Skeleton key={i} className="h-56 rounded-2xl" />
            ))}
          </div>
        ) : (
          <ol className="mt-10 grid grid-cols-2 gap-3 sm:grid-cols-3 sm:gap-4 lg:grid-cols-5">
            {data!.map((p) => (
              <li
                key={p.rank}
                className={cn(
                  "relative flex flex-col items-center gap-2 rounded-2xl border bg-white p-4 text-center shadow-sm transition hover:-translate-y-0.5 hover:shadow-md dark:bg-white/5 sm:gap-3 sm:p-5",
                  p.rank === 1 && "col-span-2 border-amber-300 shadow-amber-200/50 dark:border-amber-400/40 sm:col-span-1"
                )}
              >
                <span
                  className={cn(
                    "absolute left-3 top-3 flex h-7 min-w-7 items-center justify-center rounded-full px-1.5 text-xs font-bold",
                    p.rank === 1 ? "bg-amber-400 text-brand-navy" : "bg-muted text-muted-foreground"
                  )}
                >
                  {p.rank === 1 ? <Crown className="h-4 w-4" /> : `#${p.rank}`}
                </span>
                <Photo name={p.name} src={p.avatar_url} big={p.rank === 1} />
                <p className="font-semibold text-brand-navy dark:text-white">{p.name}</p>
                {/* A45: the learner's best streak badge, public */}
                <BadgeChip badge={p.badge} />
                <p className="flex items-center gap-1.5 text-2xl font-extrabold text-brand">
                  <Flame className="h-6 w-6" aria-hidden /> {p.streak}
                  <span className="text-sm font-semibold text-muted-foreground">{p.streak === 1 ? "day" : "days"}</span>
                </p>
                <p className="text-xs text-muted-foreground">
                  Best: {p.best} {p.best === 1 ? "day" : "days"}
                  {p.active_today ? " · studied today" : ""}
                </p>
              </li>
            ))}
          </ol>
        )}

        {/* A45: what the badges mean */}
        <BadgeLevels compact className="mt-10" />

        <div className="mt-8 text-center">
          <Link href="/leaderboard" className="inline-flex items-center gap-2 rounded-full border border-brand-navy/15 bg-white px-5 py-2.5 text-sm font-semibold text-brand-navy transition hover:bg-brand-navy hover:text-white dark:bg-white/10 dark:text-white">
            <Trophy className="h-4 w-4 text-amber-500" /> See the full leaderboard
          </Link>
        </div>
      </div>
    </section>
  );
}
