"use client";

import * as React from "react";
import Link from "next/link";
import { ArrowRight } from "lucide-react";
import { cn } from "@/lib/utils";

/**
 * A60 — dashboard building blocks from the Figma "Student / Teacher Dashboard v2" (Laambad Theme tokens):
 * navy welcome banner, KPI cards, titled cards, a donut, chart colours and the tooltip style.
 */

type Icon = React.ComponentType<{ className?: string; strokeWidth?: number }>;

/** Chart series colours (validated pair: orange + chart-neutral); muted = "the rest" / empty track only. */
export const CHART = {
  orange: "rgb(var(--lb-orange))",
  neutral: "rgb(var(--lb-chart-neutral))",
  muted: "rgb(var(--lb-chart-muted))",
  grid: "rgb(var(--lb-border-default))",
  tick: "rgb(var(--lb-text-muted))",
};

export const chartTooltip = {
  contentStyle: {
    backgroundColor: "rgb(var(--lb-surface-card))",
    border: "1px solid rgb(var(--lb-border-default))",
    borderRadius: 12,
    boxShadow: "var(--lb-shadow-hover)",
    color: "rgb(var(--lb-text-primary))",
    fontSize: 12,
    padding: "8px 12px",
  },
  labelStyle: { color: "rgb(var(--lb-text-primary))", fontWeight: 600, marginBottom: 2 },
  itemStyle: { color: "rgb(var(--lb-text-primary))", padding: 0 },
  cursor: { fill: "rgb(var(--lb-surface-muted))", opacity: 0.6 },
} as const;

export const chartTick = { fill: CHART.tick, fontSize: 12 };

/** Grid of the overview pages: 960px Figma column, 24px between rows. */
export function DashStack({ className, children }: { className?: string; children: React.ReactNode }) {
  return <div className={cn("mx-auto flex w-full max-w-[1180px] flex-col gap-5 lg:gap-6", className)}>{children}</div>;
}

/** Navy welcome banner with glows (navy in both themes). */
export function DashBanner({
  eyebrow,
  title,
  summary,
  actions,
  aside,
}: {
  eyebrow: React.ReactNode;
  title: React.ReactNode;
  summary?: React.ReactNode;
  actions?: React.ReactNode;
  aside?: React.ReactNode;
}) {
  return (
    <section
      className="relative overflow-hidden rounded-[24px] p-6 text-white shadow-[0_24px_48px_-24px_rgba(11,31,58,0.6)] ring-1 ring-white/[0.06] sm:p-8"
      style={{ backgroundImage: "linear-gradient(135deg, #16345E 0%, #0B1F3A 62%)" }}
    >
      <span className="pointer-events-none absolute -right-16 -top-24 h-[260px] w-[260px] rounded-full bg-[radial-gradient(closest-side,rgba(255,143,0,0.38),transparent)]" aria-hidden />
      <span className="pointer-events-none absolute -bottom-32 left-1/3 h-[240px] w-[240px] rounded-full bg-[radial-gradient(closest-side,rgba(111,141,184,0.3),transparent)]" aria-hidden />
      <div className="relative flex flex-col gap-6 lg:flex-row lg:items-center lg:justify-between">
        <div className="flex min-w-0 max-w-[520px] flex-col items-start gap-2.5">
          <span className="inline-flex items-center gap-1.5 rounded-full bg-white/10 px-3 py-1 text-[12px] font-semibold uppercase tracking-[0.1em] text-lb-orange ring-1 ring-white/10">
            {eyebrow}
          </span>
          <h2 className="m-0 text-[clamp(1.5rem,1.2rem+1.2vw,2rem)] font-bold leading-tight tracking-[-0.02em] text-white">{title}</h2>
          {summary ? <p className="m-0 text-sm leading-[22px] text-white/75">{summary}</p> : null}
          {actions ? <div className="mt-2 flex flex-wrap gap-2.5">{actions}</div> : null}
        </div>
        {aside ? <div className="relative w-full shrink-0 lg:w-[300px]">{aside}</div> : null}
      </div>
    </section>
  );
}

