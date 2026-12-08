"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { cn } from "@/lib/utils";

type Tab = { label: string; href: string; icon: React.ComponentType<{ className?: string }> };

/**
 * A68: horizontal tabs on top of the pages that share one menu row (e.g. Streak report | Leaderboard),
 * instead of a long list in the sidebar. Scrolls sideways on phones.
 */
export function SectionTabs({ tabs }: { tabs: Tab[] }) {
  const pathname = usePathname();
  return (
    <nav aria-label="Section" className="lb-no-scrollbar -mx-1 mb-5 overflow-x-auto px-1">
      <div className="inline-flex min-w-max gap-1 rounded-2xl border border-lb-line bg-lb-card p-1 shadow-sm">
        {tabs.map((t) => {
          const on = pathname === t.href || pathname.startsWith(`${t.href}/`);
          return (
            <Link
              key={t.href}
              href={t.href}
              aria-current={on ? "page" : undefined}
              className={cn(
                "flex items-center gap-2 rounded-xl px-3.5 py-2 text-[13px] font-semibold transition-colors sm:px-4",
                on ? "bg-lb-navy text-white dark:bg-lb-orange dark:text-lb-navy" : "text-lb-soft hover:bg-lb-muted hover:text-lb-ink",
              )}
            >
              <t.icon className={cn("h-4 w-4", on ? "text-lb-orange dark:text-lb-navy" : "")} />
              {t.label}
            </Link>
          );
        })}
      </div>
    </nav>
  );
}
