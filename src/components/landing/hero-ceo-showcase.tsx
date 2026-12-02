"use client";

import Image from "next/image";
import { cn } from "@/lib/utils";
import { resolveSiteImage, useSiteSettings } from "@/hooks/use-site-settings";
import { LogoIcon } from "@/components/ui/logo";

/** Hero visual — the Laambad picture in two calm rings (Phase 2: no spinning category chips). */
export function HeroCeoShowcase() {
  const { data: settings } = useSiteSettings();
  const heroSrc = resolveSiteImage(settings, "hero_image");

  return (
    <div className="relative mx-auto flex w-full max-w-md flex-col justify-center self-stretch sm:max-w-lg lg:mx-0 lg:max-w-none">
      <div className="relative mx-auto w-full max-w-[min(100%,520px)] motion-safe:animate-fade-in-up">
        <div className="relative aspect-square w-full">
          {/* Decorative rings */}
          <div
            className={cn(
              "pointer-events-none absolute inset-[5%] rounded-full border border-dashed border-brand-navy/25 dark:border-brand-orange-bright/40",
            )}
            aria-hidden
          />
          <div
            className="pointer-events-none absolute inset-[10%] rounded-full border border-brand-orange/35 dark:border-brand-orange-bright/40"
            aria-hidden
          />

          {/* Center: framed photo / logo */}
          <div
            className={cn(
              "absolute inset-[16%] rounded-full sm:inset-[15%]",
              "p-[3px] sm:p-1",
              "bg-brand-navy dark:bg-brand-orange",
              "shadow-[0_12px_28px_-12px_rgba(11,31,58,0.28)] dark:shadow-[0_12px_28px_-12px_rgba(0,0,0,0.5)]",
              "motion-safe:animate-hero-float",
            )}
          >
            <div
              className={cn(
                "relative h-full w-full overflow-hidden rounded-full",
                "border-[3px] border-white dark:border-brand-navy",
                "ring-1 ring-brand-orange/40 dark:ring-white/25",
              )}
            >
              {heroSrc && !heroSrc.includes("sodemy") && !heroSrc.includes("laambad-logo") ? (
                <>
                  <Image
                    src={heroSrc}
                    alt="Laambad — E-learning platform"
                    fill
                    priority
                    sizes="(max-width: 1024px) 90vw, 44vw"
                    className="object-cover"
                    unoptimized={heroSrc.startsWith("http")}
                  />
                  <div
                    className="pointer-events-none absolute inset-0 rounded-full ring-1 ring-inset ring-black/5"
                    aria-hidden
                  />
                </>
              ) : (
                <div className="flex h-full w-full flex-col items-center justify-center gap-2 bg-brand-navy px-4 dark:bg-brand-navy-deep">
                  <div className="scale-110 sm:scale-125">
                    <LogoIcon size="lg" onDark />
                  </div>
                </div>
              )}
            </div>
          </div>

        </div>
      </div>
    </div>
  );
}
