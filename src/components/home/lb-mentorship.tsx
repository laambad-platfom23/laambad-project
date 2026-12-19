"use client";

/**
 * Home page "Mentorship classes": the main class shown large (its weekly path, the mentor, the dates) and the
 * other classes beside it, each Open or Closed. A learner applies right here (the same pop-up as the class page);
 * the team approves the request, and the class's courses then open week by week.
 */
import { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useQuery } from "@tanstack/react-query";
import {
  ArrowRight,
  BadgeCheck,
  BookOpen,
  CalendarDays,
  Clock,
  ClipboardList,
  GraduationCap,
  Loader2,
  Lock,
  Sparkles,
  Users,
} from "lucide-react";
import apiClient from "@/services/api/client";
import { mentorshipApi, type MentorshipPublic } from "@/services/api/mentorship";
import { useAuthStore } from "@/store/auth-store";
import { Skeleton } from "@/components/ui/skeleton";
import { MentorshipRegisterDialog } from "@/components/programs/mentorship-register";
import { MentorshipAction } from "@/components/programs/mentorship-page";
import { cn } from "@/lib/utils";
import { Container, Eyebrow, Face, Reveal } from "./lb-ui";

/** server/services/hero.ts → publicClassList / publicHomeClasses */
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

/** "24 Dec", with the year only when it is not this year */
function shortDay(iso: string | null) {
  if (!iso) return null;
  const d = new Date(`${iso}T00:00:00Z`);
  const sameYear = d.getUTCFullYear() === new Date().getUTCFullYear();
  return d.toLocaleDateString("en-GB", { day: "numeric", month: "short", ...(sameYear ? {} : { year: "numeric" }), timeZone: "UTC" });
}

