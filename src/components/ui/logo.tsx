"use client";

import Link from "next/link";
import { cn } from "@/lib/utils";
import { LOGO_HORIZONTAL, LOGO_MARK, LOGO_STACKED, type LogoShape } from "./laambad-logo-art";

interface LogoProps {
  size?: "xs" | "sm" | "md" | "lg";
  /** @deprecated the official logo always has its wordmark; kept for call-site compat */
  showText?: boolean;
  className?: string;
  href?: string;
  /**
   * dark = the logo sits on a navy / dark surface (footer, navy panels): white "Laambad" (brand file -02).
   * light = a white card (even in the dark theme): navy "Laambad" (brand file -01).
   * auto = follow the theme.
   * The orange parts (play button, swoosh, "E-Learning Platform") stay orange on both.
   */
  variant?: "auto" | "dark" | "light";
  /** Centre the logo inside its box (default: left, for headers/sidebars). */
  align?: "left" | "center";
  /** horizontal (default) or the stacked logo (mark above the wordmark). */
  layout?: "horizontal" | "stacked";
}

/** Logo height in px (the horizontal logo is ~2.6× as wide). */
const sizes = { xs: 32, sm: 40, md: 50, lg: 62 } as const;

const ORANGE = "#FF8F00";

function LogoSvg({
  art,
  className,
  style,
  title,
}: {
  art: { viewBox: string; shapes: readonly LogoShape[] };
  className?: string;
  style?: React.CSSProperties;
  title?: string;
}) {
  return (
    <svg
      viewBox={art.viewBox}
      className={className}
      style={style}
      role={title ? "img" : undefined}
      aria-label={title}
      aria-hidden={title ? undefined : true}
      focusable="false"
    >
      {art.shapes.map(([tone, d], i) => (
        <path key={i} d={d} fill={tone === 1 ? ORANGE : "currentColor"} />
      ))}
    </svg>
  );
}

/**
 * The official Laambad mark (brand file "Laambad Logo SVG-13"): graduation cap over the "C" with the orange play
 * button and swoosh. Navy parts follow `currentColor`.
 */
export function LaambadMark({ className, style }: { className?: string; style?: React.CSSProperties }) {
  return <LogoSvg art={LOGO_MARK} className={className} style={style} />;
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
  const h = sizes[size];
  return (
    <LaambadMark
      className={cn("shrink-0", onDark ? "text-white" : forceLight ? "text-lb-navy" : "text-lb-navy dark:text-white", className)}
      style={{ height: h, width: h * LOGO_MARK.ratio }}
    />
  );
}

export function Logo({ size = "md", className, href = "/", variant = "auto", align = "left", layout = "horizontal" }: LogoProps) {
  const art = layout === "stacked" ? LOGO_STACKED : LOGO_HORIZONTAL;
  const h = layout === "stacked" ? sizes[size] * 2 : sizes[size];
  const w = Math.round(h * art.ratio);
  const ink = variant === "dark" ? "text-white" : variant === "light" ? "text-lb-navy" : "text-lb-navy dark:text-white";

  // A64: always the official brand-pack logo (an old upload in Site CMS → Site logo no longer replaces it)
  const content = (
    <LogoSvg
      art={art}
      title="Laambad — E-Learning Platform"
      className={cn("block shrink-0", ink, align === "center" && "mx-auto", className)}
      style={{ height: h, width: w }}
    />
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
