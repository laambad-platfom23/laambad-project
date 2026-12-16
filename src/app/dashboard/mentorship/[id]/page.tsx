"use client";

/**
 * A83 — Mentorship Management → class:
 * Overview | Students | Courses & learning path | Schedule | Attendance | Communication | Payments | Reports | Settings
 */
import { useState } from "react";
import Link from "next/link";
import { useParams } from "next/navigation";
import { useQuery } from "@tanstack/react-query";
import { ArrowLeft, Copy, ExternalLink, Hourglass, MessagesSquare, Pencil, Settings2, Users, Video } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { AnnouncementsPanel } from "@/components/learning/announcements-panel";
import { Bar, ClassTabs, Stat, dateTime, shortDate } from "@/components/mentorship/class-ui";
import { AttendanceTab, PathTab, PaymentsTab, RemindersCard, ReportsTab, ScheduleTab, StudentsTab } from "@/components/mentorship/class-tabs";
import { ProgramForm, copyProgramLink } from "@/components/mentorship/program-form";
import { classApi, mentorshipApi } from "@/services/api/mentorship";
import { cn, getApiErrorMessage } from "@/lib/utils";

const TABS = [
  ["overview", "Overview"],
  ["students", "Students"],
  ["path", "Courses & learning path"],
  ["schedule", "Schedule"],
  ["attendance", "Attendance"],
  ["communication", "Communication"],
  ["payments", "Payments"],
  ["reports", "Reports"],
  ["settings", "Settings"],
] as const;
type Tab = (typeof TABS)[number][0];

