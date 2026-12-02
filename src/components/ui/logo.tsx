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
   * No background behind the logo: light surfaces get the navy wordmark, dark surfaces the white wordmark —
   * the orange play marks and the orange "E-learning platform" stay orange on both.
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
/** The Laambad logo (CMS upload and the built-in files) is 491 × 167. */
const LOGO_RATIO = 491 / 167;

/** Navy wordmark, orange play marks and tagline — for light surfaces */
const LOGO_FALLBACK = "/images/laambad-logo.png";
/** The same logo for navy / dark surfaces: white wordmark, the orange stays orange (transparent background) */
const LOGO_ON_DARK = "/images/laambad-logo-dark.png";

function useCmsLogoSrc(override?: string): string {
  const { data: settings } = useSiteSettings();
  if (override?.trim()) return override.trim();
  return resolveSiteImage(settings, "logo_image") || LOGO_FALLBACK;
}

/** The Laambad logo in its own colours, without any background. */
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
  /** on a navy / dark surface (sidebar, footer, navy panels): the white-wordmark logo */
  onDark?: boolean;
  /** on a white card even in the dark theme: always the navy-wordmark logo */
  forceLight?: boolean;
}) {
  const s = sizes[size];
  const imageSrc = useCmsLogoSrc(src);
  const width = Math.round(s.h * LOGO_RATIO);
  const img = (source: string, extra?: string) => (
    <Image
      key={`${source}-${extra ?? ""}`}
      src={source}
      alt="Laambad — E-learning platform"
      fill
      className={cn("object-contain", center ? "object-center" : "object-left", extra)}
      priority
      sizes={`${width}px`}
      unoptimized={source.startsWith("http")}
    />
  );

  return (
    <span className={cn("relative inline-block shrink-0 bg-transparent", className)} style={{ width, height: s.h }}>
      {onDark ? img(LOGO_ON_DARK) : forceLight ? img(imageSrc) : [img(imageSrc, "dark:hidden"), img(LOGO_ON_DARK, "hidden dark:block")]}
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
              "font-extrabold tracking-tight text-brand-navy",
              s.title,
              dark && "text-white",
              !dark && !light && "dark:text-white",
            )}
          >
            Laambad
          </span>
          <span
            className={cn(
              "mt-1 font-semibold uppercase tracking-[0.12em] text-brand-orange",
              s.sub,
              dark && "text-brand-orange-bright",
              !dark && !light && "dark:text-brand-orange-bright",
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
