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
        <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-brand-navy text-white shadow-[0_10px_24px_-12px_rgba(11,31,58,0.8)] ring-1 ring-white/10 dark:bg-brand-orange">
          <I className="h-6 w-6" />
        </span>
        <div className="min-w-0">
          <h1 className="text-2xl font-bold tracking-tight text-brand-navy dark:text-white">{title}</h1>
          {description ? <p className="mt-0.5 text-sm text-muted-foreground">{description}</p> : null}
        </div>
      </div>
      {actions ? <div className="flex flex-wrap items-center gap-2">{actions}</div> : null}
    </div>
  );
}

/** Just the page title with its Laambad icon tile (for pages that lay out their own header). */
export function PageTitle({ icon: I, children, className }: { icon: Icon; children: React.ReactNode; className?: string }) {
  return (
    <h1 className={cn("flex items-center gap-3 text-2xl font-bold tracking-tight text-brand-navy dark:text-white", className)}>
      <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-brand-navy text-white shadow-[0_10px_24px_-12px_rgba(11,31,58,0.8)] dark:bg-brand-orange">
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
        "h-11 rounded-xl bg-brand-orange px-5 text-[15px] font-bold text-white shadow-[0_12px_26px_-12px_rgba(232,74,39,0.9)] transition hover:bg-brand-orange-hover hover:shadow-[0_14px_30px_-12px_rgba(232,74,39,1)]",
        className
      )}
      {...props}
    >
      <span className="flex h-6 w-6 items-center justify-center rounded-lg bg-white/20">
        <I className="h-4 w-4" />
      </span>
      {children}
    </Button>
  );
});

/** Solid tiles (no gradients): the two logo colours, plus the status colours for good / warning / bad. */
const TONES = {
  orange: "bg-brand-orange text-white",
  navy: "bg-brand-navy text-white dark:bg-brand-navy-soft",
  green: "bg-success text-success-foreground",
  amber: "bg-warning text-warning-foreground",
  red: "bg-destructive text-destructive-foreground",
  /** kept so existing callers still compile; violet is not a Laambad colour, so it shows the brand navy */
  violet: "bg-brand-navy text-white dark:bg-brand-navy-soft",
} as const;
export type Tone = keyof typeof TONES;

/** A KPI card: coloured icon tile, the value, a label and an optional small line. */
export function StatTile({ icon: I, label, value, hint, tone = "navy", className }: { icon: Icon; label: string; value: React.ReactNode; hint?: React.ReactNode; tone?: Tone; className?: string }) {
  return (
    <div className={cn("relative overflow-hidden rounded-2xl border bg-card p-4 shadow-sm transition hover:shadow-md", className)}>
      <div className={cn("pointer-events-none absolute -right-8 -top-8 h-24 w-24 rounded-full opacity-[0.08]", TONES[tone])} />
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="text-xs font-medium text-muted-foreground">{label}</p>
          <p className="mt-1 truncate text-2xl font-extrabold tabular-nums tracking-tight text-brand-navy dark:text-white">{value}</p>
          {hint ? <p className="mt-0.5 truncate text-[11px] text-muted-foreground">{hint}</p> : null}
        </div>
        <span className={cn("flex h-10 w-10 shrink-0 items-center justify-center rounded-xl shadow-sm", TONES[tone])}>
          <I className="h-5 w-5" />
        </span>
      </div>
    </div>
  );
}

/** A titled white panel (charts, lists). */
export function Panel({ title, icon: I, action, children, className, bodyClassName }: { title?: React.ReactNode; icon?: Icon; action?: React.ReactNode; children: React.ReactNode; className?: string; bodyClassName?: string }) {
  return (
    <section className={cn("overflow-hidden rounded-2xl border bg-card shadow-sm", className)}>
      {title ? (
        <div className="flex items-center justify-between gap-3 border-b px-4 py-3">
          <p className="flex min-w-0 items-center gap-2 text-sm font-semibold text-brand-navy dark:text-white">
            {I ? <I className="h-4 w-4 shrink-0 text-brand-orange" /> : null}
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
export const BRAND_CHART = ["#E84A27", "#0B1F3A", "#FF8A66", "#2E5A8C", "#F6B26B", "#7A8CA5", "#B83A1D", "#9FB4D3"];