export default function ClassWorkspacePage() {
  const { id } = useParams<{ id: string }>();
  const [tab, setTab] = useState<Tab>("overview");
  const [editing, setEditing] = useState(false);
  const q = useQuery({ queryKey: ["mentorship-class", id], queryFn: () => classApi.get(id) });
  // the full program (page text) for the edit form
  const list = useQuery({ queryKey: ["admin-mentorship"], queryFn: mentorshipApi.list, enabled: (editing || tab === "settings") && q.data?.can_manage === true });
  const program = list.data?.find((p) => p.id === id) ?? null;

  if (q.isLoading) {
    return (
      <div className="space-y-4">
        <Skeleton className="h-40 rounded-2xl" />
        <Skeleton className="h-72 rounded-2xl" />
      </div>
    );
  }
  if (q.isError || !q.data) {
    return (
      <div className="space-y-3">
        <Link href="/dashboard/mentorship" className="inline-flex items-center gap-1 text-sm font-semibold text-lb-soft hover:text-lb-ink">
          <ArrowLeft className="h-4 w-4" /> Mentorship classes
        </Link>
        <p className="rounded-2xl border p-6 text-sm text-destructive">{getApiErrorMessage(q.error, "Could not open this class")}</p>
      </div>
    );
  }
  const c = q.data;
  // the admin: everything; staff: the learners and payments (activate courses paid by hand); the assigned
  // instructor follows the class read-only
  const tabs = c.can_manage
    ? TABS
    : TABS.filter(([t]) => t !== "path" && t !== "settings" && (c.can_manage_learners || t !== "payments"));

  return (
    <div className="space-y-5">
      <nav className="flex flex-wrap items-center gap-1.5 text-[13px] font-semibold text-lb-soft">
        <Link href="/dashboard/mentorship" className="hover:text-lb-ink">
          Mentorship management
        </Link>
        <span>/</span>
        <span className="truncate text-lb-ink">Class</span>
      </nav>

      <section className="rounded-2xl border border-lb-line bg-lb-card p-5 shadow-sm sm:p-6">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
          <div className="min-w-0">
            <h1 className="m-0 break-words text-[clamp(1.25rem,1rem+1vw,1.6rem)] font-extrabold leading-snug text-lb-ink">{c.title}</h1>
            <p className="m-0 mt-1 text-[13px] text-lb-soft">
              Mentor: {c.mentor.name}
              {c.starts_on ? ` · ${shortDate(c.starts_on)} – ${c.ends_on ? shortDate(c.ends_on) : "open-ended"}` : " · no start date yet"}
              {c.weeks ? ` · ${c.weeks} weeks` : c.months ? ` · ${c.months} months` : ""}
            </p>
          </div>
          <div className="flex shrink-0 flex-wrap gap-2">
            <Button size="sm" variant="outline" onClick={() => copyProgramLink(c.slug)}>
              <Copy className="h-4 w-4" /> Copy link
            </Button>
            <Button asChild size="sm" variant="outline">
              <a href={`/mentorship/${encodeURIComponent(c.slug)}`} target="_blank" rel="noopener noreferrer">
                <ExternalLink className="h-4 w-4" /> Page
              </a>
            </Button>
            <span className={cn("inline-flex items-center rounded-full px-2.5 text-[11px] font-bold uppercase", c.is_open ? "bg-success/15 text-success" : "bg-muted text-muted-foreground")}>
              {c.is_open ? "Registration open" : "Closed"}
            </span>
          </div>
        </div>
      </section>

      <ClassTabs tabs={tabs} value={tab} onChange={setTab} />

      {tab === "overview" ? (
        <div className="space-y-4">
          <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
            <Stat label="Learners" value={c.registrations.accepted} hint={c.seats ? `${Math.max(0, c.seats - c.registrations.accepted)} of ${c.seats} seats left` : "no seat limit"} />
            <Stat label="Waiting" value={c.registrations.pending} hint="registrations to review" />
            <Stat label="Average progress" value={`${c.average_completion}%`} hint={`${c.path.length} courses in the path`} />
            <Stat label="Duration" value={c.progress.duration_total ? `${c.progress.duration_elapsed} / ${c.progress.duration_total}` : "—"} hint={c.progress.duration_unit} />
          </div>
          {c.progress.duration_total ? (
            <div className="rounded-2xl border border-lb-line bg-lb-card p-4">
              <p className="m-0 text-[12px] font-semibold uppercase tracking-[0.06em] text-lb-soft">Duration progress</p>
              <Bar value={c.progress.duration_percent} tone="navy" className="mt-2" />
            </div>
          ) : null}
          <div className="grid gap-3 lg:grid-cols-3">
            <button type="button" onClick={() => setTab("students")} className="flex items-center gap-3 rounded-2xl border border-lb-line bg-lb-card p-4 text-left hover:bg-lb-muted">
              {c.registrations.pending ? <Hourglass className="h-5 w-5 text-lb-orange" /> : <Users className="h-5 w-5 text-lb-orange" />}
              <span className="min-w-0">
                <span className="block font-semibold">Students</span>
                <span className="block text-[12.5px] text-lb-soft">{c.registrations.pending ? `${c.registrations.pending} waiting for you` : "Progress, attendance, extensions"}</span>
              </span>
            </button>
            <button type="button" onClick={() => setTab("schedule")} className="flex items-center gap-3 rounded-2xl border border-lb-line bg-lb-card p-4 text-left hover:bg-lb-muted">
              <Video className="h-5 w-5 text-lb-orange" />
              <span className="min-w-0">
                <span className="block font-semibold">Next live session</span>
                <span className="block truncate text-[12.5px] text-lb-soft">{c.next_live ? `${c.next_live.title} — ${dateTime(c.next_live.starts_at)}` : "Nothing scheduled"}</span>
              </span>
            </button>
            <Link href={`/dashboard/courses/${c.class_course.id}/builder`} className="flex items-center gap-3 rounded-2xl border border-lb-line bg-lb-card p-4 hover:bg-lb-muted">
              <Settings2 className="h-5 w-5 text-lb-orange" />
              <span className="min-w-0">
                <span className="block font-semibold">Class room content</span>
                <span className="block text-[12.5px] text-lb-soft">Lessons, quizzes and files only for this class</span>
              </span>
            </Link>
          </div>
          {!c.path.length && c.can_manage ? (
            <div className="rounded-2xl border border-dashed p-6 text-center">
              <p className="m-0 font-semibold">Build the learning path</p>
              <p className="m-0 mt-1 text-sm text-lb-soft">Add existing courses, each in its week, in &quot;Courses &amp; learning path&quot;.</p>
              <Button className="mt-3 bg-lb-navy text-white hover:bg-lb-navy/90" onClick={() => setTab("path")}>
                Add courses
              </Button>
            </div>
          ) : null}
        </div>
      ) : tab === "students" ? (
        <StudentsTab c={c} />
      ) : tab === "path" ? (
        <PathTab c={c} />
      ) : tab === "schedule" ? (
        <ScheduleTab c={c} />
      ) : tab === "attendance" ? (
        <AttendanceTab c={c} />
      ) : tab === "communication" ? (
        <div className="space-y-4">
          <p className="m-0 text-[13.5px] text-lb-soft">Announcements go to the learners of this class only (bell, e-mail and WhatsApp when it is on).</p>
          <AnnouncementsPanel courseId={c.class_course.id} />
          <div className="flex flex-col items-start gap-2 rounded-2xl border border-lb-line bg-lb-card p-4 sm:flex-row sm:items-center sm:justify-between">
            <span className="flex items-center gap-2.5 text-sm">
              <MessagesSquare className="h-5 w-5 text-lb-orange" /> The class discussion — separate from course discussions.
            </span>
            <Button asChild size="sm" variant="outline">
              <Link href={`/dashboard/discussions/${encodeURIComponent(c.class_course.slug)}`}>Open the discussion</Link>
            </Button>
          </div>
        </div>
      ) : tab === "payments" ? (
        <PaymentsTab c={c} />
      ) : tab === "reports" ? (
        <ReportsTab c={c} />
      ) : (
        <div className="grid gap-4 lg:grid-cols-2">
          <section className="space-y-3 rounded-2xl border border-lb-line bg-lb-card p-4 sm:p-5">
            <h3 className="m-0 text-[16px] font-bold">Class details</h3>
            <dl className="m-0 grid grid-cols-[auto_1fr] gap-x-4 gap-y-1.5 text-[13.5px]">
              <dt className="text-lb-soft">Start</dt>
              <dd className="m-0">{c.starts_on ? shortDate(c.starts_on) : "—"}</dd>
              <dt className="text-lb-soft">End</dt>
              <dd className="m-0">{c.ends_on ? shortDate(c.ends_on) : "open-ended"}</dd>
              <dt className="text-lb-soft">Length</dt>
              <dd className="m-0">{c.weeks ? `${c.weeks} weeks` : c.months ? `${c.months} months` : "—"}</dd>
              <dt className="text-lb-soft">Seats</dt>
              <dd className="m-0">{c.seats ?? "no limit"}</dd>
              <dt className="text-lb-soft">Registrations</dt>
              <dd className="m-0">{c.approval === "auto" ? "accepted at once" : "reviewed by the team (paying the first course also adds the learner)"}</dd>
              <dt className="text-lb-soft">Mentor</dt>
              <dd className="m-0">{c.mentor.name}</dd>
            </dl>
            <Button onClick={() => setEditing(true)} disabled={!program} className="bg-lb-navy text-white hover:bg-lb-navy/90">
              <Pencil className="h-4 w-4" /> Edit dates, page and registrations
            </Button>
          </section>
          <RemindersCard c={c} />
        </div>
      )}

      <ProgramForm program={program} open={editing && !!program} onClose={() => setEditing(false)} />
    </div>
  );
}
