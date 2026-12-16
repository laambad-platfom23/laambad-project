"use client";

/**
 * A83 — My Learning → Mentorship → program:
 * Overview | Learning path | Live sessions | Attendance | Discussion | Announcements | Payments
 */
import { useState } from "react";
import Link from "next/link";
import { useParams } from "next/navigation";
import { useQuery } from "@tanstack/react-query";
import { ArrowLeft, CalendarClock, CheckCircle2, CreditCard, Lock, MessagesSquare, PlayCircle, Video, XCircle } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { Face } from "@/components/home/lb-ui";
import { SessionRow } from "@/components/learning/session-row";
import { AnnouncementsPanel } from "@/components/learning/announcements-panel";
import { Bar, ClassTabs, DualProgress, StagePill, StageSchedule, Stat, STATUS_BADGE, dateTime, shortDate } from "@/components/mentorship/class-ui";
import { liveApi } from "@/services/api/course-features";
import { classApi, stageLabel, type ClassStage, type MyClass } from "@/services/api/mentorship";
import { cn, getApiErrorMessage } from "@/lib/utils";

const TABS = [
  ["overview", "Overview"],
  ["path", "Learning path"],
  ["live", "Live sessions"],
  ["attendance", "Attendance"],
  ["discussion", "Discussion"],
  ["announcements", "Announcements"],
  ["payments", "Payments"],
] as const;
type Tab = (typeof TABS)[number][0];

function StageAction({ s }: { s: ClassStage }) {
  if (s.status === "completed" || s.status === "in_progress" || s.status === "available") {
    return (
      <Button asChild size="sm" className="h-9 rounded-lg bg-lb-navy text-white hover:bg-lb-navy/90">
        <Link href={`/learn/${encodeURIComponent(s.slug)}`}>
          <PlayCircle className="h-4 w-4" /> {s.status === "completed" ? "Review" : s.status === "in_progress" ? "Continue" : "Start"}
        </Link>
      </Button>
    );
  }
  if (s.status === "payment_required") {
    return (
      <Button asChild size="sm" className="h-9 rounded-lg bg-lb-orange text-lb-navy hover:bg-lb-orange/90">
        <Link href={`/courses/${encodeURIComponent(s.slug)}`}>
          <CreditCard className="h-4 w-4" /> Pay{s.price ? ` $${s.price.toFixed(2)}` : ""}
        </Link>
      </Button>
    );
  }
  return (
    <span className="inline-flex items-center gap-1.5 text-[12.5px] text-lb-soft">
      <Lock className="h-3.5 w-3.5" />{" "}
      {s.status === "waiting" ? "Opens when you finish the course before" : s.unlock_on && s.status === "upcoming" ? `Opens ${shortDate(s.unlock_on)}` : "Locked"}
    </span>
  );
}

function PathList({ stages }: { stages: ClassStage[] }) {
  if (!stages.length) return <p className="rounded-2xl border border-dashed p-8 text-center text-sm text-lb-soft">The learning path will appear here.</p>;
  return (
    <ol className="m-0 list-none space-y-2.5 p-0">
      {stages.map((s) => (
        <li key={s.course_id} className="flex min-w-0 flex-col gap-3 rounded-2xl border border-lb-line bg-lb-card p-3.5 sm:flex-row sm:items-center">
          <div className="flex min-w-0 flex-1 items-center gap-3">
            <span
              className={cn(
                "flex h-11 w-11 shrink-0 items-center justify-center rounded-xl text-[14px] font-extrabold",
                s.period === "current" ? "bg-lb-orange/15 text-lb-ink ring-1 ring-lb-orange" : "bg-lb-muted text-lb-ink"
              )}
            >
              {String(s.position).padStart(2, "0")}
            </span>
            <div className="min-w-0 flex-1">
              <p className="m-0 text-[11px] font-bold uppercase tracking-[0.08em] text-lb-soft">{stageLabel(s)}</p>
              <p className="m-0 truncate text-[15px] font-semibold text-lb-ink">{s.title}</p>
              <StageSchedule stage={s} className="mt-0.5" />
              {s.status === "in_progress" || s.status === "completed" ? (
                <div className="mt-1.5 flex items-center gap-2">
                  <Bar value={s.percent} tone={s.status === "completed" ? "green" : "orange"} className="h-1.5 max-w-[220px]" />
                  <span className="text-[11.5px] tabular-nums text-lb-soft">{s.percent}%</span>
                </div>
              ) : null}
            </div>
          </div>
          <div className="flex shrink-0 items-center justify-between gap-3 sm:justify-end">
            <StagePill status={s.status} />
            <StageAction s={s} />
          </div>
        </li>
      ))}
    </ol>
  );
}

