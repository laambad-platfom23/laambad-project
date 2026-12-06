"use client";

import Link from "next/link";
import { ArrowRight, Bell, Moon, Sun, X } from "lucide-react";
import { useDismissed } from "@/hooks/use-dismissed";
import { useTheme } from "next-themes";
import { Logo } from "@/components/ui/logo";
import { SmartSearch } from "@/components/landing/smart-search";
import { LandingHeaderAuth } from "@/components/landing/landing-header-auth";
import { MobileSiteMenu } from "@/components/landing/mobile-site-menu";
import { ShoppingCartSheet } from "@/components/cart/shopping-cart-sheet";
import { cn } from "@/lib/utils";

/** Orange strip above the header (design "Home (Landing)"). A56: the visitor can close it (7 days). */
export function HomePromoBar() {
  const [closed, close] = useDismissed("laambad-promo-bar-closed", 7);
  if (closed) return null;
  return (
    <div className="relative bg-brand-orange text-white">
      <div className="mx-auto flex max-w-[1240px] flex-wrap items-center justify-center gap-x-3.5 gap-y-2 py-2.5 pl-4 pr-11 text-center text-sm font-semibold sm:px-12">
        <span className="rounded-full bg-white px-2.5 py-0.5 font-extrabold text-[#C23A18]">NEW</span>
        <span>New courses added this month — start learning today</span>
        <Link
          href="/courses"
          className="inline-flex items-center gap-2 rounded-full bg-[#05203E] px-4 py-1.5 text-white transition hover:bg-[#0A2747] hover:text-white"
        >
          Browse courses <ArrowRight className="h-3.5 w-3.5" aria-hidden />
        </Link>
      </div>
      <button
        type="button"
        onClick={close}
        aria-label="Close"
        className="absolute right-2 top-1/2 flex h-8 w-8 -translate-y-1/2 items-center justify-center rounded-full text-white/90 transition hover:bg-white/15 hover:text-white sm:right-4"
      >
        <X className="h-4 w-4" aria-hidden />
      </button>
    </div>
  );
}

const NAV = [
  { href: "/courses", label: "Courses" },
  { href: "/books", label: "E-Books" },
  { href: "/exam-prep", label: "Exam prep" },
  { href: "/diplomas", label: "Diplomas" },
];

/** search box only (no Categories button), in the page's own light / dark colours */
const SEARCH_INPUT =
  "h-[46px] pr-4 border-[var(--lb-line)] bg-[var(--lb-surface)] text-[var(--lb-text)] placeholder:text-[var(--lb-muted)] focus-visible:bg-[var(--lb-surface)] dark:border-[var(--lb-line)] dark:bg-[var(--lb-surface)] dark:text-[var(--lb-text)] dark:placeholder:text-[var(--lb-muted)] dark:focus-visible:bg-[var(--lb-surface)] dark:focus-visible:border-brand-orange/60";

const iconBtn =
  "flex h-[42px] w-[42px] shrink-0 items-center justify-center rounded-full text-[var(--lb-text)] transition-colors hover:bg-[var(--lb-surface2)]";

/** Home page header: logo, search with categories, links, cart, alerts, theme, sign in / get started. */
export function HomeHeader() {
  const { resolvedTheme, setTheme } = useTheme();
  const dark = resolvedTheme === "dark";

  return (
    <header className="sticky top-0 z-50 border-b border-[var(--lb-line)] bg-[var(--lb-header)] backdrop-blur-[14px]">
      <div className="mx-auto flex max-w-[1360px] flex-col gap-3 px-4 py-3 sm:px-6 lg:px-7 xl:flex-row xl:items-center xl:gap-5">
        <div className="flex items-center gap-3 xl:contents">
          <Logo size="md" href="/" className="shrink-0" />

          <div className="hidden min-w-[220px] max-w-[420px] flex-1 md:block xl:flex-[0_1_380px]">
            <SmartSearch variant="header" headerTone="nav" placeholder="Search courses…" inputClassName={SEARCH_INPUT} />
          </div>

          <nav aria-label="Main" className="hidden flex-1 justify-center gap-1 whitespace-nowrap text-[15px] font-semibold xl:flex">
            {NAV.map((l, i) => (
              <Link
                key={l.href}
                href={l.href}
                className={cn(
                  "rounded-full px-3.5 py-2.5 transition-colors",
                  i === 0
                    ? "bg-brand-orange/[0.14] text-[var(--lb-accent-text)] hover:text-[var(--lb-accent-text)]"
                    : "text-[var(--lb-text)] hover:bg-[var(--lb-surface2)] hover:text-[var(--lb-text)]",
                )}
              >
                {l.label}
              </Link>
            ))}
          </nav>

          <div className="ml-auto flex shrink-0 items-center gap-1.5 xl:ml-0">
            <ShoppingCartSheet className="flex h-[42px] w-[42px] items-center justify-center text-[var(--lb-text)] hover:bg-[var(--lb-surface2)] dark:text-[var(--lb-text)] dark:hover:bg-[var(--lb-surface2)] dark:hover:text-[var(--lb-text)]" />
            <Link href="/dashboard/notifications" aria-label="Notifications" className={cn(iconBtn, "relative hidden sm:flex")}>
              <Bell className="h-5 w-5" aria-hidden />
              <span className="absolute right-2.5 top-2 h-2 w-2 rounded-full bg-brand-orange" aria-hidden />
            </Link>
            <button
              type="button"
              onClick={() => setTheme(dark ? "light" : "dark")}
              className={iconBtn}
              aria-label={dark ? "Switch to light mode" : "Switch to dark mode"}
            >
              <Sun className="hidden h-[19px] w-[19px] dark:block" aria-hidden />
              <Moon className="h-[19px] w-[19px] dark:hidden" aria-hidden />
            </button>
            <span className="mx-1.5 hidden h-[26px] w-px bg-[var(--lb-line)] sm:block" aria-hidden />
            <LandingHeaderAuth variant="home" />
            <MobileSiteMenu className="border-[var(--lb-line)] bg-transparent text-[var(--lb-text)] hover:bg-[var(--lb-surface2)] xl:hidden" />
          </div>
        </div>

        <div className="md:hidden">
          <SmartSearch variant="header" headerTone="nav" placeholder="Search courses…" inputClassName={SEARCH_INPUT} />
        </div>
      </div>
    </header>
  );
}
