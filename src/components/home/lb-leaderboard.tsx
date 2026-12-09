"use client";

import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { Crown, Flame, Medal } from "lucide-react";
import apiClient from "@/services/api/client";
import { BadgeChip, type PublicBadge } from "@/components/landing/badge-levels";
import { cn } from "@/lib/utils";
import { Container, Eyebrow, Face, LbButton, SectionTitle } from "./lb-ui";

type Row = {
  rank: number;
  name: string;
  avatar_url: string | null;
  points: number;
  lessons: number;
  active_days: number;
  streak: number;
  badge: PublicBadge | null;
};
type Board = { period: string; ranked: number; top: Row[] };

const PERIODS = [
  { id: "week", label: "This week" },
  { id: "month", label: "This month" },
  { id: "all", label: "All time" },
] as const;
type Period = (typeof PERIODS)[number]["id"];

/** Gold / silver / bronze for the first three places. */
const PLACE = [
  { ring: "ring-[#F5B301]", chip: "bg-[#F5B301] text-lb-navy", label: "1st" },
  { ring: "ring-[#A7B1BE]", chip: "bg-[#A7B1BE] text-lb-navy", label: "2nd" },
  { ring: "ring-[#CD7F32]", chip: "bg-[#CD7F32] text-white", label: "3rd" },
];

function Podium({ r, className }: { r: Row; className?: string }) {
  const p = PLACE[r.rank - 1] ?? PLACE[2];
  return (
    <li
      className={cn(
        "relative flex flex-col items-center rounded-[20px] border border-lb-line bg-lb-card px-5 pb-6 pt-7 text-center shadow-lb-landing",
        r.rank === 1 && "border-lb-orange/50 sm:-translate-y-3",
        className,
      )}
    >
      {r.rank === 1 ? <Crown className="absolute -top-3.5 h-7 w-7 text-[#F5B301]" aria-hidden /> : null}
      <Face name={r.name} src={r.avatar_url} className={cn("h-[72px] w-[72px] ring-4 ring-offset-2 ring-offset-lb-card", p.ring)} textClassName="text-xl" />
      <span className={cn("mt-3 rounded-full px-2.5 py-0.5 text-xs font-bold", p.chip)}>{p.label}</span>
      <p className="m-0 mt-2 w-full break-words text-[17px] font-bold leading-6 text-lb-ink">{r.name}</p>
      <BadgeChip badge={r.badge} className="mt-2" />
      <p className="m-0 mt-3 text-[28px] font-extrabold leading-none tabular-nums text-lb-ink">{r.points.toLocaleString()}</p>
      <p className="m-0 mt-1 text-xs text-lb-soft">points</p>
      <p className="m-0 mt-3 flex flex-wrap items-center justify-center gap-x-3 gap-y-1 text-xs text-lb-soft">
        <span>{r.lessons} lessons</span>
        {r.active_days ? <span>{r.active_days} active days</span> : null}
        {r.streak ? (
          <span className="inline-flex items-center gap-0.5 font-semibold text-lb-orange">
            <Flame className="h-3.5 w-3.5" aria-hidden /> {r.streak}
          </span>
        ) : null}
      </p>
    </li>
  );
}

function Line({ r }: { r: Row }) {
  return (
    <li className="flex items-center gap-3 px-4 py-3 sm:px-5">
      <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-lb-muted text-sm font-bold text-lb-soft">{r.rank}</span>
      <Face name={r.name} src={r.avatar_url} className="h-10 w-10" textClassName="text-sm" />
      <div className="min-w-0 flex-1">
        <p className="m-0 break-words font-semibold leading-5 text-lb-ink">{r.name}</p>
        <p className="m-0 mt-0.5 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-lb-soft">
          <span>{r.lessons} lessons</span>
          {r.streak ? (
            <span className="inline-flex items-center gap-0.5 font-semibold text-lb-orange">
              <Flame className="h-3.5 w-3.5" aria-hidden /> {r.streak}
            </span>
          ) : null}
        </p>
      </div>
      <span className="shrink-0 text-right">
        <span className="block text-base font-extrabold tabular-nums text-lb-ink">{r.points.toLocaleString()}</span>
        <span className="text-[11px] text-lb-soft">points</span>
      </span>
    </li>
  );
}

