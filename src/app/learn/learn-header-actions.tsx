"use client";

import Link from "next/link";
import { useTheme } from "next-themes";
import { ArrowLeft, Home, Moon, Settings, Sun } from "lucide-react";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

/** Icon row for the learn layout header (matches former sub-bar controls). */
export function LearnHeaderActions() {
  const { resolvedTheme, setTheme } = useTheme();
  return (
    <div
      className={cn(
        "flex shrink-0 items-center gap-0.5 rounded-full border px-1 py-1 sm:gap-0",
        "border-brand-navy/10 bg-white/60 shadow-sm backdrop-blur-md",
        "dark:border-white/10 dark:bg-white/10 dark:shadow-[0_2px_12px_-4px_rgba(0,0,0,0.4)]",
      )}
    >
      <Button
        type="button"
        variant="ghost"
        size="icon"
        className="h-8 w-8 rounded-full text-brand-navy hover:bg-brand-navy/10 dark:text-white dark:hover:bg-white/15 dark:hover:text-brand-orange-light"
        asChild
      >
        <Link href="/dashboard/my-learning" aria-label="Home">
          <Home className="h-4 w-4" />
        </Link>
      </Button>
      {/* Phase 2: dark mode while watching */}
      <Button
        type="button"
        variant="ghost"
        size="icon"
        onClick={() => setTheme(resolvedTheme === "dark" ? "light" : "dark")}
        className="relative h-8 w-8 rounded-full text-brand-navy hover:bg-brand-navy/10 dark:text-white dark:hover:bg-white/15 dark:hover:text-brand-orange-light"
        aria-label="Switch light / dark mode"
        title="Light / dark mode"
      >
        <Sun className="h-4 w-4 rotate-0 scale-100 transition-all dark:-rotate-90 dark:scale-0" />
        <Moon className="absolute h-4 w-4 rotate-90 scale-0 transition-all dark:rotate-0 dark:scale-100" />
      </Button>
      <Button
        type="button"
        variant="ghost"
        size="icon"
        className="h-8 w-8 rounded-full text-brand-navy hover:bg-brand-navy/10 dark:text-white dark:hover:bg-white/15 dark:hover:text-brand-orange-light"
        asChild
      >
        <Link href="/dashboard/settings" aria-label="Settings">
          <Settings className="h-4 w-4" />
        </Link>
      </Button>
      <Button
        type="button"
        variant="ghost"
        size="sm"
        className="ml-0.5 hidden h-8 gap-1 rounded-full px-3 text-brand-navy hover:bg-brand-navy/10 sm:inline-flex dark:text-[#c4d4f4] dark:hover:bg-white/10 dark:hover:text-brand-orange-light"
        asChild
      >
        <Link href="/dashboard/my-learning">
          <ArrowLeft className="h-4 w-4" aria-hidden />
          Back
        </Link>
      </Button>
    </div>
  );
}
