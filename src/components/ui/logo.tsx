"use client";

import Link from "next/link";
import Image from "next/image";
import { cn } from "@/lib/utils";
import { resolveSiteImage, useSiteSettings } from "@/hooks/use-site-settings";

interface LogoProps {
  size?: "xs" | "sm" | "md" | "lg";
  /** Extra text beside the logo mark (usually unused — logo already includes tagline). */
  showText?: boolean;
  className?: string;
  href?: string;
  /**
   * dark = the logo sits on a navy / dark surface (sidebar, site header, footer, navy panels).
   * light = a white card (even in the dark theme).
   * auto = follow the theme.
   * The logo is ALWAYS shown in its own colours (navy wordmark, orange play marks and tagline): on a dark
   * surface it sits on a small white badge instead of being turned white.
   */
  variant?: "auto" | "dark" | "light";
  /** Centre the logo artwork inside its box (default: left, for headers/sidebars). */
  align?: "left" | "center";
}

/** Height of the logo artwork; the width follows the logo's own proportions. */
const sizes = {
  xs: { h: 26, title: "text-xs", sub: "text-[7px]" },
  sm: { h: 34, title: "text-sm", sub: "text-[8.5px]" },
  md: { h: 42, title: "text-lg", sub: "text-[10px]" },
  lg: { h: 54, title: "text-2xl", sub: "text-xs" },
};
/** The Laambad logo (CMS upload and the built-in file) is 491 × 167. */
const LOGO_RATIO = 491 / 167;

const LOGO_FALLBACK = "/images/laambad-logo.png";

function useCmsLogoSrc(override?: string): string {
  const { data: settings } = useSiteSettings();
  if (override?.trim()) return override.trim();
  return resolveSiteImage(settings, "logo_image") || LOGO_FALLBACK;
}

/** White badge behind the logo on dark surfaces, so its navy and orange stay exactly as designed. */
const BADGE = "rounded-xl bg-white px-2.5 py-1.5 shadow-[0_6px_18px_-8px_rgba(0,0,0,0.45)] ring-1 ring-black/5";
const BADGE_IN_DARK_THEME =
  "dark:rounded-xl dark:bg-white dark:px-2.5 dark:py-1.5 dark:shadow-[0_6px_18px_-8px_rgba(0,0,0,0.45)] dark:ring-1 dark:ring-black/5";

/** The Laambad logo in its original colours. */
function LogoIcon({
  size = "md",
  src,
  className,
  onDark = false,
  forceLight = false,
  center = false,
}: {
  size?: "xs" | "sm" | "md" | "lg";
  src?: string;
  center?: boolean;
  className?: string;
  /** on a navy / dark surface (sidebar, footer, navy panels): white badge */
  onDark?: boolean;
  /** on a white card even in the dark theme: no badge */
  forceLight?: boolean;
}) {
  const s = sizes[size];
  const imageSrc = useCmsLogoSrc(src);
  const width = Math.round(s.h * LOGO_RATIO);

  return (
    <span
      className={cn(
        "inline-flex shrink-0 items-center justify-center",
        onDark ? BADGE : !forceLight ? BADGE_IN_DARK_THEME : null,
        className,
      )}
    >
      <span className="relative block" style={{ width, height: s.h }}>
        <Image
          src={imageSrc}
          alt="Laambad — E-learning platform"
          fill
          className={cn("object-contain", center ? "object-center" : "object-left")}
          priority
          sizes={`${width}px`}
          unoptimized={imageSrc.startsWith("http")}
        />
      </span>
    </span>
  );
}

export function Logo({
  size = "md",
  showText = false,
  className,
  href = "/",
  variant = "auto",
  align = "left",
}: LogoProps) {
  const s = sizes[size];
  const dark = variant === "dark";
  const light = variant === "light";
  const logoSrc = useCmsLogoSrc();

  const content = (
    <div className={cn("flex items-center gap-2.5", className)}>
      <LogoIcon size={size} src={logoSrc} onDark={dark} forceLight={light} center={align === "center"} />
      {showText && (
        <span className="flex flex-col leading-none">
          <span
            className={cn(
              "font-extrabold tracking-tight text-[#0B1F3A]",
              s.title,
              dark && "text-white",
              !dark && !light && "dark:text-white",
            )}
          >
            Laambad
          </span>
          <span
            className={cn(
              "mt-1 font-semibold uppercase tracking-[0.12em] text-[#E84A27]",
              s.sub,
              dark && "text-[#FF6B45]",
              !dark && !light && "dark:text-[#FF6B45]",
            )}
          >
            E-learning platform
          </span>
        </span>
      )}
    </div>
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

export { LogoIcon };
