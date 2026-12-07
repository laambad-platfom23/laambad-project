"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useTheme } from "next-themes";
import { Moon, Search, Sun, X } from "lucide-react";
import { Logo } from "@/components/ui/logo";
import { SmartSearch } from "@/components/landing/smart-search";
import { LandingHeaderAuth } from "@/components/landing/landing-header-auth";
import { MobileSiteMenu } from "@/components/landing/mobile-site-menu";
import { ShoppingCartSheet } from "@/components/cart/shopping-cart-sheet";
import { cn } from "@/lib/utils";

const NAV = [
  { href: "/courses", label: "Courses" },
  { href: "/books", label: "Books" },
  { href: "/exam-prep", label: "Exam prep" },
  { href: "/diplomas", label: "Diplomas" },
];

/** 42px round icon button with a 1px ink outline (search, cart). */
const ICON_BTN =
  "relative flex h-[42px] w-[42px] shrink-0 items-center justify-center rounded-full border border-lb-ink bg-lb-card text-lb-ink transition-colors hover:border-lb-orange hover:text-lb-orange focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-lb-orange/60";

/** Light / dark switch: a 68×36 track with a 28px knob (sun on the left, moon on the right). */
export function ThemeToggle({ className }: { className?: string }) {
  const { resolvedTheme, setTheme } = useTheme();
  const [mounted, setMounted] = useState(false);
  useEffect(() => setMounted(true), []);
  const dark = mounted && resolvedTheme === "dark";
  return (
    <button
      type="button"
      role="switch"
      aria-checked={dark}
      aria-label={dark ? "Switch to light mode" : "Switch to dark mode"}
      onClick={() => setTheme(dark ? "light" : "dark")}
      className={cn(
        "relative h-9 w-[68px] shrink-0 rounded-full bg-lb-muted transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-lb-orange/60",
        className,
      )}
    >
      <Sun className="absolute left-[10px] top-[10px] h-4 w-4 text-lb-soft" aria-hidden />
      <Moon className="absolute right-[10px] top-[10px] h-4 w-4 text-lb-soft" aria-hidden />
      <span
        className={cn(
          "absolute left-1 top-1 flex h-7 w-7 items-center justify-center rounded-full bg-lb-card shadow-[0_2px_6px_rgba(0,0,0,0.15)] transition-transform duration-300",
          dark && "translate-x-8",
        )}
        aria-hidden
      >
        {dark ? <Moon className="h-4 w-4 text-lb-orange" /> : <Sun className="h-4 w-4 text-lb-orange" />}
      </span>
    </button>
  );
}

/**
 * Website header (Figma "Laambad · Header"): glass bar (card 55% + blur), logo, 4 links with an orange underline
 * on the current page, search toggle, cart, theme switch, Login / Sign Up. Under 1024px the links move to the menu.
 */
export function LbHeader() {
  const pathname = usePathname();
  const [searchOpen, setSearchOpen] = useState(false);
  const [scrolled, setScrolled] = useState(false);
  const searchWrap = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 8);
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  useEffect(() => {
    if (!searchOpen) return;
    searchWrap.current?.querySelector("input")?.focus();
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && setSearchOpen(false);
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [searchOpen]);

  return (
    <header
      className={cn(
        "sticky top-0 z-50 border-b border-lb-ink/[0.06] backdrop-blur-[24px] transition-[background-color,box-shadow] duration-300",
        scrolled ? "bg-lb-card/80 shadow-[0_6px_20px_-12px_rgba(11,31,58,0.25)]" : "bg-lb-card/55",
      )}
    >
      <div className="mx-auto flex h-16 max-w-[1280px] items-center justify-between gap-3 px-4 sm:h-[72px] sm:px-6 lg:h-20 lg:pl-[52px] lg:pr-16">
        <div className="flex min-w-0 items-center gap-9">
          <Logo size="md" href="/" className="shrink-0" />
          <nav aria-label="Main" className="hidden items-center gap-[30px] lg:flex">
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
        </div>

        <div className="flex shrink-0 items-center gap-2 sm:gap-2.5">
          <button
            type="button"
            onClick={() => setSearchOpen((v) => !v)}
            aria-expanded={searchOpen}
            aria-controls="lb-header-search"
            aria-label={searchOpen ? "Close search" : "Search courses or books"}
            className={cn(ICON_BTN, searchOpen && "border-lb-orange text-lb-orange")}
          >
            {searchOpen ? <X className="h-[18px] w-[18px]" aria-hidden /> : <Search className="h-[19px] w-[19px]" aria-hidden />}
          </button>
          <ShoppingCartSheet className={cn(ICON_BTN, "p-0 dark:text-lb-ink dark:hover:bg-lb-card dark:hover:text-lb-orange")} />
          <ThemeToggle className="hidden sm:block" />
          <span className="mx-1 hidden h-6 w-px bg-lb-inverse/80 md:block" aria-hidden />
          <LandingHeaderAuth variant="lb" />
          <MobileSiteMenu className="h-[42px] w-[42px] rounded-full border-lb-ink bg-lb-card text-lb-ink hover:bg-lb-muted lg:hidden" />
        </div>
      </div>

      {searchOpen ? (
        <div id="lb-header-search" ref={searchWrap} className="border-t border-lb-ink/[0.06] bg-lb-card/95 backdrop-blur-[24px]">
          <div className="mx-auto max-w-[720px] px-4 py-3 sm:px-6">
            <SmartSearch
              variant="header"
              headerTone="nav"
              placeholder="Search courses or books…"
              inputClassName="h-12 rounded-xl border-lb-line bg-lb-card text-lb-ink placeholder:text-lb-soft focus-visible:border-lb-orange/60 dark:border-lb-line dark:bg-lb-card dark:text-lb-ink dark:placeholder:text-lb-soft dark:focus-visible:bg-lb-card"
            />
          </div>
        </div>
      ) : null}
    </header>
  );
}
