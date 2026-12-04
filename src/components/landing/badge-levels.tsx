"use client";

/**
 * A45 — the streak badge levels for everyone: what each badge is, how many days in a row it takes, what it gives
 * and how many learners have it (the explanation next to the public leaderboard and on the home page).
 */
import { useQuery } from "@tanstack/react-query";
import { Gift } from "lucide-react";
import apiClient from "@/services/api/client";
import { BadgeMedal } from "@/components/learning/badges";
import { cn } from "@/lib/utils";

export type PublicBadge = { title: string; icon: string; days: number };
type Level = { title: string; days: number; icon: string; description: string | null; gift: string | null; holders: number };

/** a learner's badge as a small chip */
export function BadgeChip({ badge, className }: { badge: PublicBadge | null | undefined; className?: string }) {
  if (!badge) return null;
  return (
    <span
      className={cn("inline-flex max-w-full items-center gap-1.5 rounded-full bg-brand-orange/10 py-0.5 pl-0.5 pr-2.5 text-[11px] font-bold text-brand-orange", className)}
      title={`${badge.title} — ${badge.days} days in a row`}
    >
      <BadgeMedal icon={badge.icon} earned size="sm" />
      <span className="truncate">{badge.title}</span>
    </span>
  );
}

export function BadgeLevels({ compact, className }: { compact?: boolean; className?: string }) {
  const { data } = useQuery({
    queryKey: ["public-badge-levels"],
    queryFn: () => apiClient.get<{ data: Level[] }>("/api/public/badges").then((r) => r.data.data),
    staleTime: 5 * 60 * 1000,
  });
  if (!data?.length) return null;
  return (
    <div className={className}>
      <h3 className="text-center text-sm font-bold uppercase tracking-[0.15em] text-brand-navy dark:text-white">Badge levels — how to earn them</h3>
      <p className="mx-auto mt-1 max-w-xl text-center text-sm text-muted-foreground">Study on consecutive days (a lesson a day counts). Each level is earned once and kept.</p>
      <ul className={cn("mt-5 grid gap-3", compact ? "grid-cols-2 sm:grid-cols-3 lg:grid-cols-5" : "sm:grid-cols-2 lg:grid-cols-3")}>
        {data.map((l) => (
          <li key={`${l.days}-${l.title}`} className="flex items-start gap-3 rounded-2xl border bg-white p-3 dark:bg-white/5">
            <BadgeMedal icon={l.icon} earned size="sm" />
            <div className="min-w-0">
              <p className="font-semibold leading-tight text-brand-navy dark:text-white">{l.title}</p>
              <p className="text-xs font-medium text-brand-orange">{l.days} days in a row</p>
              {!compact && l.description ? <p className="mt-1 text-xs text-muted-foreground">{l.description}</p> : null}
              {l.gift ? (
                <p className="mt-1 flex items-start gap-1 text-xs text-muted-foreground">
                  <Gift className="mt-0.5 h-3 w-3 shrink-0 text-brand-orange" /> {l.gift}
                </p>
              ) : null}
              <p className="mt-1 text-[11px] text-muted-foreground">
                {l.holders} {l.holders === 1 ? "learner has" : "learners have"} it
              </p>
            </div>
          </li>
        ))}
      </ul>
    </div>
  );
}
