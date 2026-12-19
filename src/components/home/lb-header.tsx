"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useTheme } from "next-themes";
import { Moon, Sun } from "lucide-react";
import { Logo } from "@/components/ui/logo";
import { SmartSearch } from "@/components/landing/smart-search";
import { LandingHeaderAuth } from "@/components/landing/landing-header-auth";
import { MobileSiteMenu } from "@/components/landing/mobile-site-menu";
import { ShoppingCartSheet } from "@/components/cart/shopping-cart-sheet";
import { cn } from "@/lib/utils";

/** A81: Courses and Instructors left the menu (the Categories search finds courses) */
const NAV = [
  { href: "/books", label: "E-Books" },
  { href: "/exam-prep", label: "Exam prep" },
  { href: "/diplomas", label: "Diplomas" },
  { href: "/mentorship", label: "Mentorship" },
];

/** 42px round icon button with a 1px ink outline (cart, theme). */
const ICON_BTN =
  "relative flex h-[42px] w-[42px] shrink-0 items-center justify-center rounded-full border border-lb-ink bg-lb-card text-lb-ink transition-colors hover:border-lb-orange hover:text-lb-orange focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-lb-orange/60";

/**
 * Light / dark button (A68): one round icon, like the old header. The site follows the device (phone / computer)
 * theme until the visitor picks one here; that choice is then remembered.
 */
export function ThemeToggle({ className }: { className?: string }) {
  const { resolvedTheme, setTheme } = useTheme();
  const [mounted, setMounted] = useState(false);
  useEffect(() => setMounted(true), []);
  const dark = mounted && resolvedTheme === "dark";
  return (
    <button
      type="button"
      onClick={() => setTheme(dark ? "light" : "dark")}
      aria-label={dark ? "Switch to light mode" : "Switch to dark mode"}
      title={dark ? "Light mode" : "Dark mode"}
      className={cn(ICON_BTN, className)}
    >
      {dark ? <Sun className="h-[19px] w-[19px]" aria-hidden /> : <Moon className="h-[19px] w-[19px]" aria-hidden />}
    </button>
  );
}

/**
 * Website header (A68: the earlier layout the team prefers): logo, Categories + search always visible, links,
 * cart, theme icon, Login / Sign Up. Under 768px the search gets its own row; under 1280px the links move to the menu.
 */
export function LbHeader() {
  const pathname = usePathname();
  const [scrolled, setScrolled] = useState(false);

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 8);
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  return (
    <header
      className={cn(
        "sticky top-0 z-50 border-b border-lb-ink/[0.06] backdrop-blur-[24px] transition-[background-color,box-shadow] duration-300",
        scrolled ? "bg-lb-card/90 shadow-[0_6px_20px_-12px_rgba(11,31,58,0.25)]" : "bg-lb-card/80",
      )}
    >
      <div className="mx-auto flex max-w-[1360px] flex-col gap-2.5 px-4 py-3 sm:px-6 lg:px-8">
        <div className="flex items-center gap-3 lg:gap-5">
          <Logo size="md" href="/" className="shrink-0" />

          <div className="hidden min-w-0 flex-1 md:block xl:max-w-[420px] 2xl:max-w-[500px]">
            <SmartSearch variant="header" headerTone="nav" embedCategories placeholder="Search courses or e-books…" />
          </div>

          <nav aria-label="Main" className="hidden shrink-0 items-center justify-center gap-4 whitespace-nowrap xl:flex 2xl:gap-6">
            {NAV.map((l) => {
              const active = pathname === l.href || pathname.startsWith(`${l.href}/`);
              return (
                <Link
                  key={l.href}
                  href={l.href}
                  aria-current={active ? "page" : undefined}
                  className={cn(
                    "group flex flex-col items-center gap-1.5 pb-1 pt-2.5 text-[15px] leading-5 transition-colors hover:text-lb-ink",
                    active ? "font-semibold text-lb-ink" : "font-medium text-lb-ink/[0.72]",
                  )}
                >
                  {l.label}
                  <span
                    className={cn(
                      "h-[3px] rounded-sm bg-lb-orange transition-all duration-300",
                      active ? "w-[18px]" : "w-0 group-hover:w-[18px]",
                    )}
                    aria-hidden
                  />
                </Link>
              );
            })}
          </nav>

          <div className="ml-auto flex shrink-0 items-center gap-2 sm:gap-2.5 xl:ml-0">
            <ShoppingCartSheet className={cn(ICON_BTN, "p-0 dark:text-lb-ink dark:hover:bg-lb-card dark:hover:text-lb-orange")} />
            <ThemeToggle />
            <span className="mx-1 hidden h-6 w-px bg-lb-inverse/80 md:block" aria-hidden />
            <LandingHeaderAuth variant="lb" />
            <MobileSiteMenu className="h-[42px] w-[42px] rounded-full border-lb-ink bg-lb-card text-lb-ink hover:bg-lb-muted xl:hidden" />
          </div>
        </div>

        <div className="md:hidden">
          <SmartSearch variant="header" headerTone="nav" embedCategories placeholder="Search courses or e-books…" />
        </div>
      </div>
    </header>
  );
}