function Cover({ src, className }: { src: string | null; className?: string }) {
  const [broken, setBroken] = useState(false);
  if (!src || broken) {
    return (
      <div className={cn("flex h-full w-full items-center justify-center bg-lb-navy", className)}>
        <GraduationCap className="h-14 w-14 text-white/25" strokeWidth={1.3} aria-hidden />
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
      className={cn("h-full w-full object-cover transition-transform duration-500 group-hover:scale-[1.04]", className)}
      onError={() => setBroken(true)}
    />
  );
}

function StatusBadge({ open, className }: { open: boolean; className?: string }) {
  return (
    <span
      className={cn(
        "inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-[12px] font-bold shadow-sm",
        open ? "bg-success text-white" : "bg-lb-card/95 text-lb-ink",
        className
      )}
    >
      <span className={cn("h-1.5 w-1.5 rounded-full", open ? "bg-white" : "bg-lb-soft")} aria-hidden />
      {open ? "Open" : "Closed"}
    </span>
  );
}

export function ClassCard({ c, onApply, applying }: { c: HomeClass; onApply?: () => void; applying?: boolean }) {
  const open = c.status === "open";
  const page = `/mentorship/${encodeURIComponent(c.slug)}`;
  const dates = c.starts_on ? `${day(c.starts_on)}${c.ends_on ? ` – ${day(c.ends_on)}` : ""}` : null;
  return (
    <article className="group flex h-full flex-col gap-4 rounded-[20px] border border-lb-line bg-lb-card px-3 pb-4 pt-3 shadow-lb-landing transition-[border-color,box-shadow,transform] duration-300 hover:-translate-y-1 hover:border-lb-orange/50 hover:shadow-lb-hover">
      <Link href={page} className="relative block aspect-[304/184] overflow-hidden rounded-[14px] bg-lb-muted" tabIndex={-1} aria-hidden>
        <Cover src={c.cover_url} />
        <StatusBadge open={open} className="absolute left-3 top-3" />
      </Link>
      <div className="flex min-w-0 flex-1 flex-col gap-2 px-1">
        <h3 className="m-0 line-clamp-2 text-[18px] font-bold leading-snug text-lb-ink">
          <Link href={page} className="hover:text-lb-orange">
            {c.title}
          </Link>
        </h3>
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
      {open && onApply ? (
        <div className="mx-1 mt-auto grid grid-cols-[1fr_auto] gap-2">
          <button
            type="button"
            onClick={onApply}
            disabled={applying}
            className="flex h-11 items-center justify-center gap-2 rounded-[10px] bg-lb-orange text-sm font-semibold text-lb-navy transition-colors hover:bg-[#ff9d1f] disabled:opacity-70"
          >
            {applying ? <Loader2 className="h-4 w-4 animate-spin" aria-hidden /> : null} Register now
          </button>
          <Link href={page} className="flex h-11 items-center justify-center rounded-[10px] bg-lb-muted px-4 text-sm font-semibold text-lb-ink transition-colors hover:bg-lb-inverse hover:text-white">
            Details
          </Link>
        </div>
      ) : (
        <Link
          href={`${page}${open ? "?register=1" : ""}`}
          className={cn(
            "mx-1 mt-auto flex h-11 items-center justify-center gap-2 rounded-[10px] text-sm font-semibold transition-colors",
            open ? "bg-lb-orange text-lb-navy hover:bg-[#ff9d1f]" : "bg-lb-muted text-lb-ink hover:bg-lb-inverse hover:text-white"
          )}
        >
          {open ? "Register now" : "View the class"} <ArrowRight className="h-4 w-4" aria-hidden />
        </Link>
      )}
    </article>
  );
}

/** apply → approved → the courses open: how a mentorship class works, in three steps */
const STEPS = [
  { icon: ClipboardList, title: "Apply", so: "Codso", text: "Fill in the short form with your WhatsApp number." },
  { icon: BadgeCheck, title: "Get approved", so: "Admin-ka ayaa ansixiya", text: "The team reviews your request and adds you to the class." },
  { icon: BookOpen, title: "Start the courses", so: "Hel course-yada", text: "The class courses open for you, week by week." },
];

function Steps() {
  return (
    <ol className="m-0 grid list-none gap-3 p-0 sm:grid-cols-3">
      {STEPS.map((s, n) => (
        <li key={s.title} className="relative flex items-start gap-3 rounded-[18px] border border-lb-line bg-lb-card p-4 shadow-lb-landing">
          <span className="relative flex h-11 w-11 shrink-0 items-center justify-center rounded-[14px] bg-lb-orange/[0.14] text-lb-orange">
            <s.icon className="h-5 w-5" aria-hidden />
            <span className="absolute -right-1.5 -top-1.5 flex h-5 w-5 items-center justify-center rounded-full bg-lb-navy text-[11px] font-bold text-white dark:bg-lb-orange dark:text-lb-navy">
              {n + 1}
            </span>
          </span>
          <span className="min-w-0">
            <b className="block text-[15px] font-bold text-lb-ink">{s.title}</b>
            <span lang="so" className="block text-[12px] font-semibold uppercase tracking-[0.06em] text-lb-orange">
              {s.so}
            </span>
            <span className="mt-1 block text-[13px] leading-5 text-lb-soft">{s.text}</span>
          </span>
        </li>
      ))}
    </ol>
  );
}

function stepLabel(c: MentorshipPublic["path"][number], n: number) {
  if (c.week) return `Week ${c.week}`;
  if (c.month) return `Month ${c.month}`;
  return `Course ${n + 1}`;
}

/** the main class, large: cover + mentor, the facts, the first courses of its path, and Apply */
function FeaturedClass({ c, p, onApply }: { c: HomeClass; p: MentorshipPublic | undefined; onApply: () => void }) {
  const open = c.status === "open";
  const page = `/mentorship/${encodeURIComponent(c.slug)}`;
  const length = p?.weeks ? `${p.weeks} weeks` : c.duration;
  const path = p?.path ?? [];
  const facts = [
    { icon: CalendarDays, label: "Starts", value: shortDay(c.starts_on) ?? "Flexible" },
    length ? { icon: Clock, label: "Length", value: length } : null,
    path.length ? { icon: BookOpen, label: "Courses", value: `${path.length} ${path.length === 1 ? "course" : "courses"}` } : null,
    open && c.seats_left != null ? { icon: Users, label: "Seats", value: `${c.seats_left} left` } : null,
  ].filter(Boolean) as { icon: typeof Clock; label: string; value: string }[];

  return (
    <article className="group grid overflow-hidden rounded-[28px] border border-lb-line bg-lb-card shadow-lb-landing lg:grid-cols-[minmax(0,1fr)_minmax(0,1.1fr)]">
      <div className="relative min-h-[230px] overflow-hidden bg-lb-navy sm:min-h-[300px]">
        <Cover src={c.cover_url} className="absolute inset-0" />
        <div className="absolute inset-0 bg-gradient-to-t from-lb-navy/90 via-lb-navy/20 to-transparent" aria-hidden />
        <div className="absolute left-4 top-4 flex flex-wrap gap-2">
          <StatusBadge open={open} />
          <span className="inline-flex items-center gap-1.5 rounded-full bg-lb-orange px-3 py-1 text-[12px] font-bold text-lb-navy shadow-sm">
            <Sparkles className="h-3.5 w-3.5" aria-hidden /> Featured class
          </span>
        </div>
        {p?.mentor || c.mentor ? (
          <div className="absolute inset-x-4 bottom-4 flex items-center gap-3 text-white">
            <Face name={p?.mentor.name ?? c.mentor ?? ""} src={p?.mentor.avatar_url ?? null} className="h-11 w-11 ring-2 ring-white/80" textClassName="text-sm" />
            <span className="min-w-0">
              <span className="block text-[11px] font-semibold uppercase tracking-[0.1em] text-white/70">Your mentor</span>
              <b className="block truncate text-[15px] font-bold">{p?.mentor.name ?? c.mentor}</b>
            </span>
          </div>
        ) : null}
      </div>

      <div className="flex min-w-0 flex-col gap-5 p-5 sm:p-7 lg:p-8">
        <div className="flex flex-col gap-2">
          <h3 className="m-0 text-[24px] font-extrabold leading-tight tracking-[-0.01em] text-lb-ink sm:text-[28px]">
            <Link href={page} className="hover:text-lb-orange">
              {c.title}
            </Link>
          </h3>
          {c.tagline ? <p className="m-0 text-[15px] leading-6 text-lb-soft">{c.tagline}</p> : null}
        </div>

        {facts.length ? (
          <dl className="m-0 grid grid-cols-2 gap-3 sm:grid-cols-4 lg:grid-cols-2 xl:grid-cols-4">
            {facts.map(({ icon: Icon, label, value }) => (
              <div key={label} className="min-w-0 rounded-[14px] bg-lb-muted px-3 py-2.5">
                <dt className="flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-[0.08em] text-lb-soft">
                  <Icon className="h-3.5 w-3.5 text-lb-orange" aria-hidden /> {label}
                </dt>
                <dd className="m-0 mt-0.5 text-[14px] font-bold leading-snug text-lb-ink">{value}</dd>
              </div>
            ))}
          </dl>
        ) : null}

        {p === undefined ? (
          <Skeleton className="h-28 rounded-[14px]" />
        ) : path.length ? (
          <div>
            <p className="m-0 mb-2 text-[13px] font-bold text-lb-ink">What you will study</p>
            <ol className="m-0 list-none space-y-1.5 p-0">
              {path.slice(0, 4).map((s, n) => (
                <li key={`${s.slug}-${n}`} className="flex items-center gap-3 rounded-[12px] border border-lb-line px-3 py-2">
                  <span className="w-[68px] shrink-0 text-[12px] font-bold text-lb-orange">{stepLabel(s, n)}</span>
                  <span className="min-w-0 flex-1 truncate text-[14px] font-medium text-lb-ink">{s.title}</span>
                  {n > 0 ? <Lock className="h-3.5 w-3.5 shrink-0 text-lb-soft" aria-label="Opens later" /> : null}
                </li>
              ))}
            </ol>
            {path.length > 4 ? <p className="m-0 mt-1.5 text-[12px] text-lb-soft">+ {path.length - 4} more</p> : null}
          </div>
        ) : null}

        <p className="m-0 flex items-start gap-2 text-[13px] leading-5 text-lb-soft">
          <BadgeCheck className="mt-0.5 h-4 w-4 shrink-0 text-success" aria-hidden />
          {p?.approval === "auto"
            ? "You join the class as soon as you register."
            : "The team reviews every request. Once you are approved, the class and its courses open in your dashboard."}
        </p>

        <div className="mt-auto flex flex-col gap-2 sm:flex-row sm:items-center">
          {p ? (
            <MentorshipAction p={p} onRegister={onApply} />
          ) : (
            <Skeleton className="h-12 w-full rounded-xl sm:w-48" />
          )}
          <Link href={page} className="inline-flex h-12 items-center justify-center gap-1.5 rounded-xl px-5 text-[15px] font-semibold text-lb-ink hover:text-lb-orange">
            View details <ArrowRight className="h-4 w-4" aria-hidden />
          </Link>
        </div>
      </div>
    </article>
  );
}

/** "Mentorship classes" on the home page. Hidden when there is no class. */
export function LbMentorship() {
  const user = useAuthStore((s) => s.user);
  const router = useRouter();
  const { data, isLoading } = useQuery({
    queryKey: ["public-mentorship-classes"],
    queryFn: () => apiClient.get<{ data: HomeClass[] }>("/api/public/mentorship").then((r) => r.data.data ?? []),
    staleTime: 60 * 1000,
  });
  const list = data ?? [];
  const [main, ...rest] = list;
  const others = rest.slice(0, 3);

  // the main class in full (its path, the mentor, and the visitor's own registration)
  const featured = useQuery({
    queryKey: ["mentorship", main?.slug ?? "", user?.id ?? ""],
    queryFn: () => mentorshipApi.get(main!.slug),
    enabled: !!main,
  });

  // Apply: the class is loaded, then the registration pop-up opens here
  const [applySlug, setApplySlug] = useState<string | null>(null);
  const applying = useQuery({
    queryKey: ["mentorship", applySlug ?? "", user?.id ?? ""],
    queryFn: () => mentorshipApi.get(applySlug!),
    enabled: !!applySlug,
  });
  // already registered (waiting or in): the class page shows where they stand
  const already = !!applying.data?.mine;
  useEffect(() => {
    if (applySlug && already) {
      setApplySlug(null);
      router.push(`/mentorship/${encodeURIComponent(applySlug)}`);
    }
  }, [applySlug, already, router]);

  if (!isLoading && !list.length) return null;

  return (
    <section id="mentorship" className="scroll-mt-24 bg-lb-subtle py-16 sm:py-20 lg:py-[88px]">
      <Container>
        <div className="flex flex-col gap-3.5">
          <Eyebrow>Mentorship</Eyebrow>
          <div className="flex flex-wrap items-end justify-between gap-4">
            <div className="flex max-w-[640px] flex-col gap-3">
              <h2 className="m-0 text-[clamp(1.875rem,1.35rem+2.2vw,3rem)] font-bold leading-[1.15] tracking-[-0.02em] text-lb-ink">
                Learn with a <span className="text-lb-orange">mentor</span>
              </h2>
              <p lang="so" className="m-0 text-[15px] leading-6 text-lb-soft">
                Barnaamijyo uu macallin kula socdo, toddobaad toddobaad. Codso, marka lagu ansixiyo waxaad helaysaa course-yada class-ka.
              </p>
            </div>
            <Link href="/mentorship" className="inline-flex items-center gap-1.5 text-sm font-semibold text-lb-ink hover:text-lb-orange">
              See all classes <ArrowRight className="h-4 w-4" aria-hidden />
            </Link>
          </div>
        </div>

        <div className="mt-8">
          <Steps />
        </div>

        <div className="mt-8 flex flex-col gap-6">
          {isLoading ? (
            <Skeleton className="h-[420px] rounded-[28px]" />
          ) : (
            <Reveal>
              <FeaturedClass c={main!} p={featured.data} onApply={() => setApplySlug(main!.slug)} />
            </Reveal>
          )}
          {others.length ? (
            <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3 lg:gap-6">
              {others.map((c, n) => (
                <Reveal key={c.slug} delay={(n % 3) * 80}>
                  <ClassCard c={c} onApply={() => setApplySlug(c.slug)} applying={applySlug === c.slug && applying.isLoading} />
                </Reveal>
              ))}
            </div>
          ) : null}
        </div>
      </Container>

      {applying.data && !already ? (
        <MentorshipRegisterDialog p={applying.data} open={!!applySlug} onOpenChange={(v) => !v && setApplySlug(null)} />
      ) : null}
    </section>
  );
}
