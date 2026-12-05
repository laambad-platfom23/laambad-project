"use client";

import { useState } from "react";
import Image from "next/image";
import Link from "next/link";
import { useQuery } from "@tanstack/react-query";
import { Flame, Mail, MapPin, Phone } from "lucide-react";
import apiClient from "@/services/api/client";
import { getInitials } from "@/lib/utils";
import { useSiteSettings } from "@/hooks/use-site-settings";
import { resolvePartners, resolveTeamMembers } from "@/lib/laambad-team";
import { LAAMBAD_CONTACT } from "@/lib/laambad-contact";
import type { PublicBadge } from "@/components/landing/badge-levels";

const eyebrow = "text-[13px] font-bold tracking-[0.05em] text-[var(--lb-accent-text)]";
const h2 = "m-0 text-[clamp(2rem,1.4rem+2vw,2.75rem)] font-bold leading-[1.1]";
const TONES = ["#EC4823", "#2B4566", "#C23A18", "#123A66", "#0E2E52"];

/* ── Streaks ── */

type TopStreak = { rank: number; name: string; avatar_url: string | null; streak: number; best: number; active_today: boolean; badge?: PublicBadge | null };

function Face({ name, src, tone }: { name: string; src: string | null; tone: string }) {
  const [broken, setBroken] = useState(false);
  return (
    <span className="flex h-10 w-10 shrink-0 items-center justify-center overflow-hidden rounded-full font-bold text-white" style={{ background: tone }}>
      {src && !broken ? (
        // eslint-disable-next-line @next/next/no-img-element -- profile photos of unknown size / origin
        <img src={src} alt="" className="h-full w-full object-cover" loading="lazy" referrerPolicy="no-referrer" onError={() => setBroken(true)} />
      ) : (
        getInitials(name)
      )}
    </span>
  );
}

/** The learners with the longest running daily streak (hidden when nobody has one). */
export function HomeStreaks() {
  const { data } = useQuery({
    queryKey: ["public-top-streaks"],
    queryFn: () => apiClient.get<{ data: TopStreak[] }>("/api/public/top-streaks").then((r) => r.data.data),
    staleTime: 5 * 60 * 1000,
  });
  if (!data?.length) return null;
  return (
    <section className="mx-auto max-w-[1240px] px-4 py-12 sm:px-6">
      <div className="flex flex-wrap items-center gap-9 rounded-[26px] border border-[var(--lb-line)] bg-[var(--lb-surface)] p-6 sm:p-9">
        <div className="flex min-w-0 flex-[1_1_360px] flex-col gap-3.5">
          <span className={eyebrow}>LEARNING STREAKS</span>
          <h2 className="m-0 text-[clamp(1.75rem,1.3rem+1.4vw,2.25rem)] font-bold leading-[1.15]">Our most consistent learners</h2>
          <p className="m-0 leading-relaxed text-[var(--lb-muted)]">Watch one lesson a day to keep your streak alive and climb the leaderboard.</p>
          <Link
            href="/leaderboard"
            className="self-start rounded-full bg-brand-orange px-[22px] py-[13px] font-bold text-white transition hover:bg-brand-orange-hover hover:text-white"
          >
            View leaderboard →
          </Link>
        </div>
        <ol className="m-0 flex min-w-0 flex-[1_1_420px] list-none flex-col gap-2.5 p-0">
          {data.slice(0, 5).map((p, i) => (
            <li key={p.rank} className="flex items-center gap-3.5 rounded-2xl bg-[var(--lb-surface2)] px-4 py-3">
              <span className="w-7 font-[family-name:var(--font-jakarta)] font-extrabold text-[var(--lb-muted)]">#{p.rank}</span>
              <Face name={p.name} src={p.avatar_url} tone={TONES[i % TONES.length]} />
              <span className="min-w-0 flex-1 truncate font-semibold">{p.name}</span>
              <span className="flex shrink-0 items-center gap-1.5 font-extrabold text-brand-orange">
                <Flame className="h-[18px] w-[18px] fill-brand-orange" aria-hidden />
                {p.streak} {p.streak === 1 ? "day" : "days"}
              </span>
            </li>
          ))}
        </ol>
      </div>
    </section>
  );
}

/* ── Team ── */

