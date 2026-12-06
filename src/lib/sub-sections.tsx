/**
 * A45 — optional sub-sections inside a topic: a lesson may carry a sub-heading ("1.1 Basics"). In a lesson list,
 * the heading is shown above the first lesson of each run of lessons with the same label.
 */
import { Fragment, type ReactNode } from "react";
import { cn } from "@/lib/utils";

type WithSub = { sub_section?: string | null };

/** the sub-heading to show above lessons[i], or null */
export function subSectionAt(lessons: WithSub[], i: number): string | null {
  const label = (lessons[i]?.sub_section ?? "").trim();
  if (!label) return null;
  return (lessons[i - 1]?.sub_section ?? "").trim() === label ? null : label;
}

/** wraps a rendered lesson row with its sub-heading (when it starts a new sub-section) */
export function WithSubSection({
  lessons,
  index,
  children,
  as: Tag = "li",
  className,
}: {
  lessons: WithSub[];
  index: number;
  children: ReactNode;
  as?: "li" | "div";
  className?: string;
}) {
  const label = subSectionAt(lessons, index);
  return (
    <Fragment>
      {label ? (
        <Tag className={cn("list-none px-3 pb-1 pt-3 text-[11px] font-bold uppercase tracking-wider text-brand-orange", className)}>{label}</Tag>
      ) : null}
      {children}
    </Fragment>
  );
}

/**
 * A56: a section's lessons as runs — lessons directly under the section (label null) and each sub-section
 * (consecutive lessons with the same label), in order. `start` = index of the first lesson of the run.
 */
export function runsOf<T extends WithSub>(lessons: T[]): { label: string | null; start: number; items: T[] }[] {
  const runs: { label: string | null; start: number; items: T[] }[] = [];
  lessons.forEach((l, i) => {
    const label = (l.sub_section ?? "").trim() || null;
    const last = runs[runs.length - 1];
    if (last && last.label === label) last.items.push(l);
    else runs.push({ label, start: i, items: [l] });
  });
  return runs;
}
