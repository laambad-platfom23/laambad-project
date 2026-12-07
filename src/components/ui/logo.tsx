"use client";

import Link from "next/link";
import Image from "next/image";
import { cn } from "@/lib/utils";
import { resolveSiteImage, useSiteSettings } from "@/hooks/use-site-settings";

interface LogoProps {
  size?: "xs" | "sm" | "md" | "lg";
  /** @deprecated the new logo always has its wordmark; kept for call-site compat */
  showText?: boolean;
  className?: string;
  href?: string;
  /**
   * dark = the logo sits on a navy / dark surface (footer, navy panels): white wordmark.
   * light = a white card (even in the dark theme): navy wordmark.
   * auto = follow the theme.
   * The orange play mark, swoosh and "E-Learning Platform" stay orange on both.
   */
  variant?: "auto" | "dark" | "light";
  /** Centre the logo inside its box (default: left, for headers/sidebars). */
  align?: "left" | "center";
}

/** Height of the mark; the wordmark scales with it. */
const sizes = {
  xs: { h: 26, word: 15, tag: 6.5, gap: 6 },
  sm: { h: 32, word: 18, tag: 7.5, gap: 7 },
  md: { h: 40, word: 22, tag: 9, gap: 8 },
  lg: { h: 52, word: 29, tag: 11.5, gap: 10 },
};

/** Site CMS → Site logo: an uploaded logo replaces the built-in one (leave empty for the Laambad logo). */
function useCmsLogo(override?: string): string {
  const { data: settings } = useSiteSettings();
  if (override?.trim()) return override.trim();
  const v = resolveSiteImage(settings, "logo_image") || "";
  // the old built-in file is not a custom upload
  return v && !v.includes("/images/laambad-logo") ? v : "";
}

/**
 * A60 — the Laambad mark (Figma "LAAMBAD Logo"): graduation cap over an open circle with an orange play button
 * and an orange swoosh. Navy parts follow `currentColor`.
 */
export function LaambadMark({ className, style }: { className?: string; style?: React.CSSProperties }) {
  return (
    <svg viewBox="0 0 48 56" className={className} style={style} fill="none" aria-hidden focusable="false">
      {/* cap */}
      <path d="M11.5 14.6v5.6c3.4 2.3 7.6 3.4 12.5 3.4s9.1-1.1 12.5-3.4v-4.6L24 20.6Z" fill="currentColor" />
      <path d="M24 3.5 45 12 24 20.5 3 12Z" fill="currentColor" />
      <path d="M41.6 13.4v8.2" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" />
      <circle cx="41.6" cy="23.2" r="2" fill="currentColor" />
      {/* open circle */}
      <path d="M35.3 28.6A14 14 0 1 0 31 45.6" stroke="currentColor" strokeWidth="4.4" strokeLinecap="round" />
      {/* play */}
      <path d="M19.6 30.6v9.8a.9.9 0 0 0 1.37.77l7.9-4.9a.9.9 0 0 0 0-1.54l-7.9-4.9a.9.9 0 0 0-1.37.77Z" fill="#FF8F00" />
      {/* swoosh */}
      <path d="M9.5 50.2 33.5 54.6" stroke="#FF8F00" strokeWidth="4.2" strokeLinecap="round" />
    </svg>
  );
}

/** The mark alone (icon size), e.g. on a navy hero card. */
export function LogoIcon({
  size = "md",
  className,
  onDark = false,
  forceLight = false,
}: {
  size?: "xs" | "sm" | "md" | "lg";
  src?: string;
  center?: boolean;
  className?: string;
  onDark?: boolean;
  forceLight?: boolean;
}) {
  const s = sizes[size];
  return (
    <LaambadMark
      className={cn("shrink-0", onDark ? "text-white" : forceLight ? "text-lb-navy" : "text-lb-navy dark:text-white", className)}
      style={{ height: s.h, width: (s.h * 48) / 56 }}
    />
  );
}

export function Logo({ size = "md", className, href = "/", variant = "auto", align = "left" }: LogoProps) {
  const s = sizes[size];
  const custom = useCmsLogo();
  const ink = variant === "dark" ? "text-white" : variant === "light" ? "text-lb-navy" : "text-lb-navy dark:text-white";

  const content = custom ? (
    <span className={cn("relative inline-block shrink-0", className)} style={{ height: s.h, width: Math.round(s.h * 3) }}>
      <Image
        src={custom}
        alt="Laambad — E-learning platform"
        fill
        className={cn("object-contain", align === "center" ? "object-center" : "object-left")}
        priority
        sizes={`${Math.round(s.h * 3)}px`}
        unoptimized={custom.startsWith("http")}
      />
    </span>
  ) : (
    <span className={cn("inline-flex shrink-0 items-center", ink, align === "center" && "justify-center", className)} style={{ gap: s.gap }}>
      <LaambadMark style={{ height: s.h, width: (s.h * 48) / 56 }} className="shrink-0" />
      <span className="flex flex-col justify-center" style={{ lineHeight: 1 }}>
        <span className="font-bold tracking-[-0.02em]" style={{ fontSize: s.word, lineHeight: 1.05 }}>
          Laambad
        </span>
        <span className="font-medium tracking-[0.01em] text-[#FF8F00]" style={{ fontSize: s.tag, marginTop: s.h * 0.06 }}>
          E-Learning Platform
        </span>
      </span>
    </span>
  );

  if (href) {
    return (
      <Link href={href} className="flex shrink-0 items-center" aria-label="Laambad — home page">
        {content}
      </Link>
    );
  }

  return content;
}
