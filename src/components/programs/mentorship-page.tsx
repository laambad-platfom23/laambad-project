"use client";

/**
 * A80 — a mentorship program's page (public, listed on /mentorship and the home page): the program, what it covers, how it is
 * delivered, the dates, and a "Register" pop-up. A registered learner sees their status; an accepted one
 * opens the class (the program's hidden course) from here.
 * A83: the learning path week by week, the monthly price, and the new pop-up (components/programs/mentorship-register).
 */
import { useEffect, useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { useQuery } from "@tanstack/react-query";
import {
  ArrowRight,
  CalendarDays,
  CheckCircle2,
  Clock,
  CreditCard,
  GraduationCap,
  Hourglass,
  Link2,
  ListChecks,
  Lock,
  MonitorPlay,
  Sparkles,
  Users,
  Video,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { MentorshipRegisterDialog } from "@/components/programs/mentorship-register";
import { Container, Eyebrow, Face } from "@/components/home/lb-ui";
import { useAuthStore } from "@/store/auth-store";
import { mentorshipApi, type MentorshipPublic } from "@/services/api/mentorship";
import { cn, getApiErrorMessage } from "@/lib/utils";

function longDate(iso: string | null) {
  if (!iso) return null;
  const d = new Date(iso.length === 10 ? `${iso}T00:00:00Z` : iso);
  return d.toLocaleDateString("en-GB", { day: "numeric", month: "long", year: "numeric", timeZone: iso.length === 10 ? "UTC" : undefined });
}

function Fact({ icon: Icon, label, value }: { icon: typeof Clock; label: string; value: string }) {
  return (
    <div className="flex min-w-0 items-start gap-3">
      <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-lb-orange/[0.14] text-lb-orange">
        <Icon className="h-5 w-5" aria-hidden />
      </span>
      <div className="min-w-0">
        <p className="m-0 text-[12px] font-semibold uppercase tracking-[0.08em] text-lb-soft">{label}</p>
        <p className="m-0 break-words text-[15px] font-semibold text-lb-ink">{value}</p>
      </div>
    </div>
  );
}

/** the main button: Register / waiting / open the class / closed (also used by the home page section) */
export function MentorshipAction({ p, onRegister, className }: { p: MentorshipPublic; onRegister: () => void; className?: string }) {
  const base = "h-12 w-full rounded-xl text-[15px] font-semibold sm:w-auto sm:px-7";
  if (p.mine?.can_open || p.mine?.status === "accepted") {
    return (
      <Button asChild className={cn(base, "bg-success text-white hover:bg-success/90", className)}>
        <Link href={`/dashboard/my-mentorship/${encodeURIComponent(p.slug)}`}>
          <CheckCircle2 className="h-5 w-5" /> You&apos;re in — open my class
        </Link>
      </Button>
    );
  }
  if (p.mine?.status === "pending") {
    // A83: paying the first course adds the learner at once
    if (p.first_payment) {
      return (
        <Button asChild className={cn(base, "bg-lb-orange text-lb-navy hover:bg-lb-orange/90", className)}>
          <Link href={`/courses/${encodeURIComponent(p.first_payment.slug)}`}>
            <CreditCard className="h-5 w-5" /> Registered — pay the first course to join now
          </Link>
        </Button>
      );
    }
    return (
      <Button disabled className={cn(base, "bg-lb-muted text-lb-ink opacity-100", className)}>
        <Hourglass className="h-5 w-5 text-lb-orange" /> Registered — waiting for approval
      </Button>
    );
  }
  if (p.mine?.status === "declined") {
    return (
      <Button disabled className={cn(base, "opacity-80", className)} variant="outline">
        Registration not accepted
      </Button>
    );
  }
  const full = p.seats_left === 0;
  if (!p.is_open || full) {
    return (
      <Button disabled className={cn(base, "opacity-80", className)} variant="outline">
        <Lock className="h-4 w-4" /> {full ? "All seats are taken" : "Registration is closed"}
      </Button>
    );
  }
  return (
    <Button onClick={onRegister} className={cn(base, "bg-lb-orange text-lb-navy hover:bg-lb-orange/90", className)}>
      Register now <ArrowRight className="h-5 w-5" />
    </Button>
  );
}

export function MentorshipPage({ slug }: { slug: string }) {
  const user = useAuthStore((s) => s.user);
  const search = useSearchParams();

  const [open, setOpen] = useState(false);
  const { data: p, isLoading, isError, error } = useQuery({
    queryKey: ["mentorship", slug, user?.id ?? ""],
    queryFn: () => mentorshipApi.get(slug),
    retry: (n, e) => n < 1 && !String(getApiErrorMessage(e, "")).toLowerCase().includes("not found"),
  });

  // back from "Sign in" with ?register=1 → the pop-up opens again
  useEffect(() => {
    if (search.get("register") === "1" && p && !p.mine && p.is_open) setOpen(true);
  }, [search, user, p]);

  if (isLoading) {
    return (
      <Container className="py-12">
        <Skeleton className="h-64 w-full rounded-3xl" />
        <div className="mt-8 grid gap-6 lg:grid-cols-[minmax(0,1fr)_340px]">
          <Skeleton className="h-80 rounded-2xl" />
          <Skeleton className="h-64 rounded-2xl" />
        </div>
      </Container>
    );
  }
  if (isError || !p) {
    return (
      <Container className="py-24 text-center">
        <Link2 className="mx-auto h-10 w-10 text-lb-soft" />
        <h1 className="mt-4 text-2xl font-extrabold text-lb-ink">This program link is not valid</h1>
        <p className="mx-auto mt-2 max-w-md text-lb-soft">{getApiErrorMessage(error, "Check the link you received, or contact Laambad.")}</p>
      </Container>
    );
  }

  const starts = longDate(p.starts_on);
  const ends = longDate(p.ends_on);
  const facts = [
    p.duration ? { icon: Clock, label: "Duration", value: p.duration } : p.weeks ? { icon: Clock, label: "Duration", value: `${p.weeks} weeks` } : p.months ? { icon: Clock, label: "Duration", value: `${p.months} months` } : null,
    starts ? { icon: CalendarDays, label: "Starts", value: starts } : null,
    ends ? { icon: CalendarDays, label: "Ends", value: ends } : null,
    p.schedule ? { icon: Video, label: "Schedule", value: p.schedule } : null,
    p.seats != null ? { icon: Users, label: "Seats", value: p.seats_left === 0 ? "Full" : `${p.seats_left} of ${p.seats} left` } : null,
  ].filter(Boolean) as { icon: typeof Clock; label: string; value: string }[];

  return (
    <>
      {/* banner */}
      <section className="bg-lb-navy text-white">
        <Container className="grid gap-8 py-12 sm:py-16 lg:grid-cols-[minmax(0,1fr)_400px] lg:items-center">
          <div className="min-w-0">
            <Eyebrow pill className="bg-white/10 text-lb-orange">
              Mentorship program
            </Eyebrow>
            <h1 className="m-0 mt-4 break-words text-[clamp(1.9rem,1.3rem+2.4vw,3rem)] font-extrabold leading-[1.12] tracking-[-0.02em]">{p.title}</h1>
            {p.tagline ? <p className="m-0 mt-3 max-w-[620px] text-[16px] leading-7 text-white/80">{p.tagline}</p> : null}
            <div className="mt-5 flex items-center gap-3">
              <Face name={p.mentor.name} src={p.mentor.avatar_url} className="h-11 w-11 text-xs ring-2 ring-white/20" />
              <div className="min-w-0">
                <p className="m-0 text-[12px] uppercase tracking-[0.08em] text-white/60">Mentor</p>
                <p className="m-0 truncate font-semibold">{p.mentor.name}</p>
              </div>
            </div>
            <div className="mt-7 flex flex-col gap-3 sm:flex-row sm:items-center">
              <MentorshipAction p={p} onRegister={() => setOpen(true)} />
              {p.learners > 0 ? (
                <span className="inline-flex items-center gap-1.5 text-[14px] text-white/75">
                  <Users className="h-4 w-4" /> {p.learners} {p.learners === 1 ? "learner" : "learners"} registered
                </span>
              ) : null}
            </div>
          </div>
          {p.cover_url ? (
            <div className="relative aspect-[16/10] w-full overflow-hidden rounded-3xl bg-white/5 shadow-lb-media">
              {/* eslint-disable-next-line @next/next/no-img-element -- uploaded program pictures, any host */}
              <img src={p.cover_url} alt="" className="h-full w-full object-cover" referrerPolicy="no-referrer" />
            </div>
          ) : (
            <div className="hidden aspect-[16/10] w-full items-center justify-center rounded-3xl bg-white/[0.06] lg:flex">
              <Sparkles className="h-16 w-16 text-lb-orange/70" />
            </div>
          )}
        </Container>
      </section>

      <Container className="grid gap-6 py-10 sm:py-14 lg:grid-cols-[minmax(0,1fr)_340px] lg:items-start">
        <div className="min-w-0 space-y-6">
          {p.description ? (
            <section className="rounded-2xl border border-lb-line bg-lb-card p-5 sm:p-7">
              <h2 className="m-0 text-xl font-bold text-lb-ink">About the program</h2>
              <p className="m-0 mt-3 whitespace-pre-line break-words text-[15px] leading-7 text-lb-soft">{p.description}</p>
            </section>
          ) : null}
          {p.covers.length ? (
            <section className="rounded-2xl border border-lb-line bg-lb-card p-5 sm:p-7">
              <h2 className="m-0 flex items-center gap-2 text-xl font-bold text-lb-ink">
                <ListChecks className="h-5 w-5 text-lb-orange" /> What the program covers
              </h2>
              <ul className="m-0 mt-4 grid list-none gap-3 p-0 sm:grid-cols-2">
                {p.covers.map((c, i) => (
                  <li key={i} className="flex min-w-0 items-start gap-2.5 text-[15px] leading-6 text-lb-ink">
                    <CheckCircle2 className="mt-0.5 h-5 w-5 shrink-0 text-success" aria-hidden />
                    <span className="min-w-0 break-words">{c}</span>
                  </li>
                ))}
              </ul>
            </section>
          ) : null}
          {p.path.length ? (
            <section className="rounded-2xl border border-lb-line bg-lb-card p-5 sm:p-7">
              <h2 className="m-0 flex items-center gap-2 text-xl font-bold text-lb-ink">
                <GraduationCap className="h-5 w-5 text-lb-orange" /> Learning path
              </h2>
              <ol className="m-0 mt-4 list-none space-y-2.5 p-0">
                {p.path.map((c, i) => (
                  <li key={c.slug} className="flex min-w-0 items-center gap-3 rounded-xl border border-lb-line p-3">
                    <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-lb-muted text-[13px] font-extrabold text-lb-ink">
                      {String(i + 1).padStart(2, "0")}
                    </span>
                    <div className="min-w-0 flex-1">
                      <p className="m-0 text-[11px] font-bold uppercase tracking-[0.08em] text-lb-soft">
                        {c.week ? `Week ${String(c.week).padStart(2, "0")}` : c.month ? `Month ${String(c.month).padStart(2, "0")}` : `Step ${i + 1}`}
                        {c.unlock_on ? ` · opens ${longDate(c.unlock_on)}` : ""}
                      </p>
                      <p className="m-0 truncate text-[15px] font-semibold text-lb-ink">{c.title}</p>
                    </div>
                    <span className={cn("shrink-0 rounded-full px-2.5 py-1 text-[11px] font-bold", c.is_paid ? "bg-amber-500/15 text-amber-700 dark:text-amber-300" : "bg-success/15 text-success")}>
                      {c.is_paid ? "Paid course" : "Included"}
                    </span>
                  </li>
                ))}
              </ol>
            </section>
          ) : null}
          {p.delivery ? (
            <section className="rounded-2xl border border-lb-line bg-lb-card p-5 sm:p-7">
              <h2 className="m-0 flex items-center gap-2 text-xl font-bold text-lb-ink">
                <MonitorPlay className="h-5 w-5 text-lb-orange" /> How it will be covered
              </h2>
              <p className="m-0 mt-3 whitespace-pre-line break-words text-[15px] leading-7 text-lb-soft">{p.delivery}</p>
            </section>
          ) : null}
        </div>

        <aside className="rounded-2xl border border-lb-line bg-lb-card p-5 shadow-lb-card sm:p-6 lg:sticky lg:top-24">
          <h2 className="m-0 text-lg font-bold text-lb-ink">Program details</h2>
          <div className="mt-5 space-y-4">
            {facts.map((f) => (
              <Fact key={f.label} {...f} />
            ))}
            {p.next_live ? <Fact icon={Video} label="Next live class" value={longDate(p.next_live.starts_at) ?? ""} /> : null}
            <Fact
              icon={Sparkles}
              label="Price"
              value={p.paid_monthly ? "Course by course — pay each course as it opens (courses you own are counted)" : "Free — by registration"}
            />
          </div>
          <div className="mt-6">
            <MentorshipAction p={p} onRegister={() => setOpen(true)} className="sm:w-full" />
          </div>
          <p className="m-0 mt-3 text-center text-[12.5px] text-lb-soft">
            {p.approval === "auto" ? "Register and the class opens at once." : "Each registration is reviewed by our team."}
          </p>
        </aside>
      </Container>

      <MentorshipRegisterDialog p={p} open={open} onOpenChange={setOpen} />
    </>
  );
}
