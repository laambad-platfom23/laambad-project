"use client";

import { useState } from "react";
import Link from "next/link";
import { useQuery } from "@tanstack/react-query";
import { ArrowRight, CalendarDays, Clock, GraduationCap, Users } from "lucide-react";
import apiClient from "@/services/api/client";
import { Skeleton } from "@/components/ui/skeleton";
import { cn } from "@/lib/utils";
import { Container, Eyebrow, Reveal } from "./lb-ui";

/** server/services/hero.ts → publicHomeClasses */
export type HomeClass = {
  slug: string;
  title: string;
  tagline: string | null;
  cover_url: string | null;
  mentor: string | null;
  starts_on: string | null;
  ends_on: string | null;
  duration: string | null;
  seats_left: number | null;
  status: "open" | "closed";
  opens_on: string | null;
};

function day(iso: string | null) {
  if (!iso) return null;
  return new Date(`${iso}T00:00:00Z`).toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric", timeZone: "UTC" });
}

function Cover({ src }: { src: string | null }) {
  const [broken, setBroken] = useState(false);
  if (!src || broken) {
    return (
      <div className="flex h-full w-full items-center justify-center bg-lb-navy">
        <GraduationCap className="h-12 w-12 text-white/25" strokeWidth={1.3} aria-hidden />
      </div>
    );
  }
  return (
    // eslint-disable-next-line @next/next/no-img-element -- class covers come from several hosts
    <img
      src={src}
      alt=""
      loading="lazy"
      referrerPolicy="no-referrer"
      className="h-full w-full object-cover transition-transform duration-500 group-hover:scale-[1.06]"
      onError={() => setBroken(true)}
    />
  );
}

export function ClassCard({ c }: { c: HomeClass }) {
  const open = c.status === "open";
  const href = `/mentorship/${encodeURIComponent(c.slug)}${open ? "?register=1" : ""}`;
  const dates = c.starts_on ? `${day(c.starts_on)}${c.ends_on ? ` – ${day(c.ends_on)}` : ""}` : null;
  return (
    <article className="group flex h-full flex-col gap-4 rounded-[20px] border border-lb-line bg-lb-card px-3 pb-4 pt-3 shadow-lb-landing transition-[border-color,box-shadow,transform] duration-300 hover:-translate-y-1 hover:border-lb-orange/50 hover:shadow-lb-hover">
      <div className="relative aspect-[304/184] overflow-hidden rounded-[14px] bg-lb-muted">
        <Cover src={c.cover_url} />
        <span
          className={cn(
            "absolute left-3 top-3 inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-[12px] font-bold shadow-sm",
            open ? "bg-success text-white" : "bg-lb-card/95 text-lb-ink"
          )}
        >
          <span className={cn("h-1.5 w-1.5 rounded-full", open ? "bg-white" : "bg-lb-soft")} aria-hidden />
          {open ? "Open" : "Closed"}
        </span>
      </div>
      <div className="flex min-w-0 flex-1 flex-col gap-2 px-1">
        <h3 className="m-0 line-clamp-2 text-[18px] font-bold leading-snug text-lb-ink">{c.title}</h3>
        {c.tagline ? <p className="m-0 line-clamp-2 text-[14px] leading-6 text-lb-soft">{c.tagline}</p> : null}
        <ul className="m-0 mt-1 list-none space-y-1.5 p-0 text-[13px] text-lb-soft">
          {c.mentor ? (
            <li className="flex items-center gap-2">
              <GraduationCap className="h-4 w-4 shrink-0 text-lb-orange" aria-hidden /> {c.mentor}
            </li>
          ) : null}
          {dates ? (
            <li className="flex items-center gap-2">
              <CalendarDays className="h-4 w-4 shrink-0 text-lb-orange" aria-hidden /> {dates}
            </li>
          ) : null}
          {c.duration ? (
            <li className="flex items-center gap-2">
              <Clock className="h-4 w-4 shrink-0 text-lb-orange" aria-hidden /> {c.duration}
            </li>
          ) : null}
          {open && c.seats_left != null ? (
            <li className="flex items-center gap-2">
              <Users className="h-4 w-4 shrink-0 text-lb-orange" aria-hidden /> {c.seats_left} {c.seats_left === 1 ? "seat" : "seats"} left
            </li>
          ) : null}
        </ul>
        {!open ? (
          <p className="m-0 mt-1 rounded-[10px] bg-lb-muted px-3 py-2 text-[13px] font-medium text-lb-ink">
            {c.opens_on ? `Registration closed · starts ${day(c.opens_on)}` : "Registration is closed for now"}
          </p>
        ) : null}
      </div>
      <Link
        href={href}
        className={cn(
          "mx-1 mt-auto flex h-11 items-center justify-center gap-2 rounded-[10px] text-sm font-semibold transition-colors",
          open ? "bg-lb-orange text-lb-navy hover:bg-[#ff9d1f]" : "bg-lb-muted text-lb-ink hover:bg-lb-inverse hover:text-white"
        )}
      >
        {open ? "Register now" : "View the class"} <ArrowRight className="h-4 w-4" aria-hidden />
      </Link>
    </article>
  );
}

/** "Mentorship classes": the classes the admin put in the home header, each Open or Closed. Hidden when there are none. */
export function LbMentorship() {
  const { data, isLoading } = useQuery({
    queryKey: ["public-home-classes"],
    queryFn: () => apiClient.get<{ data: HomeClass[] }>("/api/public/home-classes").then((r) => r.data.data ?? []),
    staleTime: 60 * 1000,
  });
  if (!isLoading && !data?.length) return null;

  return (
    <section id="mentorship" className="scroll-mt-24 bg-lb-subtle py-16 sm:py-20 lg:py-[88px]">
      <Container>
        <div className="flex flex-col gap-3.5">
          <Eyebrow>Mentorship</Eyebrow>
          <h2 className="m-0 max-w-[640px] text-[clamp(1.875rem,1.35rem+2.2vw,3rem)] font-bold leading-[1.15] tracking-[-0.02em] text-lb-ink">
            Mentorship <span className="text-lb-orange">classes</span>
          </h2>
          <div className="flex flex-wrap items-end justify-between gap-3">
            <p lang="so" className="m-0 text-[15px] leading-6 text-lb-soft">
              Barnaamijyo uu macallin kula socdo, toddobaad toddobaad.
            </p>
            <Link href="/mentorship" className="inline-flex items-center gap-1.5 text-sm font-semibold text-lb-ink hover:text-lb-orange">
              See all classes <ArrowRight className="h-4 w-4" aria-hidden />
            </Link>
          </div>
        </div>
        <div className="mt-10 grid gap-5 sm:grid-cols-2 lg:grid-cols-3 lg:gap-6">
          {isLoading
            ? Array.from({ length: 3 }).map((_, i) => <Skeleton key={i} className="h-[420px] rounded-[20px]" />)
            : data!.map((c, n) => (
                <Reveal key={c.slug} delay={(n % 3) * 80}>
                  <ClassCard c={c} />
                </Reveal>
              ))}
        </div>
      </Container>
    </section>
  );
}
