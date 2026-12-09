import type { Course } from "@/types";
import { cn } from "@/lib/utils";

/** A79: how much is taken off the course price right now (sale price or a running campaign), 0 when nothing */
export function coursePercentOff(course: Pick<Course, "active_pricing">): number {
  const p = course.active_pricing;
  if (!p || p.is_free || !(p.price > 0)) return 0;
  const eff = p.effective_amount ?? p.price;
  if (!(eff < p.price)) return 0;
  return Math.max(1, Math.round(((p.price - eff) / p.price) * 100));
}

/** A79: "20% OFF" in a bright colour on the course picture (nothing when the course is not discounted) */
export function DiscountBadge({ course, className }: { course: Pick<Course, "active_pricing">; className?: string }) {
  const pct = coursePercentOff(course);
  if (!pct) return null;
  return (
    <span
      className={cn(
        "pointer-events-none inline-flex items-center rounded-full bg-[#E11D48] px-2.5 py-[5px] text-xs font-extrabold uppercase leading-none tracking-wide text-white shadow-[0_4px_12px_-2px_rgba(225,29,72,0.55)] ring-2 ring-white/90",
        className
      )}
    >
      {pct}% off
    </span>
  );
}
