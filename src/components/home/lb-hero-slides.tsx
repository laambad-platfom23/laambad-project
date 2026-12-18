"use client";

import { useEffect, useState } from "react";
import Image from "next/image";
import Link from "next/link";
import { ArrowRight, CalendarDays, Clock, Crown, Percent, Trophy, UserRound, Users } from "lucide-react";
import type { HeroSlide } from "@/services/api/hero";
import { cn } from "@/lib/utils";
import { Face } from "./lb-ui";

/**
 * A81 — one slide of the home header. Pictures fill the frame; the other kinds are cards on Laambad navy with
 * the slide's picture (if any) dimmed behind them. No gradients (A64): solid colours and a solid dimmer only.
 */

const external = (href: string) => /^https?:\/\//.test(href);

function SlideLink({ href, className, children, label }: { href: string; className?: string; children: React.ReactNode; label?: string }) {
  return external(href) ? (
    <a href={href} target="_blank" rel="noopener noreferrer" className={className} aria-label={label}>
      {children}
    </a>
  ) : (
    <Link href={href} className={className} aria-label={label}>
      {children}
    </Link>
  );
}

function Picture({ src, alt, priority, moving, dim }: { src: string; alt: string; priority?: boolean; moving?: boolean; dim?: boolean }) {
  return (
    <>
      <Image
        src={src}
        alt={alt}
        fill
        priority={priority}
        sizes="(max-width: 1024px) 100vw, 640px"
        unoptimized={/^https?:\/\//.test(src)}
        className={cn("object-cover transition-transform duration-[6000ms] ease-out", moving ? "scale-[1.04]" : "scale-100")}
      />
      {dim ? <span className="absolute inset-0 bg-lb-navy/80" aria-hidden /> : null}
    </>
  );
}

function Cta({ href, children }: { href: string; children: React.ReactNode }) {
  return (
    <SlideLink
      href={href}
      className="inline-flex h-11 items-center gap-2 rounded-xl bg-lb-orange px-5 text-sm font-bold text-lb-navy shadow-lb-orange transition hover:brightness-105 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/80"
    >
      {children} <ArrowRight className="h-4 w-4" aria-hidden />
    </SlideLink>
  );
}

function Chip({ children, className }: { children: React.ReactNode; className?: string }) {
  return (
    <span className={cn("inline-flex items-center gap-1.5 rounded-full bg-white/[0.12] px-3 py-1 text-[11px] font-bold uppercase tracking-[0.12em] text-white ring-1 ring-white/20", className)}>
      {children}
    </span>
  );
}

/** the inside of a card slide: padded column, room left at the bottom for the dots */
function Card({ image, first, moving, children, alt }: { image: string | null; first?: boolean; moving?: boolean; children: React.ReactNode; alt: string }) {
  return (
    <div className="absolute inset-0 bg-lb-navy text-white">
      {image ? <Picture src={image} alt={alt} priority={first} moving={moving} dim /> : <Dots />}
      <div className="relative flex h-full flex-col justify-center gap-3 px-5 pb-14 pt-6 sm:gap-4 sm:px-9 sm:pb-16 lg:px-12">{children}</div>
    </div>
  );
}

/** a quiet dot pattern for cards without a picture */
function Dots() {
  return (
    <span
      className="absolute inset-0 opacity-[0.14]"
      style={{ backgroundImage: "radial-gradient(rgb(255 255 255) 1px, transparent 1.4px)", backgroundSize: "22px 22px" }}
      aria-hidden
    />
  );
}

const money = (minor: number, currency = "USD") =>
  new Intl.NumberFormat("en-US", { style: "currency", currency, minimumFractionDigits: minor % 100 ? 2 : 0 }).format(minor / 100);

function useLeft(iso: string | null) {
  const [now, setNow] = useState<number | null>(null);
  useEffect(() => {
    if (!iso) return;
    setNow(Date.now());
    const t = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(t);
  }, [iso]);
  if (!iso || now == null) return null;
  const ms = Math.max(0, new Date(iso).getTime() - now);
  const d = Math.floor(ms / 86_400_000);
  const hms = [Math.floor((ms % 86_400_000) / 3_600_000), Math.floor((ms % 3_600_000) / 60_000), Math.floor((ms % 60_000) / 1000)]
    .map((v) => String(v).padStart(2, "0"))
    .join(":");
  return d > 0 ? `${d}d ${hms}` : hms;
}

function DiscountSlide({ s, first, moving }: { s: Extract<HeroSlide, { type: "discount" }>; first?: boolean; moving?: boolean }) {
  const left = useLeft(s.ends_at);
  return (
    <Card image={s.image} first={first} moving={moving} alt={s.title}>
      <div className="flex items-start justify-between gap-4">
        <Chip>
          <Percent className="h-3.5 w-3.5 text-lb-orange" aria-hidden /> Special offer
        </Chip>
        <span className="flex h-[88px] w-[88px] shrink-0 -rotate-6 flex-col items-center justify-center rounded-full bg-lb-orange text-lb-navy shadow-lb-orange ring-4 ring-white/25 sm:h-[112px] sm:w-[112px]">
          <span className="text-[26px] font-black leading-none sm:text-[34px]">{s.badge}</span>
          <span className="mt-0.5 text-[10px] font-extrabold uppercase tracking-[0.16em] sm:text-xs">{s.badge_word}</span>
        </span>
      </div>
      <h2 className="m-0 line-clamp-2 max-w-[460px] text-[22px] font-extrabold leading-tight tracking-[-0.01em] sm:text-[30px] lg:text-[34px]">{s.title}</h2>
      {s.text ? <p className="m-0 line-clamp-2 max-w-[460px] text-sm leading-6 text-white/80 sm:text-[15px]">{s.text}</p> : null}
      {s.new_price != null && s.old_price != null ? (
        <p className="m-0 flex items-baseline gap-3">
          <span className="text-[26px] font-extrabold leading-none text-lb-orange sm:text-[30px]">{s.new_price === 0 ? "Free" : money(s.new_price, s.currency ?? "USD")}</span>
          <span className="text-base font-semibold text-white/60 line-through">{money(s.old_price, s.currency ?? "USD")}</span>
        </p>
      ) : null}
      <div className="flex flex-wrap items-center gap-3">
        <Cta href={s.link}>{s.cta}</Cta>
        {left ? (
          <span className="inline-flex items-center gap-1.5 rounded-xl bg-white/[0.12] px-3 py-2.5 font-mono text-sm font-bold tabular-nums ring-1 ring-white/20" aria-label="Time left">
            <Clock className="h-4 w-4 text-lb-orange" aria-hidden /> {left}
          </span>
        ) : null}
      </div>
    </Card>
  );
}

function RegistrationSlide({ s, first, moving }: { s: Extract<HeroSlide, { type: "registration" }>; first?: boolean; moving?: boolean }) {
  const date = s.starts_on ? new Date(`${s.starts_on}T00:00:00Z`).toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric", timeZone: "UTC" }) : null;
  const facts = [
    date ? { icon: CalendarDays, text: `Starts ${date}` } : null,
    s.duration ? { icon: Clock, text: s.duration } : null,
    s.open && s.seats_left != null ? { icon: Users, text: `${s.seats_left} seat${s.seats_left === 1 ? "" : "s"} left` } : null,
    s.mentor ? { icon: UserRound, text: s.mentor } : null,
  ].filter(Boolean) as { icon: typeof Clock; text: string }[];
  return (
    <Card image={s.image} first={first} moving={moving} alt={s.title}>
      {s.open === false ? (
        <Chip className="self-start">
          <span className="inline-flex h-2 w-2 rounded-full bg-white/50" />
          {s.opens_on ? `Registration closed · starts ${new Date(`${s.opens_on}T00:00:00Z`).toLocaleDateString("en-GB", { day: "numeric", month: "short", timeZone: "UTC" })}` : "Registration closed"}
        </Chip>
      ) : (
        <Chip className="self-start">
          <span className="relative flex h-2 w-2">
            <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-lb-success opacity-75" />
            <span className="relative inline-flex h-2 w-2 rounded-full bg-lb-success" />
          </span>
          Registration open
        </Chip>
      )}
      <h2 className="m-0 line-clamp-2 max-w-[480px] text-[22px] font-extrabold leading-tight tracking-[-0.01em] sm:text-[30px] lg:text-[34px]">{s.title}</h2>
      {s.text ? <p className="m-0 line-clamp-2 max-w-[480px] text-sm leading-6 text-white/80 sm:text-[15px]">{s.text}</p> : null}
      {facts.length ? (
        <ul className="m-0 flex list-none flex-wrap gap-2 p-0">
          {facts.map(({ icon: Icon, text }) => (
            <li key={text} className="inline-flex max-w-full items-center gap-1.5 rounded-lg bg-white/[0.1] px-2.5 py-1.5 text-xs font-semibold text-white/90 sm:text-[13px]">
              <Icon className="h-3.5 w-3.5 shrink-0 text-lb-orange" aria-hidden />
              <span className="truncate">{text}</span>
            </li>
          ))}
        </ul>
      ) : null}
      <div>
        <Cta href={s.link}>{s.cta}</Cta>
      </div>
    </Card>
  );
}

const PLACE = ["ring-[#F5B301]", "ring-[#A7B1BE]", "ring-[#CD7F32]"];

function LeaderboardSlide({ s }: { s: Extract<HeroSlide, { type: "leaderboard" }> }) {
  const [winner, ...rest] = s.top;
  return (
    <Card image={null} alt={s.title}>
      <Chip className="self-start">
        <Trophy className="h-3.5 w-3.5 text-[#F5B301]" aria-hidden /> Leaderboard · {s.period === "week" ? "this week" : "this month"}
      </Chip>
      <h2 className="m-0 text-[22px] font-extrabold leading-tight tracking-[-0.01em] sm:text-[30px] lg:text-[34px]">{s.title}</h2>
      <div className="flex items-center gap-4 sm:gap-5">
        <span className="relative shrink-0">
          <Crown className="absolute -top-5 left-1/2 h-6 w-6 -translate-x-1/2 text-[#F5B301] sm:-top-6 sm:h-7 sm:w-7" aria-hidden />
          <Face name={winner.name} src={winner.avatar_url} className="h-[72px] w-[72px] ring-4 ring-[#F5B301] ring-offset-2 ring-offset-lb-navy sm:h-[92px] sm:w-[92px]" textClassName="text-2xl" />
        </span>
        <span className="min-w-0">
          <b className="block truncate text-lg font-extrabold sm:text-2xl">{winner.name}</b>
          <span className="mt-1 block text-sm text-white/75">
            <b className="text-[22px] font-extrabold tabular-nums text-lb-orange sm:text-[26px]">{winner.points.toLocaleString("en-US")}</b> points
          </span>
        </span>
      </div>
      {rest.length ? (
        <ul className="m-0 flex list-none flex-wrap gap-2 p-0">
          {rest.map((r, n) => (
            <li key={`${n}-${r.rank}-${r.name}`} className="inline-flex min-w-0 items-center gap-2 rounded-xl bg-white/[0.1] py-1.5 pl-1.5 pr-3">
              <Face name={r.name} src={r.avatar_url} className={cn("h-8 w-8 ring-2", PLACE[n + 1])} textClassName="text-xs" />
              <span className="truncate text-[13px] font-semibold">
                {r.rank}. {r.name}
              </span>
              <span className="text-xs tabular-nums text-white/70">{r.points.toLocaleString("en-US")}</span>
            </li>
          ))}
        </ul>
      ) : null}
      {s.text ? <p className="m-0 hidden max-w-[460px] text-sm leading-6 text-white/75 sm:block">{s.text}</p> : null}
      <div>
        <Cta href="/leaderboard">See the leaderboard</Cta>
      </div>
    </Card>
  );
}

function ImageSlide({ s, first, moving }: { s: Extract<HeroSlide, { type: "image" }>; first?: boolean; moving?: boolean }) {
  const caption = s.title || s.text;
  const body = (
    <>
      <Picture src={s.src} alt={s.title || "Learning at Laambad"} priority={first} moving={moving} />
      {caption ? (
        <span className="absolute inset-x-4 bottom-14 rounded-2xl bg-lb-navy/75 px-4 py-3 text-white backdrop-blur-sm sm:inset-x-6 sm:bottom-16 sm:max-w-[460px]">
          {s.title ? <b className="block text-base font-bold leading-6 sm:text-lg">{s.title}</b> : null}
          {s.text ? <span className="block text-[13px] leading-5 text-white/80 sm:text-sm">{s.text}</span> : null}
        </span>
      ) : null}
    </>
  );
  return s.link ? (
    <SlideLink href={s.link} className="absolute inset-0 block" label={s.title || "Open"}>
      {body}
    </SlideLink>
  ) : (
    <div className="absolute inset-0">{body}</div>
  );
}

export function HeroSlideView({ slide, first, moving }: { slide: HeroSlide; first?: boolean; active?: boolean; moving?: boolean }) {
  if (slide.type === "discount") return <DiscountSlide s={slide} first={first} moving={moving} />;
  if (slide.type === "registration") return <RegistrationSlide s={slide} first={first} moving={moving} />;
  if (slide.type === "leaderboard") return <LeaderboardSlide s={slide} />;
  return <ImageSlide s={slide} first={first} moving={moving} />;
}
