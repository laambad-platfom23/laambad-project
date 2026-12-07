"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { ArrowRight } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { cn, getInitials } from "@/lib/utils";
import { useAuthStore } from "@/store/auth-store";
import { authApi } from "@/services/api/auth";
import { defaultDashboardPathForUser } from "@/lib/auth-routing";

type LandingHeaderAuthProps = {
  /** `gold` — on gold promo strip. `navBlue` — strong navy header (light + dark). */
  variant?: "default" | "gold" | "navBlue" | "home" | "lb";
};

/** Log in / Sign up vs profile (avatar + Settings + Log out) on the marketing header */
export function LandingHeaderAuth({ variant = "default" }: LandingHeaderAuthProps) {
  const user = useAuthStore((s) => s.user);
  const logoutStore = useAuthStore((s) => s.logout);
  const setUser = useAuthStore((s) => s.setUser);
  const [authReady, setAuthReady] = useState(false);

  useEffect(() => {
    const token = typeof window !== "undefined" ? localStorage.getItem("access_token") : null;
    if (!token) {
      setAuthReady(true);
      return;
    }
    authApi
      .me()
      .then((res) => setUser(res.data))
      .catch(() => {
        logoutStore();
      })
      .finally(() => setAuthReady(true));
  }, [setUser, logoutStore]);

  const gold = variant === "gold";
  const navBlue = variant === "navBlue";
  /** Laambad Theme header (Figma 2026-12-07): "Login" text + orange "Sign Up", token colours (light / dark) */
  const lb = variant === "lb";
  /** home page header (design 2026-12-05): follows the page's light / dark colours */
  const home = variant === "home" || lb;

  if (!authReady) {
    return (
      <div
        className={cn(
          "h-9 w-[7.25rem] shrink-0 animate-pulse rounded-full",
          gold ? "bg-brand-navy/15" : navBlue ? "bg-white/15" : home ? "bg-lb-muted" : "bg-gray-200/80 dark:bg-gray-800"
        )}
        aria-hidden
      />
    );
  }

  if (user) {
    // logged in: the profile chip goes straight to the user's own dashboard
    const dashboardHref = defaultDashboardPathForUser(user);
    const firstName = user.name?.trim()?.split(/\s+/)[0] || user.username || "Account";
    return (
      <Link
        href={dashboardHref}
        title="Go to my dashboard"
        aria-label="Go to my dashboard"
        className={cn(
          "group inline-flex h-9 shrink-0 items-center gap-2 rounded-full py-1 pl-1 pr-3 text-sm font-semibold transition-colors",
          "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand/60",
          gold && "text-brand-navy hover:bg-brand-navy/10",
          navBlue && "text-white hover:bg-white/15",
          home && "text-lb-ink hover:bg-lb-muted",
          !gold && !navBlue && !home && "text-foreground hover:bg-accent"
        )}
      >
        <Avatar
          className={cn(
            "h-8 w-8 border transition-colors group-hover:border-brand",
            gold && "border-brand-navy/30",
            navBlue && "border-white/35",
            !gold && !navBlue && "border-border"
          )}
        >
          {user.avatar_url ? <AvatarImage src={user.avatar_url} alt="" className="object-cover" /> : null}
          <AvatarFallback
            className={cn(
              "text-xs font-semibold",
              gold ? "bg-brand-navy/15 text-brand-navy" : navBlue ? "bg-white/15 text-white" : "bg-brand-soft text-brand"
            )}
          >
            {getInitials(user.name || "?")}
          </AvatarFallback>
        </Avatar>
        <span className="hidden max-w-[140px] truncate sm:inline">{firstName}</span>
      </Link>
    );
  }

  if (home) {
    return (
      <>
        <Link
          href="/login"
          className="hidden shrink-0 rounded-xl px-4 py-3 text-[15px] font-semibold leading-5 text-lb-ink transition-colors hover:bg-lb-muted hover:text-lb-ink sm:inline-flex"
        >
          Login
        </Link>
        <Link
          href="/register"
          className="hidden shrink-0 items-center whitespace-nowrap rounded-xl bg-lb-orange px-[22px] py-3 text-[15px] font-semibold leading-5 text-lb-navy shadow-[0_6px_14px_rgba(255,143,0,0.25)] transition hover:-translate-y-px hover:bg-[#ff9d1f] hover:text-lb-navy md:inline-flex"
        >
          Sign Up
        </Link>
      </>
    );
  }

  // "Sign in" (white) and "Get started" (orange, opens sign up); on phones sign up is in the menu
  return (
    <>
      <Button
        size="sm"
        className={cn(
          "rounded-full border px-4 font-semibold shadow-sm transition sm:px-5",
          gold && "border-brand-navy bg-brand-navy text-white hover:bg-brand-navy/90",
          navBlue &&
            "border-white bg-white text-brand-navy hover:bg-white/90 dark:border-white dark:bg-white dark:text-brand-navy dark:hover:bg-white/90",
          !gold && !navBlue && "border-brand-navy bg-brand-navy text-white hover:bg-brand-navy/90"
        )}
        asChild
      >
        <Link href="/login">Sign in</Link>
      </Button>
      {/* "Get started" (sign up): the orange call to action; on phones it is in the menu */}
      <Button
        size="sm"
        className={cn(
          "group hidden rounded-full border border-brand-orange bg-brand-orange px-5 font-semibold text-white md:inline-flex",
          "shadow-[0_8px_20px_-8px_rgba(232,74,39,0.75)] transition duration-200 hover:-translate-y-0.5 hover:bg-brand-orange-hover hover:text-white hover:shadow-[0_12px_24px_-8px_rgba(232,74,39,0.85)]",
          "focus-visible:ring-2 focus-visible:ring-brand-orange-light focus-visible:ring-offset-2 focus-visible:ring-offset-brand-navy"
        )}
        asChild
      >
        <Link href="/register">
          Get started
          <ArrowRight className="h-4 w-4 transition-transform duration-200 group-hover:translate-x-0.5" aria-hidden />
        </Link>
      </Button>
    </>
  );
}
