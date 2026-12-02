"use client";

import { useQuery } from "@tanstack/react-query";
import { Award, Copy, Crown, Flame, Gem, Gift, Heart, Lock, Medal, Rocket, Shield, Sparkles, Star, Trophy, Zap } from "lucide-react";
import { toast } from "sonner";
import { Skeleton } from "@/components/ui/skeleton";
import { growthApi, type StreakBadge } from "@/services/api/growth";
import { cn } from "@/lib/utils";

/** A38 — streak badges: the icons an admin can pick, and how a badge looks (earned or still locked). */
export const BADGE_ICON: Record<string, React.ComponentType<{ className?: string }>> = {
  flame: Flame,
  zap: Zap,
  star: Star,
  gem: Gem,
  sparkles: Sparkles,
  crown: Crown,
  shield: Shield,
  award: Award,
  trophy: Trophy,
  rocket: Rocket,
  medal: Medal,
  heart: Heart,
};

export function BadgeMedal({ icon, earned, size = "lg" }: { icon: string; earned: boolean; size?: "sm" | "lg" }) {
  const I = BADGE_ICON[icon] ?? Flame;
  return (
    <span
      className={cn(
        "relative flex shrink-0 items-center justify-center rounded-full",
        size === "lg" ? "h-20 w-20" : "h-9 w-9",
        earned ? "bg-brand-orange text-white shadow-[0_12px_28px_-12px_rgba(232,74,39,0.9)] ring-4 ring-brand-orange/20" : "bg-muted text-muted-foreground/60 ring-4 ring-muted/60"
      )}
    >
      <I className={size === "lg" ? "h-9 w-9" : "h-4 w-4"} />
      {!earned && size === "lg" ? (
        <span className="absolute -bottom-1 -right-1 flex h-7 w-7 items-center justify-center rounded-full bg-card text-muted-foreground shadow ring-1 ring-border">
          <Lock className="h-3.5 w-3.5" />
        </span>
      ) : null}
    </span>
  );
}

function BadgeCard({ b, best }: { b: StreakBadge; best: number }) {
  const earned = !!b.earned;
  const pct = Math.min(100, Math.round((100 * best) / Math.max(1, b.days)));
  const code = b.gift_detail?.match(/^([A-Z0-9-]{6,40}) —/)?.[1];
  return (
    <div
      className={cn(
        "flex flex-col items-center rounded-2xl border p-5 text-center transition",
        earned ? "border-transparent bg-brand-navy text-white shadow-lg" : "bg-card hover:shadow-md"
      )}
    >
      <BadgeMedal icon={b.icon} earned={earned} />
      <p className={cn("mt-4 text-base font-extrabold leading-tight", earned ? "text-white" : "text-foreground")}>{b.title}</p>
      {b.description ? <p className={cn("mt-1 text-xs leading-snug", earned ? "text-white/70" : "text-muted-foreground")}>{b.description}</p> : null}
      <div className="mt-3 flex flex-wrap items-center justify-center gap-1.5 text-[11px] font-semibold">
        <span className={cn("rounded-full px-2.5 py-0.5", earned ? "bg-white/10 text-white" : "bg-muted text-foreground")}>{b.days} days</span>
        {earned ? (
          <span className="rounded-full bg-brand-orange px-2.5 py-0.5 text-white">
            Earned {b.earned_at ? new Date(b.earned_at).toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric" }) : ""}
          </span>
        ) : (
          <span className="rounded-full px-2.5 py-0.5 text-muted-foreground">{Math.max(0, b.days - best)} days to go</span>
        )}
      </div>
      {!earned ? (
        <div className="mt-3 h-1.5 w-full overflow-hidden rounded-full bg-muted" aria-label={`${pct}%`}>
          <div className="h-full rounded-full bg-brand-orange" style={{ width: `${pct}%` }} />
        </div>
      ) : null}
      {/* the gift: what was given (earned) or what can be won (locked) */}
      {earned && b.gift_detail ? (
        <div className="mt-4 w-full rounded-xl bg-white/10 p-2.5 text-left text-xs">
          <p className="flex items-center gap-1.5 font-semibold text-brand-orange-light">
            <Gift className="h-3.5 w-3.5" /> Your gift
          </p>
          <p className="mt-1 text-white/90">{b.gift_detail}</p>
          {code ? (
            <button
              type="button"
              onClick={() => {
                void navigator.clipboard?.writeText(code);
                toast.success("Coupon code copied");
              }}
              className="mt-1.5 inline-flex items-center gap-1 rounded-md bg-white px-2 py-1 font-mono text-[11px] font-bold text-brand-navy"
            >
              <Copy className="h-3 w-3" /> {code}
            </button>
          ) : null}
        </div>
      ) : !earned && b.gift_label ? (
        <p className="mt-3 flex items-center justify-center gap-1.5 text-[11px] font-semibold text-brand-orange">
          <Gift className="h-3.5 w-3.5" /> Gift: {b.gift_label}
        </p>
      ) : null}
    </div>
  );
}

/** The learner's badges: the next goal, then every level — earned ones first in colour, the rest locked. */
export function BadgesSection({ className }: { className?: string }) {
  const q = useQuery({ queryKey: ["my-badges"], queryFn: () => growthApi.myBadges().then((r) => r.data), staleTime: 60_000 });
  if (q.isLoading) return <Skeleton className={cn("h-72 rounded-2xl", className)} />;
  if (!q.data) return null;
  const d = q.data;
  const best = Math.max(d.current_streak, d.longest_streak);
  return (
    <section id="badges" className={cn("scroll-mt-24 space-y-4", className)}>
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h2 className="text-xl font-extrabold tracking-tight text-brand-navy dark:text-white">Badges</h2>
          <p className="text-sm text-muted-foreground">Learn on more days in a row to unlock them — some come with a gift.</p>
        </div>
        <span className="rounded-full bg-brand-orange/10 px-3 py-1 text-sm font-bold text-brand-orange">
          {d.earned_count} / {d.data.length} earned
        </span>
      </div>
      {d.next ? (
        <div className="flex flex-wrap items-center gap-4 rounded-2xl border bg-card p-4">
          <Flame className="h-8 w-8 shrink-0 text-brand-orange" />
          <div className="min-w-0 flex-1">
            <p className="font-semibold text-brand-navy dark:text-white">
              Next: {d.next.title} — {d.next.left} {d.next.left === 1 ? "day" : "days"} to go
            </p>
            <div className="mt-2 h-2 overflow-hidden rounded-full bg-muted">
              <div className="h-full rounded-full bg-brand-orange" style={{ width: `${Math.min(100, Math.round((100 * best) / Math.max(1, d.next.days)))}%` }} />
            </div>
          </div>
          <p className="text-sm text-muted-foreground">
            Now: <span className="font-bold text-foreground">{d.current_streak}</span> days · best <span className="font-bold text-foreground">{d.longest_streak}</span>
          </p>
        </div>
      ) : null}
      {!d.data.length ? (
        <p className="rounded-2xl border border-dashed p-8 text-center text-sm text-muted-foreground">No badges yet.</p>
      ) : (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {d.data.map((b) => (
            <BadgeCard key={b.id} b={b} best={best} />
          ))}
        </div>
      )}
    </section>
  );
}