export function HomeTeam() {
  const { data: settings } = useSiteSettings();
  const team = resolveTeamMembers(settings);
  return (
    <section id="team" className="mx-auto max-w-[1240px] scroll-mt-24 px-4 py-12 sm:px-6">
      <div className="mb-9 text-center">
        <span className={eyebrow}>OUR TEAM</span>
        <h2 className={`${h2} mt-2`}>Instructors &amp; leaders</h2>
      </div>
      <div className="grid grid-cols-[repeat(auto-fit,minmax(240px,1fr))] gap-5">
        {team.map((m, i) => {
          const src = settings?.[m.imageKey]?.trim() || m.imageFallback?.trim() || "";
          return (
            <article key={m.id} className="overflow-hidden rounded-[22px] border border-[var(--lb-line)] bg-[var(--lb-surface)]">
              <div className="relative flex aspect-[1/0.85] items-center justify-center" style={{ background: TONES[(i + 3) % TONES.length] }}>
                {src ? (
                  <Image
                    src={src}
                    alt={m.name}
                    fill
                    sizes="(max-width: 640px) 90vw, (max-width: 1024px) 45vw, 22vw"
                    className="object-cover object-top"
                    unoptimized={src.startsWith("http")}
                  />
                ) : (
                  <span className="text-5xl font-extrabold text-white/90">{m.initials}</span>
                )}
              </div>
              <div className="flex flex-col gap-1.5 p-[18px]">
                <h3 className="m-0 text-[19px] font-bold">{m.name}</h3>
                <span className="text-sm font-semibold text-[var(--lb-accent-text)]">{m.title}</span>
                <span className="line-clamp-3 text-[13px] leading-relaxed text-[var(--lb-muted)]">{m.bio}</span>
              </div>
            </article>
          );
        })}
      </div>
    </section>
  );
}

/* ── Teach with Laambad ── */

export function HomeInstructorCta() {
  return (
    <section id="instructor" className="mx-auto max-w-[1240px] px-4 pb-[72px] pt-6 sm:px-6">
      <div className="relative flex flex-wrap items-center justify-between gap-7 overflow-hidden rounded-[28px] bg-brand-orange p-8 text-white sm:p-14">
        <div className="pointer-events-none absolute -right-[120px] -top-[120px] h-[360px] w-[360px] rounded-full border-[40px] border-white/10" aria-hidden />
        <div className="relative min-w-0 flex-[1_1_440px]">
          <h2 className="m-0 mb-3 text-[clamp(2rem,1.5rem+1.6vw,2.625rem)] font-bold leading-[1.1]">Teach with Laambad</h2>
          <p className="m-0 text-lg leading-relaxed text-[#FFF1EC]">
            Publish your course, reach students across the Somali-speaking world and earn from what you teach.
          </p>
        </div>
        <Link
          href="/instructor/apply"
          className="relative rounded-full bg-[#05203E] px-[30px] py-[18px] text-[17px] font-bold text-white transition hover:bg-[#0A2747] hover:text-white"
        >
          Start Teaching Today
        </Link>
      </div>
    </section>
  );
}

/* ── Partners ── */

export function HomePartners() {
  const { data: settings } = useSiteSettings();
  const partners = resolvePartners(settings);
  return (
    <section id="partners" className="mx-auto max-w-[1240px] scroll-mt-24 px-4 pb-6 pt-12 sm:px-6">
      <p className="m-0 mb-[22px] text-center font-semibold text-[var(--lb-muted)]">Organizations we work with</p>
      <div className="flex flex-wrap justify-center gap-3">
        {partners.map((p) => {
          const src = settings?.[p.imageKey]?.trim() || "";
          return (
            <span
              key={p.id}
              title={p.name}
              className="flex h-[54px] items-center rounded-[14px] border border-[var(--lb-line)] bg-[var(--lb-surface)] px-[22px] font-[family-name:var(--font-jakarta)] text-base font-bold text-[var(--lb-muted)]"
            >
              {src ? (
                <span className="relative block h-8 w-28">
                  <Image src={src} alt={p.name} fill sizes="112px" className="object-contain" unoptimized={src.startsWith("http")} />
                </span>
              ) : (
                p.name
              )}
            </span>
          );
        })}
      </div>
    </section>
  );
}

/* ── About + contact ── */

