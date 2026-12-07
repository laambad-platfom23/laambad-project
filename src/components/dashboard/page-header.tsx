"use client";

import * as React from "react";
import { Plus } from "lucide-react";
import { Button, type ButtonProps } from "@/components/ui/button";
import { cn } from "@/lib/utils";

type Icon = React.ComponentType<{ className?: string }>;

/**
 * Laambad dashboard page header: the icon on a solid navy tile (orange in dark mode), the title, one line of help and the page
 * actions on the right (they wrap under the title on a phone).
 */
export function PageHeader({ icon: I, title, description, actions, className }: { icon: Icon; title: string; description?: React.ReactNode; actions?: React.ReactNode; className?: string }) {
  return (
    <div className={cn("flex flex-wrap items-center justify-between gap-4", className)}>
      <div className="flex min-w-0 items-center gap-3.5">
        <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-[14px] bg-lb-navy text-lb-orange shadow-[0_10px_24px_-12px_rgba(11,31,58,0.8)] ring-1 ring-white/10 dark:bg-lb-inverse">
          <I className="h-[22px] w-[22px]" />
        </span>
        <div className="min-w-0">
          <h1 className="text-[22px] font-bold leading-tight tracking-[-0.01em] text-lb-ink sm:text-2xl">{title}</h1>
          {description ? <p className="mt-1 text-[13px] leading-5 text-lb-soft sm:text-sm">{description}</p> : null}
        </div>
      </div>
      {actions ? <div className="flex flex-wrap items-center gap-2">{actions}</div> : null}
    </div>
  );
}

/** Just the page title with its Laambad icon tile (for pages that lay out their own header). */
export function PageTitle({ icon: I, children, className }: { icon: Icon; children: React.ReactNode; className?: string }) {
  return (
    <h1 className={cn("flex items-center gap-3 text-[22px] font-bold tracking-[-0.01em] text-lb-ink sm:text-2xl", className)}>
      <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-[14px] bg-lb-navy text-lb-orange shadow-[0_10px_24px_-12px_rgba(11,31,58,0.8)] dark:bg-lb-inverse">
        <I className="h-5 w-5" />
      </span>
      {children}
    </h1>
  );
}

/** The main "create / add / schedule" action of a page: big, orange, with a plus. */
export const CreateButton = React.forwardRef<HTMLButtonElement, ButtonProps & { icon?: Icon }>(function CreateButton(
  { className, children, icon: I = Plus, ...props },
  ref
) {
  return (
    <Button
      ref={ref}
      className={cn(
        "h-11 rounded-xl bg-lb-orange px-5 text-[15px] font-semibold text-lb-navy shadow-lb-orange transition hover:bg-lb-orange hover:brightness-105",
        className
      )}
      {...props}
    >
      <span className="flex h-6 w-6 items-center justify-center rounded-lg bg-lb-navy/10">
        <I className="h-4 w-4" />
      </span>
      {children}
    </Button>
  );
});

/** Solid tiles (no gradients): the two logo colours, plus the status colours for good / warning / bad. */
const TONES = {
  orange: "bg-lb-orange text-lb-navy",
  navy: "bg-lb-navy text-white dark:bg-lb-inverse",
  green: "bg-lb-success text-white",
  amber: "bg-amber-500 text-lb-navy",
  red: "bg-destructive text-destructive-foreground",
  /** kept so existing callers still compile; violet is not a Laambad colour, so it shows the brand navy */
  violet: "bg-lb-navy text-white dark:bg-lb-inverse",
} as const;
export type Tone = keyof typeof TONES;

/** A KPI card: coloured icon tile, the value, a label and an optional small line. */
export function StatTile({ icon: I, label, value, hint, tone = "navy", className }: { icon: Icon; label: string; value: React.ReactNode; hint?: React.ReactNode; tone?: Tone; className?: string }) {
  return (
    <div className={cn("relative h-full overflow-hidden rounded-[20px] border border-lb-line bg-lb-card p-5 shadow-lb-card transition duration-300 hover:-translate-y-0.5 hover:shadow-lb-hover", className)}>
      <div className={cn("pointer-events-none absolute -right-8 -top-8 h-24 w-24 rounded-full opacity-[0.08]", TONES[tone])} />
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="text-[13px] font-medium text-lb-soft">{label}</p>
          <p className="mt-1.5 truncate text-[26px] font-bold leading-8 tabular-nums tracking-[-0.02em] text-lb-ink">{value}</p>
          {hint ? <p className="mt-1 truncate text-xs text-lb-soft">{hint}</p> : null}
        </div>
        <span className={cn("flex h-11 w-11 shrink-0 items-center justify-center rounded-xl", TONES[tone])}>
          <I className="h-5 w-5" />
        </span>
      </div>
    </div>
  );
}

/** A titled white panel (charts, lists). */
export function Panel({ title, icon: I, action, children, className, bodyClassName }: { title?: React.ReactNode; icon?: Icon; action?: React.ReactNode; children: React.ReactNode; className?: string; bodyClassName?: string }) {
  return (
    <section className={cn("overflow-hidden rounded-[20px] border border-lb-line bg-lb-card shadow-lb-card", className)}>
      {title ? (
        <div className="flex items-center justify-between gap-3 border-b border-lb-line px-5 py-4">
          <p className="flex min-w-0 items-center gap-2 text-[15px] font-semibold text-lb-ink">
            {I ? <I className="h-4 w-4 shrink-0 text-lb-orange" /> : null}
            <span className="truncate">{title}</span>
          </p>
          {action}
        </div>
      ) : null}
      <div className={bodyClassName}>{children}</div>
    </section>
  );
}

/** Laambad chart colours: orange, navy and their softer shades. */
export const BRAND_CHART = ["#FF8F00", "rgb(var(--lb-chart-neutral))", "#FFB347", "#2E5A8C", "#F6B26B", "rgb(var(--lb-chart-muted))", "#B86600", "#9FB4D3"];