function LiveTab({ c }: { c: MyClass }) {
  const q = useQuery({
    queryKey: ["course-live", c.class_course?.id],
    queryFn: () => liveApi.forCourse(c.class_course!.id).then((r) => r.data.data),
    enabled: !!c.class_course,
    refetchInterval: 60_000,
  });
  if (!c.class_course) return <Closed c={c} />;
  const upcoming = (q.data ?? []).filter((s) => !s.is_past);
  return q.isLoading ? (
    <Skeleton className="h-24 rounded-2xl" />
  ) : !upcoming.length ? (
    <p className="rounded-2xl border border-dashed p-8 text-center text-sm text-lb-soft">No live session is scheduled yet. You are told by WhatsApp / e-mail when one is.</p>
  ) : (
    <div className="divide-y overflow-hidden rounded-2xl border bg-card">
      {upcoming.map((s) => (
        <SessionRow key={s.id} s={s} />
      ))}
    </div>
  );
}

function Closed({ c }: { c: MyClass }) {
  return (
    <p className="rounded-2xl border border-dashed p-8 text-center text-sm text-lb-soft">
      {c.status === "pending"
        ? "This opens when your registration is accepted."
        : c.status === "declined"
          ? "Your registration was not accepted."
          : c.ended
            ? `The program ended on ${shortDate(c.ends_on)}. Your courses stay yours. Ask the team if you need more time.`
            : "Not available."}
    </p>
  );
}