export function HomeAboutContact() {
  const rows = [
    { icon: Phone, label: "Phone · 24/7", value: LAAMBAD_CONTACT.phonesDisplay, href: `tel:${LAAMBAD_CONTACT.phonePrimaryTel}` },
    { icon: Mail, label: "Email", value: LAAMBAD_CONTACT.email, href: `mailto:${LAAMBAD_CONTACT.email}` },
    { icon: MapPin, label: "Location", value: LAAMBAD_CONTACT.address, href: null },
  ];
  return (
    <section id="about" className="mx-auto flex max-w-[1240px] scroll-mt-24 flex-wrap items-stretch gap-10 px-4 py-[72px] sm:px-6">
      <div className="flex min-w-0 flex-[1_1_480px] flex-col justify-center gap-4">
        <span className={eyebrow}>ABOUT LAAMBAD</span>
        <h2 className={h2}>Digital skills training for the future</h2>
        <p className="m-0 text-[17px] leading-[1.7] text-[var(--lb-muted)]">
          Job-ready skills, a quality curriculum and a recognized certificate — so you can freelance or grow in your professional work.
        </p>
        <Link
          href="/about"
          className="self-start rounded-full border-2 border-[var(--lb-text)] px-6 py-[13px] font-bold text-[var(--lb-text)] transition hover:bg-[var(--lb-text)] hover:text-[var(--lb-bg)]"
        >
          About Us
        </Link>
      </div>
      <div className="flex min-w-0 flex-[1_1_380px] flex-col gap-[18px] rounded-3xl border border-[var(--lb-line)] bg-[var(--lb-surface)] p-7">
        <h3 className="m-0 text-[22px] font-bold">Contact us</h3>
        {rows.map(({ icon: Icon, label, value, href }) => {
          const body = (
            <>
              <span className="flex h-[42px] w-[42px] shrink-0 items-center justify-center rounded-xl bg-brand-orange/[0.14] text-brand-orange">
                <Icon className="h-5 w-5" aria-hidden />
              </span>
              <span className="min-w-0">
                <span className="block text-[13px] text-[var(--lb-muted)]">{label}</span>
                <span className="block break-words font-bold">{value}</span>
              </span>
            </>
          );
          return href ? (
            <a key={label} href={href} className="flex items-center gap-3.5 text-[var(--lb-text)] hover:text-brand-orange">
              {body}
            </a>
          ) : (
            <div key={label} className="flex items-center gap-3.5">
              {body}
            </div>
          );
        })}
      </div>
    </section>
  );
}

/* ── FAQ (the questions written on Dashboard → FAQ) ── */

type Faq = { id: string; question: string; answer: string; category: string };

export function HomeFaq() {
  const { data } = useQuery({
    queryKey: ["public-faqs"],
    queryFn: () => apiClient.get<{ data: Faq[] }>("/api/faqs").then((r) => r.data.data),
    staleTime: 5 * 60 * 1000,
  });
  const [open, setOpen] = useState(0);
  const list = (data ?? []).slice(0, 5);
  if (!list.length) return null;
  return (
    <section className="mx-auto max-w-[860px] px-4 pb-24 pt-6 sm:px-6">
      <div className="mb-8 text-center">
        <span className={eyebrow}>FAQ</span>
        <h2 className={`${h2} mt-2`}>Questions, answered</h2>
      </div>
      <div className="flex flex-col gap-3">
        {list.map((f, i) => {
          const isOpen = open === i;
          return (
            <div key={f.id} className="rounded-[18px] border border-[var(--lb-line)] bg-[var(--lb-surface)]">
              <button
                type="button"
                aria-expanded={isOpen}
                onClick={() => setOpen(isOpen ? -1 : i)}
                className="flex w-full items-center justify-between gap-4 bg-transparent px-[22px] py-5 text-left text-[17px] font-bold text-[var(--lb-text)]"
              >
                {f.question}
                <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-[var(--lb-surface2)] text-xl text-brand-orange" aria-hidden>
                  {isOpen ? "−" : "+"}
                </span>
              </button>
              {isOpen ? <p className="m-0 whitespace-pre-line px-[22px] pb-5 leading-relaxed text-[var(--lb-muted)]">{f.answer}</p> : null}
            </div>
          );
        })}
      </div>
      <div className="mt-6 text-center">
        <Link href="/faq" className="font-bold text-[var(--lb-accent-text)] hover:text-brand-orange">
          All questions →
        </Link>
      </div>
    </section>
  );
}

/* ── Closing banner ── */

export function HomeClosing() {
  return (
    <section className="mx-auto max-w-[1240px] px-4 pb-24 sm:px-6">
      <div className="flex flex-col items-center gap-[22px] rounded-[28px] border border-brand-orange/50 bg-[#05203E] px-6 py-14 text-center text-white sm:px-8 sm:py-16">
        <h2 lang="so" className="m-0 max-w-[760px] text-[clamp(2rem,1.4rem+2.2vw,3rem)] font-bold leading-[1.1]">
          Bilow tababar tayo leh <span className="text-brand-orange">maanta</span>
        </h2>
        <p className="m-0 text-lg text-[#C9D3E0]">Start quality training today.</p>
        <div className="flex flex-wrap justify-center gap-3.5">
          <Link
            href="/register"
            className="rounded-full bg-brand-orange px-[30px] py-[17px] text-[17px] font-bold text-white transition hover:bg-brand-orange-hover hover:text-white"
          >
            Sign Up for Free
          </Link>
          <Link
            href="/login"
            className="rounded-full border-2 border-white px-7 py-[15px] text-[17px] font-bold text-white transition hover:bg-white hover:text-[#05203E]"
          >
            Log In
          </Link>
        </div>
      </div>
    </section>
  );
}