/** Banner / card buttons: orange (navy text) or a quiet one for navy backgrounds. */
export function DashButton({
  href,
  tone = "orange",
  children,
  className,
  external,
}: {
  href: string;
  tone?: "orange" | "glass" | "outline";
  children: React.ReactNode;
  className?: string;
  external?: boolean;
}) {
  const cls = cn(
    "inline-flex h-10 items-center justify-center gap-2 rounded-xl px-4 text-sm font-semibold transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-lb-orange/60",
    tone === "orange" && "bg-lb-orange text-lb-navy shadow-lb-orange hover:brightness-105",
    tone === "glass" && "bg-white/10 text-white ring-1 ring-white/20 hover:bg-white/15",
    tone === "outline" && "border border-lb-line bg-lb-card text-lb-ink hover:border-lb-orange/60 hover:bg-lb-muted",
    className,
  );
  return external ? (
    <a href={href} target="_blank" rel="noopener noreferrer" className={cls}>
      {children}
    </a>
  ) : (
    <Link href={href} className={cls}>
      {children}
    </Link>
  );
}

const KPI_TONES = {
  orange: "bg-lb-orange text-lb-navy",
  navy: "bg-lb-navy text-lb-orange dark:bg-lb-inverse",
  tint: "bg-lb-tint text-lb-accent",
  green: "bg-lb-success/12 text-lb-success",
} as const;

/** Figma "Dash · KPI Card" (225×150): icon chip, label, big value, small line; the whole card can be a link. */
export function KpiCard({
  icon: I,
  label,
  value,
  hint,
  href,
  tone = "tint",
  loading,
}: {
  icon: Icon;
  label: string;
  value: React.ReactNode;
  hint?: React.ReactNode;
  href?: string;
  tone?: keyof typeof KPI_TONES;
  loading?: boolean;
}) {
  const body = (
    <div className="group relative flex h-full min-h-[150px] flex-col rounded-[20px] border border-lb-line bg-lb-card p-5 shadow-lb-card transition duration-300 hover:-translate-y-0.5 hover:shadow-lb-hover">
      <div className="flex items-start justify-between gap-3">
        <span className={cn("flex h-11 w-11 items-center justify-center rounded-xl", KPI_TONES[tone])}>
          <I className="h-5 w-5" strokeWidth={1.9} />
        </span>
        {href ? <ArrowRight className="h-4 w-4 -rotate-45 text-lb-soft transition group-hover:rotate-0 group-hover:text-lb-ink" aria-hidden /> : null}
      </div>
      <p className="m-0 mt-auto pt-4 text-[13px] font-medium text-lb-soft">{label}</p>
      {loading ? (
        <span className="mt-1.5 block h-8 w-20 animate-pulse rounded-lg bg-lb-muted" />
      ) : (
        <p className="m-0 mt-1 truncate text-[28px] font-bold leading-8 tabular-nums tracking-[-0.02em] text-lb-ink">{value}</p>
      )}
      {hint ? <p className="m-0 mt-1 truncate text-xs text-lb-soft">{hint}</p> : null}
    </div>
  );
  return href ? (
    <Link href={href} className="block rounded-[20px] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-lb-orange/60" aria-label={label}>
      {body}
    </Link>
  ) : (
    body
  );
}

/** A titled dashboard card (charts, lists). */
export function DashCard({
  title,
  subtitle,
  icon: I,
  action,
  children,
  className,
  bodyClassName,
}: {
  title: React.ReactNode;
  subtitle?: React.ReactNode;
  icon?: Icon;
  action?: React.ReactNode;
  children: React.ReactNode;
  className?: string;
  bodyClassName?: string;
}) {
  return (
    <section className={cn("flex min-w-0 flex-col rounded-[20px] border border-lb-line bg-lb-card p-5 shadow-lb-card sm:p-6", className)}>
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <h3 className="m-0 flex items-center gap-2 text-[17px] font-semibold leading-6 text-lb-ink">
            {I ? <I className="h-[18px] w-[18px] shrink-0 text-lb-orange" /> : null}
            <span className="truncate">{title}</span>
          </h3>
          {subtitle ? <p className="m-0 mt-0.5 text-[13px] text-lb-soft">{subtitle}</p> : null}
        </div>
        {action ? <div className="shrink-0">{action}</div> : null}
      </div>
      <div className={cn("mt-4 min-w-0 flex-1", bodyClassName)}>{children}</div>
    </section>
  );
}