export default function MyClassPage() {
  const { slug } = useParams<{ slug: string }>();
  const [tab, setTab] = useState<Tab>("overview");
  const q = useQuery({ queryKey: ["my-mentorship", slug], queryFn: () => classApi.myClass(slug) });

  if (q.isLoading) {
    return (
      <div className="space-y-4">
        <Skeleton className="h-48 rounded-2xl" />
        <Skeleton className="h-72 rounded-2xl" />
      </div>
    );
  }
  if (q.isError || !q.data) {
    return (
      <div className="space-y-3">
        <Link href="/dashboard/my-mentorship" className="inline-flex items-center gap-1 text-sm font-semibold text-lb-soft hover:text-lb-ink">
          <ArrowLeft className="h-4 w-4" /> Mentorship
        </Link>
        <p className="rounded-2xl border p-6 text-sm text-destructive">{getApiErrorMessage(q.error, "Could not open this program")}</p>
      </div>
    );
  }
  const c = q.data;
  const badge = c.ended ? "ended" : c.status;
  const current =
    c.stages.find((s) => s.status === "in_progress") ??
    c.stages.find((s) => s.status === "available") ??
    c.stages.find((s) => s.status === "payment_required") ??
    c.stages.find((s) => s.status === "waiting");
  // the course whose scheduled time is now (it can differ from the one the learner is on)
  const scheduledNow = c.stages.find((s) => s.period === "current");
  const paidStages = c.stages.filter((s) => s.is_paid);

  return (
    <div className="space-y-5">
      <nav className="flex flex-wrap items-center gap-1.5 text-[13px] font-semibold text-lb-soft">
        <Link href="/dashboard/my-learning" className="hover:text-lb-ink">
          My Learning
        </Link>
        <span>/</span>
        <Link href="/dashboard/my-mentorship" className="hover:text-lb-ink">
          Mentorship
        </Link>
        <span>/</span>
        <span className="truncate text-lb-ink">Program</span>
      </nav>

      <section className="rounded-2xl border border-lb-line bg-lb-card p-5 shadow-sm sm:p-6">
        <div className="flex items-start justify-between gap-3">
          <div className="min-w-0">
            <h1 className="m-0 break-words text-[clamp(1.25rem,1rem+1vw,1.6rem)] font-extrabold leading-snug text-lb-ink">{c.title}</h1>
            <p className="m-0 mt-1 text-[13px] text-lb-soft">
              {[c.duration, c.starts_on ? `${shortDate(c.starts_on)} – ${c.ends_on ? shortDate(c.ends_on) : "…"}` : null, c.schedule].filter(Boolean).join(" | ")}
            </p>
          </div>
          <span className={cn("shrink-0 rounded-full px-2.5 py-1 text-[11px] font-bold uppercase", STATUS_BADGE[badge])}>
            {badge === "accepted" ? "Active" : badge === "pending" ? "Waiting" : badge}
          </span>
        </div>
        <div className="mt-5">
          <DualProgress progress={c.progress} />
        </div>
      </section>

      <ClassTabs tabs={TABS} value={tab} onChange={setTab} />

      {tab === "overview" ? (
        <div className="grid gap-4 lg:grid-cols-[minmax(0,1fr)_320px]">
          <div className="min-w-0 space-y-4">
            {current ? (
              <div className="rounded-2xl border border-lb-line bg-lb-card p-4 sm:p-5">
                <p className="m-0 text-[12px] font-semibold uppercase tracking-[0.06em] text-lb-soft">Now</p>
                <div className="mt-2 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                  <div className="min-w-0">
                    <p className="m-0 truncate text-[16px] font-bold text-lb-ink">{current.title}</p>
                    <p className="m-0 text-[12.5px] text-lb-soft">{stageLabel(current)}</p>
                    <StageSchedule stage={current} className="mt-1" />
                  </div>
                  <StageAction s={current} />
                </div>
                {scheduledNow && scheduledNow.course_id !== current.course_id && scheduledNow.position > current.position ? (
                  <p className="m-0 mt-3 rounded-lg bg-amber-500/10 px-3 py-2 text-[12.5px] text-amber-800 dark:text-amber-200">
                    The class is now on {stageLabel(scheduledNow)} ({scheduledNow.title}). Finish {current.title} to open the next course.
                  </p>
                ) : null}
              </div>
            ) : null}
            <PathList stages={c.stages.slice(0, 5)} />
            {c.stages.length > 5 ? (
              <button type="button" onClick={() => setTab("path")} className="text-sm font-semibold text-lb-ink underline">
                See the whole path ({c.stages.length} courses)
              </button>
            ) : null}
          </div>
          <aside className="space-y-3">
            <div className="rounded-2xl border border-lb-line bg-lb-card p-4">
              <p className="m-0 text-[12px] font-semibold uppercase tracking-[0.06em] text-lb-soft">Upcoming live session</p>
              {c.next_live ? (
                <p className="m-0 mt-1.5 flex items-start gap-2 text-[14px] font-semibold text-lb-ink">
                  <Video className="mt-0.5 h-4 w-4 shrink-0 text-lb-orange" />
                  <span className="min-w-0">
                    {c.next_live.title}
                    <span className="block text-[12.5px] font-normal text-lb-soft">{dateTime(c.next_live.starts_at)}</span>
                  </span>
                </p>
              ) : (
                <p className="m-0 mt-1.5 text-[13px] text-lb-soft">Nothing scheduled yet.</p>
              )}
            </div>
            <div className="rounded-2xl border border-lb-line bg-lb-card p-4">
              <p className="m-0 text-[12px] font-semibold uppercase tracking-[0.06em] text-lb-soft">Mentor</p>
              <div className="mt-2 flex items-center gap-3">
                <Face name={c.mentor.name} src={c.mentor.avatar_url} className="h-10 w-10 text-xs" />
                <p className="m-0 font-semibold text-lb-ink">{c.mentor.name}</p>
              </div>
            </div>
            <Stat label="Attendance" value={`${c.attendance.percent}%`} hint={`${c.attendance.attended} of ${c.attendance.sessions} live sessions`} />
          </aside>
        </div>
      ) : tab === "path" ? (
        <PathList stages={c.stages} />
      ) : tab === "live" ? (
        <LiveTab c={c} />
      ) : tab === "attendance" ? (
        <div className="space-y-4">
          <div className="grid gap-3 sm:grid-cols-3">
            <Stat label="Attendance" value={`${c.attendance.percent}%`} />
            <Stat label="Attended" value={c.attendance.attended} />
            <Stat label="Live sessions" value={c.attendance.sessions} />
          </div>
          {c.attendance.history.length ? (
            <ul className="m-0 list-none divide-y overflow-hidden rounded-2xl border bg-card p-0">
              {c.attendance.history.map((h) => (
                <li key={h.id} className="flex items-center justify-between gap-3 px-4 py-3">
                  <div className="min-w-0">
                    <p className="m-0 truncate text-[14px] font-semibold">{h.title}</p>
                    <p className="m-0 text-[12px] text-lb-soft">{dateTime(h.starts_at)}</p>
                  </div>
                  {h.attended ? (
                    <span className="inline-flex shrink-0 items-center gap-1 text-[12.5px] font-semibold text-success">
                      <CheckCircle2 className="h-4 w-4" /> Present
                    </span>
                  ) : (
                    <span className="inline-flex shrink-0 items-center gap-1 text-[12.5px] font-semibold text-destructive">
                      <XCircle className="h-4 w-4" /> Absent
                    </span>
                  )}
                </li>
              ))}
            </ul>
          ) : (
            <p className="rounded-2xl border border-dashed p-8 text-center text-sm text-lb-soft">Your attendance appears here after the first live session.</p>
          )}
        </div>
      ) : tab === "discussion" ? (
        c.class_course ? (
          <div className="rounded-2xl border border-lb-line bg-lb-card p-6 text-center">
            <MessagesSquare className="mx-auto h-10 w-10 text-lb-orange" />
            <p className="m-0 mt-3 font-semibold text-lb-ink">The discussion of this class</p>
            <p className="mx-auto m-0 mt-1 max-w-md text-sm text-lb-soft">Only the learners of this program and the mentor are here — separate from course discussions.</p>
            <Button asChild className="mt-4 h-11 rounded-xl bg-lb-navy text-white hover:bg-lb-navy/90">
              <Link href={`/dashboard/discussions/${encodeURIComponent(c.class_course.slug)}`}>Open the discussion</Link>
            </Button>
          </div>
        ) : (
          <Closed c={c} />
        )
      ) : tab === "announcements" ? (
        c.class_course ? <AnnouncementsPanel courseId={c.class_course.id} /> : <Closed c={c} />
      ) : (
        <div className="space-y-3">
          <p className="m-0 text-[13.5px] leading-6 text-lb-soft">
            The courses of the path open in order, each in its week, once you finish the course before. Courses you already own are counted — you never pay twice for the same course.
          </p>
          {paidStages.length ? (
            <ul className="m-0 list-none divide-y overflow-hidden rounded-2xl border bg-card p-0">
              {paidStages.map((s) => (
                <li key={s.course_id} className="flex flex-col gap-2 px-4 py-3 sm:flex-row sm:items-center sm:justify-between">
                  <div className="min-w-0">
                    <p className="m-0 truncate text-[14px] font-semibold">{s.title}</p>
                    <p className="m-0 flex items-center gap-1.5 text-[12px] text-lb-soft">
                      <CalendarClock className="h-3.5 w-3.5" />
                      {stageLabel(s)}
                      {s.unlock_on ? ` · ${shortDate(s.unlock_on)}` : ""}
                      {s.price ? ` · $${s.price.toFixed(2)}` : ""}
                    </p>
                  </div>
                  <div className="flex items-center justify-between gap-3 sm:justify-end">
                    <span
                      className={cn(
                        "rounded-full px-2.5 py-1 text-[11px] font-bold",
                        s.paid || ["completed", "in_progress", "available"].includes(s.status)
                          ? "bg-success/15 text-success"
                          : s.status === "payment_required"
                            ? "bg-amber-500/15 text-amber-700 dark:text-amber-300"
                            : "bg-lb-muted text-lb-soft"
                      )}
                    >
                      {s.unlocked ? "Opened by the team" : s.paid ? "Paid" : ["completed", "in_progress", "available"].includes(s.status) ? "Owned" : s.status === "payment_required" ? "Due" : s.status === "waiting" ? "After the previous course" : s.status === "upcoming" ? "Upcoming" : "Locked"}
                    </span>
                    {s.status === "payment_required" ? <StageAction s={s} /> : null}
                  </div>
                </li>
              ))}
            </ul>
          ) : (
            <p className="rounded-2xl border border-dashed p-8 text-center text-sm text-lb-soft">Nothing to pay in this program.</p>
          )}
        </div>
      )}
    </div>
  );
}
