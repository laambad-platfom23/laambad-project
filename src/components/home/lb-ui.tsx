"use client";

import { useEffect, useRef, useState, type ReactNode } from "react";
import Link from "next/link";
import { ArrowRight } from "lucide-react";
import { cn } from "@/lib/utils";

/**
 * Shared pieces of the home page (Figma "Laambad · Design Guidelines", 2026-12-07).
 * Desktop content is 1024px centred; laptop keeps 32px sides, tablet 24px, phone 16px.
 */
export function Container({ className, children }: { className?: string; children: ReactNode }) {
  return <div className={cn("mx-auto w-full max-w-[1088px] px-4 sm:px-6 lg:px-8", className)}>{children}</div>;
}

/** Small uppercase label above a section title ("OUR IMPACT"). `pill` adds the orange-tint chip with a dot. */
export function Eyebrow({ children, pill, className }: { children: ReactNode; pill?: boolean; className?: string }) {
  if (pill) {
    return (
      <span
        className={cn(
          "inline-flex items-center gap-2 rounded-full bg-lb-orange/[0.14] px-3.5 py-1.5 text-[13px] font-semibold uppercase leading-4 tracking-[0.1em] text-lb-accent",
          className,
        )}
      >
        <span className="h-2 w-2 rounded-full bg-lb-orange" aria-hidden />
        {children}
      </span>
    );
  }
  return (
    <span className={cn("block text-[13px] font-semibold uppercase leading-4 tracking-[0.1em] text-lb-orange", className)}>{children}</span>
  );
}

/** Section title: one key word in orange (design rule "Highlight word"). */
export function SectionTitle({
  before,
  highlight,
  after,
  className,
  as: Tag = "h2",
}: {
  before?: ReactNode;
  highlight: ReactNode;
  after?: ReactNode;
  className?: string;
  as?: "h1" | "h2";
}) {
  return (
    <Tag className={cn("m-0 text-[clamp(1.875rem,1.35rem+2.2vw,3rem)] font-bold leading-[1.15] tracking-[-0.02em] text-lb-ink", className)}>
      {before}
      <span className="text-lb-orange">{highlight}</span>
      {after}
    </Tag>
  );
}

type BtnTone = "orange" | "navy" | "outline" | "ghost";
const BTN: Record<BtnTone, string> = {
  /* text on orange is always navy */
  orange: "bg-lb-orange text-lb-navy shadow-lb-orange hover:bg-[#ff9d1f] hover:text-lb-navy",
  navy: "bg-lb-inverse text-white hover:bg-lb-navy/90 hover:text-white dark:hover:bg-lb-inverse/80",
  outline: "border border-lb-line bg-lb-card text-lb-ink hover:border-lb-ink/40 hover:text-lb-ink",
  ghost: "border border-lb-ink/[0.12] bg-lb-card/75 text-lb-ink backdrop-blur-[6px] hover:border-lb-ink/30 hover:text-lb-ink",
};

/** The home page buttons: orange (main action), navy, outline. Links, with an arrow by default. */
export function LbButton({
  href,
  tone = "orange",
  arrow = true,
  className,
  children,
  external,
}: {
  href: string;
  tone?: BtnTone;
  arrow?: boolean;
  className?: string;
  children: ReactNode;
  external?: boolean;
}) {
  const cls = cn(
    "group inline-flex items-center justify-center gap-2.5 whitespace-nowrap rounded-xl px-[22px] py-3.5 text-[15px] font-semibold leading-5 transition-[background-color,border-color,color,transform,box-shadow] duration-200 hover:-translate-y-px focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-lb-orange/60 focus-visible:ring-offset-2 focus-visible:ring-offset-lb-page",
    BTN[tone],
    className,
  );
  const body = (
    <>
      {children}
      {arrow ? <ArrowRight className="h-[18px] w-[18px] shrink-0 transition-transform group-hover:translate-x-0.5" strokeWidth={2} aria-hidden /> : null}
    </>
  );
  return external ? (
    <a href={href} target="_blank" rel="noopener noreferrer" className={cls}>
      {body}
    </a>
  ) : (
    <Link href={href} className={cls}>
      {body}
    </Link>
  );
}

/** True once the element has scrolled into view (stays true). */
export function useInView<T extends Element>(threshold = 0.18) {
  const ref = useRef<T>(null);
  const [inView, setInView] = useState(false);
  useEffect(() => {
    const el = ref.current;
    if (!el || inView) return;
    if (typeof IntersectionObserver === "undefined") {
      setInView(true);
      return;
    }
    const io = new IntersectionObserver(
      (entries) => {
        if (entries.some((e) => e.isIntersecting)) {
          setInView(true);
          io.disconnect();
        }
      },
      { threshold, rootMargin: "0px 0px -40px 0px" },
    );
    io.observe(el);
    return () => io.disconnect();
  }, [threshold, inView]);
  return { ref, inView };
}

/** Fades and lifts its content in when it scrolls into view. */
export function Reveal({ className, children, delay = 0 }: { className?: string; children: ReactNode; delay?: number }) {
  const { ref, inView } = useInView<HTMLDivElement>();
  return (
    <div ref={ref} className={cn("lb-reveal", inView && "is-in", className)} style={delay ? { transitionDelay: `${delay}ms` } : undefined}>
      {children}
    </div>
  );
}

/** Counts from 0 to `to` once `start` is true (about 1.2 s, eased); honours reduced motion. */
export function useCountUp(to: number, start: boolean, ms = 1200) {
  const [n, setN] = useState(0);
  useEffect(() => {
    if (!start) return;
    if (typeof window !== "undefined" && window.matchMedia?.("(prefers-reduced-motion: reduce)").matches) {
      setN(to);
      return;
    }
    let raf = 0;
    const t0 = performance.now();
    const tick = (t: number) => {
      const p = Math.min(1, (t - t0) / ms);
      setN(Math.round(to * (1 - Math.pow(1 - p, 3))));
      if (p < 1) raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [to, start, ms]);
  return n;
}

/** Initials avatar or photo; falls back to initials when the photo fails. */
export function Face({
  name,
  src,
  className,
  textClassName,
}: {
  name: string;
  src?: string | null;
  className?: string;
  textClassName?: string;
}) {
  const [broken, setBroken] = useState(false);
  const initials =
    name
      .trim()
      .split(/\s+/)
      .filter(Boolean)
      .slice(0, 2)
      .map((w) => w[0]?.toUpperCase())
      .join("") || "L";
  return (
    <span className={cn("flex shrink-0 items-center justify-center overflow-hidden rounded-full bg-lb-navy font-semibold text-lb-orange", className)}>
      {src && !broken ? (
        // eslint-disable-next-line @next/next/no-img-element -- profile photos of unknown size / origin
        <img src={src} alt="" className="h-full w-full object-cover" loading="lazy" referrerPolicy="no-referrer" onError={() => setBroken(true)} />
      ) : (
        <span className={textClassName}>{initials}</span>
      )}
    </span>
  );
}