export function CardLink({ href, children }: { href: string; children: React.ReactNode }) {
  return (
    <Link href={href} className="inline-flex items-center gap-1 text-[13px] font-semibold text-lb-accent transition-colors hover:text-lb-ink">
      {children} <ArrowRight className="h-3.5 w-3.5" aria-hidden />
    </Link>
  );
}

/** Legend dot + label + value (identity never by colour alone). */
export function LegendRow({ color, label, value }: { color: string; label: string; value: React.ReactNode }) {
  return (
    <li className="flex items-center gap-2.5 text-[13px]">
      <span className="h-2.5 w-2.5 shrink-0 rounded-full" style={{ background: color }} aria-hidden />
      <span className="min-w-0 flex-1 truncate text-lb-soft">{label}</span>
      <span className="font-semibold tabular-nums text-lb-ink">{value}</span>
    </li>
  );
}

/** SVG donut: segments with a 2px surface gap, the total (or a given value) in the middle, hover titles. */
export function Donut({
  segments,
  centerValue,
  centerLabel,
  size = 168,
  thickness = 18,
}: {
  segments: { label: string; value: number; color: string }[];
  centerValue: React.ReactNode;
  centerLabel: string;
  size?: number;
  thickness?: number;
}) {
  const r = (size - thickness) / 2;
  const c = 2 * Math.PI * r;
  const total = segments.reduce((s, x) => s + x.value, 0);
  const shown = segments.filter((s) => s.value > 0);
  const gap = shown.length > 1 ? 3 : 0;
  let offset = 0;
  return (
    <div className="relative mx-auto" style={{ width: size, height: size }}>
      <svg width={size} height={size} viewBox={`0 0 ${size} ${size}`} className="-rotate-90" role="img" aria-label={`${centerLabel}: ${segments.map((s) => `${s.label} ${s.value}`).join(", ")}`}>
        <circle cx={size / 2} cy={size / 2} r={r} fill="none" stroke={CHART.muted} strokeOpacity={0.35} strokeWidth={thickness} />
        {total > 0
          ? shown.map((s) => {
              const len = (s.value / total) * c;
              const dash = Math.max(0, len - gap);
              const el = (
                <circle
                  key={s.label}
                  cx={size / 2}
                  cy={size / 2}
                  r={r}
                  fill="none"
                  stroke={s.color}
                  strokeWidth={thickness}
                  strokeDasharray={`${dash} ${c - dash}`}
                  strokeDashoffset={-offset}
                  className="transition-[stroke-dasharray] duration-700"
                >
                  <title>{`${s.label}: ${s.value}`}</title>
                </circle>
              );
              offset += len;
              return el;
            })
          : null}
      </svg>
      <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center text-center">
        <span className="text-[26px] font-bold leading-8 tabular-nums tracking-[-0.02em] text-lb-ink">{centerValue}</span>
        <span className="text-xs text-lb-soft">{centerLabel}</span>
      </div>
    </div>
  );
}

/** Progress bar (orange on the muted track). */
export function Progress({ value, className }: { value: number; className?: string }) {
  const v = Math.max(0, Math.min(100, Math.round(value)));
  return (
    <span className={cn("block h-1.5 w-full overflow-hidden rounded-full bg-lb-muted", className)} role="progressbar" aria-valuenow={v} aria-valuemin={0} aria-valuemax={100}>
      <span className="block h-full rounded-full bg-lb-orange transition-[width] duration-700" style={{ width: `${v}%` }} />
    </span>
  );
}

/** Initials avatar: navy circle, orange letters (Figma: never stock photos). */
export function Initials({ name, src, className }: { name: string; src?: string | null; className?: string }) {
  const [broken, setBroken] = React.useState(false);
  const letters = name
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map((w) => w[0]?.toUpperCase() ?? "")
    .join("");
  return (
    <span className={cn("flex h-9 w-9 shrink-0 items-center justify-center overflow-hidden rounded-full bg-lb-navy text-xs font-bold text-lb-orange", className)}>
      {src && !broken ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img src={src} alt="" className="h-full w-full object-cover" loading="lazy" onError={() => setBroken(true)} />
      ) : (
        letters || "?"
      )}
    </span>
  );
}

export function EmptyNote({ children }: { children: React.ReactNode }) {
  return <p className="m-0 rounded-xl bg-lb-subtle px-4 py-6 text-center text-[13px] text-lb-soft">{children}</p>;
}
