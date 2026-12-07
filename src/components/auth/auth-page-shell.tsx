"use client";

import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import { ThemeToggle } from "@/components/home/lb-header";
import { Logo } from "@/components/ui/logo";
import { cn } from "@/lib/utils";

/**
 * A60 — sign-in / sign-up / password pages in the Laambad Theme: flat page colour (no gradients),
 * "Home" back link and the theme switch on top.
 */
export function AuthPageShell({ children }: { children: React.ReactNode }) {
  return (
    <div className="relative flex min-h-[100dvh] flex-col overflow-hidden bg-lb-subtle text-lb-ink">

      <header className="relative z-20 flex shrink-0 items-center justify-between gap-3 px-4 py-3 sm:px-6">
        <Link
          href="/"
          className="inline-flex h-10 items-center gap-1.5 rounded-xl px-2 text-sm font-semibold text-lb-ink transition hover:bg-lb-card/70"
        >
          <ArrowLeft className="h-4 w-4 shrink-0" aria-hidden />
          Home
        </Link>
        <ThemeToggle />
      </header>

      <main className="relative z-10 flex min-h-0 flex-1 flex-col justify-center px-4 pb-[max(1.5rem,env(safe-area-inset-bottom))] pt-2 sm:px-6 sm:pb-10">
        {children}
      </main>
    </div>
  );
}

/** The white card with the Laambad logo, a title and a line of help (Figma radius 24, media shadow). */
export function AuthCard({
  title,
  subtitle,
  children,
  className,
}: {
  title?: React.ReactNode;
  subtitle?: React.ReactNode;
  children: React.ReactNode;
  className?: string;
}) {
  return (
    <div className={cn("animate-fade-in-up mx-auto w-full max-w-[420px]", className)}>
      <div className="relative overflow-hidden rounded-[24px] border border-lb-line bg-lb-card px-6 pb-8 pt-9 shadow-lb-media sm:px-9 sm:pb-9 sm:pt-10">
        <div className="flex flex-col items-center text-center">
          <Logo size="lg" href="/" align="center" />
          {title ? <h1 className="m-0 mt-6 text-[26px] font-bold leading-8 tracking-[-0.02em] text-lb-ink">{title}</h1> : null}
          {subtitle ? <p className="m-0 mt-1.5 text-sm leading-[22px] text-lb-soft">{subtitle}</p> : null}
        </div>
        <div className="mt-7">{children}</div>
      </div>
    </div>
  );
}

/** Field + button classes shared by the auth forms (Figma: inputs and buttons radius 12). */
export const authField =
  "flex h-12 items-center overflow-hidden rounded-xl border border-lb-line bg-lb-card transition [--autofill-bg:rgb(var(--lb-surface-card))] focus-within:border-lb-orange/70 focus-within:shadow-[0_0_0_3px_rgba(255,143,0,0.18)]";
export const authInput =
  "h-12 flex-1 rounded-none border-0 bg-transparent px-3 text-[15px] text-lb-ink shadow-none placeholder:text-lb-soft focus-visible:ring-0 focus-visible:ring-offset-0";
export const authPrimary =
  "group h-12 w-full rounded-xl border-0 bg-lb-orange text-[15px] font-semibold !text-lb-navy shadow-lb-orange transition hover:bg-lb-orange hover:brightness-105 disabled:opacity-70";
export const authSecondary =
  "h-12 w-full rounded-xl border border-lb-line bg-lb-card text-[14px] font-semibold text-lb-ink hover:border-lb-orange/60 hover:bg-lb-muted hover:text-lb-ink";

/**
 * A65: an auth field with a leading icon and a thin divider (same look as the sign-in form). Pass the input (or a
 * select trigger) styled with `authInput` as the child; `end` adds a trailing button such as show / hide password.
 */
export function AuthIconField({
  icon: Icon,
  end,
  children,
  className,
}: {
  icon: React.ComponentType<{ className?: string; strokeWidth?: number; "aria-hidden"?: boolean }>;
  end?: React.ReactNode;
  children: React.ReactNode;
  className?: string;
}) {
  return (
    <div className={cn(authField, className)}>
      <span className="flex h-full w-11 shrink-0 items-center justify-center text-lb-soft">
        <Icon className="h-[18px] w-[18px]" strokeWidth={2.1} aria-hidden />
      </span>
      <span className="h-5 w-px shrink-0 bg-lb-line" aria-hidden />
      {children}
      {end}
    </div>
  );
}

/** Field label above an auth input. */
export const authLabel = "text-[13.5px] font-semibold text-lb-ink";