/**
 * Home page leaderboard (A71): the most active learners (GET /api/public/leaderboard, full names) — top 3 as
 * gold / silver / bronze cards, then places 4–10, with This week / This month / All time.
 */
export function LbLeaderboard() {
  const [period, setPeriod] = useState<Period>("month");
  const { data, isLoading } = useQuery({
    queryKey: ["public-leaderboard", period],
    queryFn: () => apiClient.get<Board>("/api/public/leaderboard", { params: { period } }).then((r) => r.data),
    staleTime: 5 * 60 * 1000,
  });
  const top = (data?.top ?? []).slice(0, 10);
  const podium = top.slice(0, 3);
  const rest = top.slice(3);

  return (
    <section id="leaderboard" className="scroll-mt-24 bg-lb-subtle py-16 sm:py-20 lg:py-[88px]">
      <Container>
        <div className="mx-auto flex max-w-[640px] flex-col items-center gap-3.5 text-center">
          <Eyebrow>Leaderboard</Eyebrow>
          <SectionTitle before="Our Most Active " highlight="Learners" />
          <p className="m-0 text-[15px] leading-6 text-lb-soft sm:text-base">
            Points for every lesson, minute watched and day studied. Keep your streak going and climb the board.
          </p>
          <div className="mt-2 inline-flex rounded-full border border-lb-line bg-lb-card p-1" role="tablist" aria-label="Period">
            {PERIODS.map((x) => (
              <button
                key={x.id}
                type="button"
                role="tab"
                aria-selected={period === x.id}
                onClick={() => setPeriod(x.id)}
                className={cn(
                  "rounded-full px-3.5 py-1.5 text-sm font-semibold transition-colors sm:px-4",
                  period === x.id ? "bg-lb-inverse text-white" : "text-lb-soft hover:text-lb-ink",
                )}
              >
                {x.label}
              </button>
            ))}
          </div>
        </div>

        {isLoading ? (
          <div className="mt-12 grid gap-5 sm:grid-cols-3">
            {[0, 1, 2].map((i) => (
              <div key={i} className="h-[300px] animate-pulse rounded-[20px] bg-lb-muted" />
            ))}
          </div>
        ) : !top.length ? (
          <div className="mx-auto mt-10 flex max-w-md flex-col items-center gap-2 rounded-[20px] border border-dashed border-lb-line bg-lb-card p-8 text-center">
            <Medal className="h-8 w-8 text-lb-orange" aria-hidden />
            <p className="m-0 text-sm text-lb-soft">No learner has points for this period yet — be the first!</p>
          </div>
        ) : (
          <>
            <ol className="m-0 mt-12 grid list-none gap-5 p-0 sm:grid-cols-3 sm:items-end">
              {podium.map((r, i) => (
                <Podium key={`${i}-${r.rank}-${r.name}`} r={r} className={r.rank === 1 ? "sm:order-2" : r.rank === 2 ? "sm:order-1" : "sm:order-3"} />
              ))}
            </ol>
            {rest.length ? (
              <ol start={4} className="m-0 mx-auto mt-6 max-w-[760px] list-none divide-y divide-lb-line overflow-hidden rounded-[20px] border border-lb-line bg-lb-card p-0 shadow-lb-landing">
                {rest.map((r, i) => (
                  // two learners can share a name and a rank (a tie): the place in the list keeps keys unique
                  <Line key={`${i}-${r.rank}-${r.name}`} r={r} />
                ))}
              </ol>
            ) : null}
          </>
        )}

        <div className="mt-10 flex justify-center">
          <LbButton href="/leaderboard" tone="navy">
            See full leaderboard
          </LbButton>
        </div>
      </Container>
    </section>
  );
}
