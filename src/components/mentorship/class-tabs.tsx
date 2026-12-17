"use client";

/**
 * A83 — the team's class workspace tabs (Mentorship Management → class):
 * Students | Courses & learning path | Schedule | Attendance | Payments | Reports | Reminders.
 */
import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  ArrowDown,
  ArrowUp,
  BadgeCheck,
  CalendarPlus,
  CheckCircle2,
  Clock,
  Download,
  Hourglass,
  Loader2,
  Plus,
  Search,
  Trash2,
  Unlock,
  UserPlus,
  Video,
  XCircle,
  Zap,
} from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Skeleton } from "@/components/ui/skeleton";
import { Switch } from "@/components/ui/switch";
import { Face } from "@/components/home/lb-ui";
import { SessionRow } from "@/components/learning/session-row";
import { Bar, StagePill, Stat, STATUS_BADGE, dateTime, shortDate } from "@/components/mentorship/class-ui";
import { liveApi, type LiveSession } from "@/services/api/course-features";
import { normalizeMeetUrl } from "@/lib/meet-url";
import { cn, getApiErrorMessage } from "@/lib/utils";
import { classApi, mentorshipApi, type ClassDetail, type ClassStudent, type CourseOption, type PaymentState, type ReminderSettings } from "@/services/api/mentorship";

const Empty = ({ children }: { children: React.ReactNode }) => <p className="rounded-2xl border border-dashed p-8 text-center text-sm text-lb-soft">{children}</p>;

function useRefresh(id: string) {
  const qc = useQueryClient();
  return () =>
    Promise.all([
      qc.invalidateQueries({ queryKey: ["mentorship-class", id] }),
      qc.invalidateQueries({ queryKey: ["admin-mentorship"] }),
    ]);
}

// ───────────────────────── Students ─────────────────────────

function AddLearner({ id, open, onClose }: { id: string; open: boolean; onClose: () => void }) {
  const refresh = useRefresh(id);
  const [q, setQ] = useState("");
  const [term, setTerm] = useState("");
  useEffect(() => {
    const t = setTimeout(() => setTerm(q.trim()), 350);
    return () => clearTimeout(t);
  }, [q]);
  const people = useQuery({ queryKey: ["mentorship-people", term], queryFn: () => classApi.people(term), enabled: open && term.length >= 3 });
  const add = useMutation({
    mutationFn: (userId: string) => classApi.addStudent(id, userId),
    onSuccess: async () => {
      toast.success("Added — the class is open for the learner.");
      await refresh();
      onClose();
    },
    onError: (e) => toast.error(getApiErrorMessage(e, "Could not add the learner")),
  });
  return (
    <Dialog open={open} onOpenChange={(v) => !v && onClose()}>
      <DialogContent className="w-[calc(100vw-1.5rem)] max-w-[520px] p-5">
        <DialogHeader className="text-left">
          <DialogTitle>Add a learner</DialogTitle>
          <DialogDescription>Private enrollment: the learner is accepted at once. Search by name, e-mail or phone (instructors: the exact e-mail or phone).</DialogDescription>
        </DialogHeader>
        <div className="relative">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-lb-soft" />
          <Input autoFocus value={q} onChange={(e) => setQ(e.target.value)} placeholder="Name, e-mail or phone" className="h-11 pl-9" />
        </div>
        <div className="max-h-[50vh] space-y-2 overflow-y-auto">
          {people.isFetching ? (
            <Skeleton className="h-14 rounded-xl" />
          ) : (people.data ?? []).length ? (
            people.data!.map((u) => (
              <div key={u.id} className="flex items-center gap-3 rounded-xl border p-2.5">
                <Face name={u.name} src={u.avatar_url} className="h-9 w-9 text-[11px]" />
                <div className="min-w-0 flex-1">
                  <p className="m-0 truncate text-[14px] font-semibold">{u.name}</p>
                  <p className="m-0 truncate text-[12px] text-lb-soft">
                    {u.email}
                    {u.phone ? ` · ${u.phone}` : ""}
                  </p>
                </div>
                <Button size="sm" disabled={add.isPending} onClick={() => add.mutate(u.id)} className="bg-lb-navy text-white hover:bg-lb-navy/90">
                  <UserPlus className="h-4 w-4" /> Add
                </Button>
              </div>
            ))
          ) : term.length >= 3 ? (
            <p className="m-0 py-4 text-center text-sm text-lb-soft">Nobody found. The learner can also register from the program link.</p>
          ) : null}
        </div>
      </DialogContent>
    </Dialog>
  );
}

function LearnerActions({ s, id }: { s: ClassStudent; id: string }) {
  const refresh = useRefresh(id);
  const [until, setUntil] = useState(s.access_until ?? "");
  const [course, setCourse] = useState("");
  const closed = s.stages.filter((x) => x.status === "upcoming" || x.status === "waiting" || x.status === "payment_required" || x.status === "locked");
  const extend = useMutation({
    mutationFn: () => classApi.extend(s.id, until || null),
    onSuccess: async () => {
      toast.success(until ? `Access extended to ${shortDate(until)}` : "Back to the class dates");
      await refresh();
    },
    onError: (e) => toast.error(getApiErrorMessage(e, "Could not save")),
  });
  const unlock = useMutation({
    mutationFn: () => classApi.unlock(s.id, course),
    onSuccess: async () => {
      toast.success("Course opened for the learner");
      setCourse("");
      await refresh();
    },
    onError: (e) => toast.error(getApiErrorMessage(e, "Could not open the course")),
  });
  return (
    <div className="grid gap-3 border-t pt-3 sm:grid-cols-2">
      <div className="space-y-1.5">
        <Label className="text-[12px]">Extend access until (empty = class end)</Label>
        <div className="flex gap-2">
          <Input type="date" value={until} onChange={(e) => setUntil(e.target.value)} className="h-9" />
          <Button size="sm" variant="outline" className="h-9" disabled={extend.isPending} onClick={() => extend.mutate()}>
            <Clock className="h-4 w-4" /> Save
          </Button>
        </div>
      </div>
      <div className="space-y-1.5">
        <Label className="text-[12px]">Open a course now (early / without payment)</Label>
        <div className="flex gap-2">
          <select value={course} onChange={(e) => setCourse(e.target.value)} className="h-9 min-w-0 flex-1 rounded-md border bg-background px-2 text-sm" disabled={!closed.length}>
            <option value="">{closed.length ? "Choose a course…" : "Everything is open"}</option>
            {closed.map((c) => (
              <option key={c.course_id} value={c.course_id}>
                {c.title}
              </option>
            ))}
          </select>
          <Button size="sm" variant="outline" className="h-9" disabled={!course || unlock.isPending} onClick={() => unlock.mutate()}>
            <Unlock className="h-4 w-4" /> Open
          </Button>
        </div>
      </div>
    </div>
  );
}

export function StudentsTab({ c }: { c: ClassDetail }) {
  const refresh = useRefresh(c.id);
  const [filter, setFilter] = useState<"accepted" | "pending" | "declined">(c.registrations.pending ? "pending" : "accepted");
  const [adding, setAdding] = useState(false);
  const [open, setOpen] = useState<string | null>(null);
  const q = useQuery({ queryKey: ["mentorship-class", c.id, "students"], queryFn: () => classApi.students(c.id) });
  const decide = useMutation({
    mutationFn: ({ id, action }: { id: string; action: "accept" | "decline" }) => mentorshipApi.decide(id, action),
    onSuccess: async (r) => {
      toast.success(r.status === "accepted" ? "Accepted — the class is open for the learner." : "Declined.");
      await refresh();
    },
    onError: (e) => toast.error(getApiErrorMessage(e, "Could not save")),
  });
  const rows = (q.data ?? []).filter((r) => r.status === filter);
  const n = (s: string) => (q.data ?? []).filter((r) => r.status === s).length;
  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="inline-flex gap-1 rounded-2xl border border-lb-line bg-lb-card p-1">
          {(
            [
              ["pending", `Waiting (${n("pending")})`],
              ["accepted", `Learners (${n("accepted")})`],
              ["declined", `Declined (${n("declined")})`],
            ] as const
          ).map(([k, label]) => (
            <button
              key={k}
              type="button"
              onClick={() => setFilter(k)}
              className={cn("rounded-xl px-3.5 py-2 text-[13px] font-semibold", filter === k ? "bg-lb-navy text-white dark:bg-lb-orange dark:text-lb-navy" : "text-lb-soft hover:bg-lb-muted")}
            >
              {label}
            </button>
          ))}
        </div>
        {c.can_manage_learners ? (
          <Button onClick={() => setAdding(true)} className="bg-lb-orange text-lb-navy hover:bg-lb-orange/90">
            <UserPlus className="h-4 w-4" /> Add a learner
          </Button>
        ) : null}
      </div>
      {q.isLoading ? (
        <Skeleton className="h-40 rounded-2xl" />
      ) : !rows.length ? (
        <Empty>Nobody here.</Empty>
      ) : (
        <div className="space-y-2.5">
          {rows.map((r) => (
            <div key={r.id} className="rounded-2xl border border-lb-line bg-lb-card p-3.5">
              <div className="flex flex-col gap-3 lg:flex-row lg:items-center">
                <div className="flex min-w-0 flex-1 items-start gap-3">
                  <Face name={r.user.name} src={r.user.avatar_url} className="h-10 w-10 text-xs" />
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <p className="m-0 font-semibold">{r.user.name}</p>
                      <span className={cn("rounded-full px-2 py-0.5 text-[10.5px] font-bold uppercase", STATUS_BADGE[r.ended ? "ended" : r.status])}>{r.ended ? "ended" : r.status}</span>
                      {r.source === "staff" ? <span className="rounded-full bg-lb-muted px-2 py-0.5 text-[10.5px] font-bold uppercase text-lb-soft">added by team</span> : null}
                    </div>
                    <p className="m-0 break-all text-[12.5px] text-lb-soft">
                      {r.user.email}
                      {r.phone ? (
                        <>
                          {" · "}
                          {r.phone}
                          {r.phone_verified ? <BadgeCheck className="ml-1 inline h-3.5 w-3.5 text-success" aria-label="WhatsApp number confirmed" /> : null}
                        </>
                      ) : null}
                      {r.created_at ? ` · ${shortDate(r.created_at)}` : ""}
                      {r.access_until ? ` · extended to ${shortDate(r.access_until)}` : ""}
                    </p>
                    {r.motivation && r.status === "pending" ? <p className="m-0 mt-1.5 whitespace-pre-line break-words text-[13.5px]">{r.motivation}</p> : null}
                  </div>
                </div>
                {r.status === "accepted" ? (
                  <div className="grid min-w-0 grid-cols-2 gap-3 lg:w-[320px]">
                    <div>
                      <p className="m-0 text-[11px] font-semibold uppercase text-lb-soft">Progress {r.progress.completion_percent}%</p>
                      <Bar value={r.progress.completion_percent} className="mt-1 h-1.5" />
                    </div>
                    <div>
                      <p className="m-0 text-[11px] font-semibold uppercase text-lb-soft">Attendance {r.attendance.percent}%</p>
                      <Bar value={r.attendance.percent} tone="navy" className="mt-1 h-1.5" />
                    </div>
                  </div>
                ) : null}
                <div className="flex shrink-0 flex-wrap gap-2">
                  {r.status !== "accepted" ? (
                    c.can_manage_learners ? (
                    <Button size="sm" className="h-9 bg-success text-white hover:bg-success/90" disabled={decide.isPending} onClick={() => decide.mutate({ id: r.id, action: "accept" })}>
                      <CheckCircle2 className="h-4 w-4" /> Accept
                    </Button>
                    ) : null
                  ) : (
                    <Button size="sm" variant="outline" className="h-9" onClick={() => setOpen(open === r.id ? null : r.id)}>
                      {open === r.id ? "Close" : c.can_manage_learners ? "Manage" : "Path"}
                    </Button>
                  )}
                  {c.can_manage_learners && r.status !== "declined" ? (
                    <Button
                      size="sm"
                      variant="ghost"
                      className="h-9 text-destructive"
                      disabled={decide.isPending}
                      onClick={() => (r.status !== "accepted" || window.confirm(`Close the class for ${r.user.name}?`)) && decide.mutate({ id: r.id, action: "decline" })}
                    >
                      <XCircle className="h-4 w-4" /> {r.status === "accepted" ? "Remove" : "Decline"}
                    </Button>
                  ) : null}
                </div>
              </div>
              {open === r.id ? (
                <div className="mt-3 space-y-3">
                  <div className="flex flex-wrap gap-1.5">
                    {r.stages.map((s) => (
                      <span key={s.course_id} className="inline-flex max-w-full items-center gap-1.5 rounded-lg border px-2 py-1 text-[12px]">
                        <span className="truncate">{s.title}</span>
                        <StagePill status={s.status} className="px-1.5 py-0.5 text-[10px]" />
                      </span>
                    ))}
                  </div>
                  {c.can_manage_learners ? <LearnerActions s={r} id={c.id} /> : null}
                </div>
              ) : null}
            </div>
          ))}
        </div>
      )}
      <AddLearner id={c.id} open={adding} onClose={() => setAdding(false)} />
    </div>
  );
}

// ───────────────────────── Courses & learning path ─────────────────────────

/** week: the week of the class the course opens in; month: kept only for a course set up before weeks existed */
type Item = { course_id: string; title: string; week: string; month: number | null; unlock_on: string; included: boolean; is_paid: boolean; price?: number };

export function PathTab({ c }: { c: ClassDetail }) {
  const qc = useQueryClient();
  const [items, setItems] = useState<Item[]>([]);
  const [q, setQ] = useState("");
  const [term, setTerm] = useState("");
  useEffect(() => {
    setItems(c.path.map((p) => ({ course_id: p.course_id, title: p.title, week: p.week ? String(p.week) : "", month: p.month, unlock_on: p.fixed_date ?? "", included: p.included, is_paid: p.is_paid, price: p.price })));
  }, [c.path]);
  useEffect(() => {
    const t = setTimeout(() => setTerm(q.trim()), 300);
    return () => clearTimeout(t);
  }, [q]);
  const options = useQuery({ queryKey: ["mentorship-course-options", term], queryFn: () => classApi.courseOptions(term) });
  const save = useMutation({
    mutationFn: () =>
      classApi.setCourses(
        c.id,
        items.map((i) => ({ course_id: i.course_id, week: i.week ? Number(i.week) : null, month: i.week ? null : i.month, unlock_on: i.unlock_on || null, included: i.included }))
      ),
    onSuccess: async (d) => {
      qc.setQueryData(["mentorship-class", c.id], d);
      await qc.invalidateQueries({ queryKey: ["mentorship-class", c.id] });
      toast.success("Learning path saved — learners see it at once.");
    },
    onError: (e) => toast.error(getApiErrorMessage(e, "Could not save the path")),
  });
  const set = (i: number, patch: Partial<Item>) => setItems((xs) => xs.map((x, k) => (k === i ? { ...x, ...patch } : x)));
  const move = (i: number, d: -1 | 1) =>
    setItems((xs) => {
      const j = i + d;
      if (j < 0 || j >= xs.length) return xs;
      const out = xs.slice();
      [out[i], out[j]] = [out[j], out[i]];
      return out;
    });
  const add = (o: CourseOption) => {
    if (items.some((i) => i.course_id === o.id)) return toast.message("Already in the path");
    const last = Math.max(0, ...items.map((i) => Number(i.week) || 0));
    setItems((xs) => [...xs, { course_id: o.id, title: o.title, week: String(last + 1), month: null, unlock_on: "", included: false, is_paid: true }]);
  };
  const dirty = useMemo(
    () => JSON.stringify(items.map((i) => [i.course_id, i.week, i.unlock_on, i.included])) !== JSON.stringify(c.path.map((p) => [p.course_id, p.week ? String(p.week) : "", p.fixed_date ?? "", p.included])),
    [items, c.path]
  );
  return (
    <div className="grid gap-5 xl:grid-cols-[minmax(0,1fr)_340px]">
      <div className="min-w-0 space-y-3">
        <p className="m-0 text-[13.5px] leading-6 text-lb-soft">
          Existing courses are reused, never copied — a course keeps its own learners and content. Each course opens in its week (week 1 = the start date{c.starts_on ? `, ${shortDate(c.starts_on)}` : ""}) or on a fixed date, and only once the learner has finished the course before it. &quot;Included&quot; courses open free on their date; the others are bought by the learner (one purchase counts for every class).
        </p>
        {!items.length ? (
          <Empty>No course yet — add courses from the list.</Empty>
        ) : (
          <ol className="m-0 list-none space-y-2 p-0">
            {items.map((i, k) => (
              <li key={i.course_id} className="rounded-2xl border border-lb-line bg-lb-card p-3">
                <div className="flex items-center gap-2">
                  <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-lb-muted text-[13px] font-extrabold">{String(k + 1).padStart(2, "0")}</span>
                  <p className="m-0 min-w-0 flex-1 truncate text-[14.5px] font-semibold">{i.title}</p>
                  <Button size="icon" variant="ghost" className="h-8 w-8" onClick={() => move(k, -1)} disabled={k === 0} aria-label="Up">
                    <ArrowUp className="h-4 w-4" />
                  </Button>
                  <Button size="icon" variant="ghost" className="h-8 w-8" onClick={() => move(k, 1)} disabled={k === items.length - 1} aria-label="Down">
                    <ArrowDown className="h-4 w-4" />
                  </Button>
                  <Button size="icon" variant="ghost" className="h-8 w-8 text-destructive" onClick={() => setItems((xs) => xs.filter((_, x) => x !== k))} aria-label="Remove">
                    <Trash2 className="h-4 w-4" />
                  </Button>
                </div>
                <div className="mt-2.5 grid grid-cols-2 gap-2.5 sm:grid-cols-[110px_160px_1fr]">
                  <div className="space-y-1">
                    <Label className="text-[11.5px]">Week</Label>
                    <Input type="number" min={1} max={260} value={i.week} onChange={(e) => set(k, { week: e.target.value })} className="h-9" placeholder={i.month ? `was month ${i.month}` : ""} />
                  </div>
                  <div className="space-y-1">
                    <Label className="text-[11.5px]">Fixed date (optional)</Label>
                    <Input type="date" value={i.unlock_on} onChange={(e) => set(k, { unlock_on: e.target.value })} className="h-9" />
                  </div>
                  <label className="col-span-2 flex items-center justify-between gap-3 rounded-lg border px-3 py-1.5 sm:col-span-1">
                    <span className="text-[12.5px]">
                      <span className="block font-semibold">Included in the class</span>
                      <span className="block text-lb-soft">
                        {i.included ? "Opens free on its date" : c.can_see_money && i.price ? `Learner pays $${i.price.toFixed(2)}` : i.is_paid ? "Learner buys it" : "Free course"}
                      </span>
                    </span>
                    <Switch checked={i.included} onCheckedChange={(v) => set(k, { included: v })} />
                  </label>
                </div>
                {!dirty && c.path[k]?.unlock_on ? (
                  <p className="m-0 mt-2 text-[12px] text-lb-soft">
                    Scheduled {shortDate(c.path[k].unlock_on)}
                    {c.path[k].closes_on ? ` – ${shortDate(c.path[k].closes_on)}` : " onwards"}
                  </p>
                ) : null}
              </li>
            ))}
          </ol>
        )}
        <div className="flex justify-end">
          <Button onClick={() => save.mutate()} disabled={!dirty || save.isPending} className="bg-lb-navy text-white hover:bg-lb-navy/90">
            {save.isPending ? <Loader2 className="h-4 w-4 animate-spin" /> : null} Save the learning path
          </Button>
        </div>
      </div>
      <aside className="space-y-2.5 rounded-2xl border border-lb-line bg-lb-card p-3.5 xl:sticky xl:top-24 xl:self-start">
        <p className="m-0 font-semibold">Add a course</p>
        <div className="relative">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-lb-soft" />
          <Input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search courses" className="h-10 pl-9" />
        </div>
        <div className="max-h-[420px] space-y-1.5 overflow-y-auto">
          {options.isLoading ? (
            <Skeleton className="h-12 rounded-xl" />
          ) : (
            (options.data ?? []).map((o) => (
              <button key={o.id} type="button" onClick={() => add(o)} className="flex w-full items-center gap-2.5 rounded-xl border p-2 text-left hover:bg-lb-muted">
                <Plus className="h-4 w-4 shrink-0 text-lb-orange" />
                <span className="min-w-0 flex-1">
                  <span className="block truncate text-[13.5px] font-semibold">{o.title}</span>
                  <span className="block truncate text-[11.5px] text-lb-soft">
                    {o.instructor_name ?? ""}
                    {o.status !== "published" ? ` · ${o.status}` : ""}
                  </span>
                </span>
              </button>
            ))
          )}
        </div>
      </aside>
    </div>
  );
}

// ───────────────────────── Schedule (live sessions of this class only) ─────────────────────────

function SessionForm({ courseId, open, onClose, edit, now: startNow }: { courseId: string; open: boolean; onClose: () => void; edit: LiveSession | null; now?: boolean }) {
  const qc = useQueryClient();
  const google = useQuery({ queryKey: ["google-status"], queryFn: () => liveApi.googleStatus().then((r) => r.data), enabled: open });
  const [title, setTitle] = useState("");
  const [start, setStart] = useState("");
  const [duration, setDuration] = useState("60");
  const [repeat, setRepeat] = useState("1");
  const [link, setLink] = useState("");
  useEffect(() => {
    if (!open) return;
    const local = (d: Date) => new Date(d.getTime() - d.getTimezoneOffset() * 60_000).toISOString().slice(0, 16);
    setTitle(edit?.title ?? (startNow ? "Live class" : ""));
    setStart(edit ? local(new Date(edit.starts_at)) : startNow ? local(new Date(Date.now() + 60_000)) : "");
    setDuration(String(edit?.duration_min ?? 60));
    setRepeat("1");
    setLink(edit?.meet_url ?? "");
  }, [open, edit, startNow]);
  const needsLink = !google.data?.connected && !edit;
  const meet = normalizeMeetUrl(link);
  const save = useMutation({
    mutationFn: async () => {
      const startsAt = new Date(start).toISOString();
      if (edit) return liveApi.update(edit.id, { title, starts_at: startsAt, duration_min: Number(duration), ...(link.trim() ? { meet_url: meet ?? link } : {}) });
      return liveApi.create(courseId, { title, starts_at: startsAt, duration_min: Number(duration), repeat_weeks: Number(repeat), meet_url: needsLink && meet ? meet : undefined });
    },
    onSuccess: async () => {
      toast.success(edit ? "Saved — learners are told about a new time" : Number(repeat) > 1 ? `${repeat} weekly sessions scheduled` : "Session scheduled — the class was told");
      await qc.invalidateQueries({ queryKey: ["course-live", courseId] });
      onClose();
    },
    onError: (e) => toast.error(getApiErrorMessage(e, "Could not save the session")),
  });
  return (
    <Dialog open={open} onOpenChange={(v) => !v && !save.isPending && onClose()}>
      <DialogContent className="max-h-[92dvh] w-[calc(100vw-1.5rem)] max-w-[540px] overflow-y-auto p-5">
        <DialogHeader className="text-left">
          <DialogTitle>{edit ? "Reschedule the session" : startNow ? "Start a live session now" : "Schedule a live session"}</DialogTitle>
          <DialogDescription>Only the learners of this class see it and are told.</DialogDescription>
        </DialogHeader>
        <form
          className="grid gap-3 sm:grid-cols-2"
          onSubmit={(e) => {
            e.preventDefault();
            if (!save.isPending) save.mutate();
          }}
        >
          <div className="space-y-1.5 sm:col-span-2">
            <Label>Title</Label>
            <Input value={title} onChange={(e) => setTitle(e.target.value)} maxLength={255} placeholder="Week 3 — Q&A with the mentor" />
          </div>
          <div className="space-y-1.5">
            <Label>Starts (your time)</Label>
            <Input type="datetime-local" value={start} onChange={(e) => setStart(e.target.value)} />
          </div>
          <div className="space-y-1.5">
            <Label>Minutes</Label>
            <Input type="number" min={10} max={480} value={duration} onChange={(e) => setDuration(e.target.value)} />
          </div>
          {!edit && !startNow ? (
            <div className="space-y-1.5 sm:col-span-2">
              <Label>Repeat (set it once)</Label>
              <select value={repeat} onChange={(e) => setRepeat(e.target.value)} className="h-10 w-full rounded-md border bg-background px-3 text-sm">
                <option value="1">Only once</option>
                {[2, 3, 4, 6, 8, 10, 12].map((n) => (
                  <option key={n} value={n}>
                    Every week, {n} sessions
                  </option>
                ))}
              </select>
            </div>
          ) : null}
          {needsLink || edit ? (
            <div className="space-y-1.5 sm:col-span-2">
              <Label>Google Meet link{edit ? " (empty = keep)" : ""}</Label>
              <Input value={link} onChange={(e) => setLink(e.target.value)} placeholder="https://meet.google.com/abc-defg-hij" />
              {needsLink ? (
                <p className="m-0 text-[12px] text-lb-soft">
                  Connect Google in{" "}
                  <Link href="/dashboard/live-sessions" className="underline">
                    Live sessions
                  </Link>{" "}
                  to make links automatically, or paste one.
                </p>
              ) : null}
            </div>
          ) : null}
          <div className="flex justify-end gap-2 border-t pt-3 sm:col-span-2">
            <Button type="button" variant="ghost" onClick={onClose}>
              Cancel
            </Button>
            <Button type="submit" disabled={!title.trim() || !start || save.isPending || (needsLink && !meet)} className="bg-lb-orange text-lb-navy hover:bg-lb-orange/90">
              {save.isPending ? <Loader2 className="h-4 w-4 animate-spin" /> : null} {edit ? "Save" : startNow ? "Start now" : "Schedule"}
            </Button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  );
}

export function ScheduleTab({ c }: { c: ClassDetail }) {
  const qc = useQueryClient();
  const courseId = c.class_course.id;
  const [form, setForm] = useState<{ open: boolean; edit: LiveSession | null; now?: boolean }>({ open: false, edit: null });
  const q = useQuery({ queryKey: ["course-live", courseId], queryFn: () => liveApi.forCourse(courseId).then((r) => r.data.data), refetchInterval: 60_000 });
  const cancel = useMutation({
    mutationFn: (id: string) => liveApi.cancel(id),
    onSuccess: async () => {
      toast.success("Session cancelled — the class was told");
      await qc.invalidateQueries({ queryKey: ["course-live", courseId] });
    },
    onError: (e) => toast.error(getApiErrorMessage(e, "Could not cancel")),
  });
  const upcoming = (q.data ?? []).filter((s) => !s.is_past);
  return (
    <div className="space-y-4">
      <div className="flex flex-wrap gap-2">
        <Button onClick={() => setForm({ open: true, edit: null })} className="bg-lb-navy text-white hover:bg-lb-navy/90">
          <CalendarPlus className="h-4 w-4" /> Schedule (once or every week)
        </Button>
        <Button variant="outline" onClick={() => setForm({ open: true, edit: null, now: true })}>
          <Zap className="h-4 w-4 text-lb-orange" /> Start a session now
        </Button>
      </div>
      {q.isLoading ? (
        <Skeleton className="h-28 rounded-2xl" />
      ) : !upcoming.length ? (
        <Empty>No live session is scheduled for this class.</Empty>
      ) : (
        <div className="divide-y overflow-hidden rounded-2xl border bg-card">
          {upcoming.map((s) => (
            <div key={s.id} className="flex flex-col sm:flex-row sm:items-center">
              <div className="min-w-0 flex-1">
                <SessionRow s={s} staff onCancel={() => window.confirm(`Cancel "${s.title}"?`) && cancel.mutate(s.id)} onChanged={() => qc.invalidateQueries({ queryKey: ["course-live", courseId] })} />
              </div>
              {s.phase !== "live" ? (
                <Button size="sm" variant="ghost" className="m-2 shrink-0" onClick={() => setForm({ open: true, edit: s })}>
                  <Clock className="h-4 w-4" /> Reschedule
                </Button>
              ) : null}
            </div>
          ))}
        </div>
      )}
      <SessionForm courseId={courseId} open={form.open} edit={form.edit} now={form.now} onClose={() => setForm({ open: false, edit: null })} />
    </div>
  );
}

// ───────────────────────── Attendance ─────────────────────────

export function AttendanceTab({ c }: { c: ClassDetail }) {
  const q = useQuery({ queryKey: ["mentorship-class", c.id, "attendance"], queryFn: () => classApi.attendance(c.id) });
  if (q.isLoading) return <Skeleton className="h-48 rounded-2xl" />;
  const a = q.data;
  if (!a || !a.sessions.length) return <Empty>Attendance appears after the first live session (it is recorded when a learner presses Join).</Empty>;
  return (
    <div className="space-y-4">
      <div className="grid gap-3 sm:grid-cols-3">
        <Stat label="Average attendance" value={`${a.average}%`} />
        <Stat label="Live sessions" value={a.sessions.length} />
        <Stat label="Learners" value={a.learners.length} />
      </div>
      <div className="overflow-x-auto rounded-2xl border bg-card">
        <table className="w-full min-w-max border-collapse text-[13px]">
          <thead>
            <tr className="border-b bg-lb-muted/50">
              <th className="sticky left-0 z-10 bg-lb-card px-3 py-2 text-left font-semibold">Learner</th>
              <th className="px-2 py-2 text-right font-semibold">%</th>
              {a.sessions.map((s) => (
                <th key={s.id} className="px-1.5 py-2 text-center font-medium text-lb-soft" title={`${s.title} — ${dateTime(s.starts_at)} — ${s.attended}/${s.class_size}`}>
                  {shortDate(s.starts_at, false)}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {a.learners.map((l) => (
              <tr key={l.registration_id} className="border-b last:border-0">
                <td className="sticky left-0 z-10 max-w-[200px] truncate bg-lb-card px-3 py-2 font-medium">{l.name}</td>
                <td className={cn("px-2 py-2 text-right font-bold tabular-nums", l.percent >= 75 ? "text-success" : l.percent >= 50 ? "text-amber-600" : "text-destructive")}>{l.percent}%</td>
                {l.marks.map((m, i) => (
                  <td key={i} className="px-1.5 py-2 text-center">
                    {m === "present" ? <CheckCircle2 className="mx-auto h-4 w-4 text-success" /> : m === "absent" ? <XCircle className="mx-auto h-4 w-4 text-destructive/70" /> : <span className="text-lb-soft">·</span>}
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}

// ───────────────────────── Payments ─────────────────────────

const PAY_STYLE: Record<PaymentState, [string, string]> = {
  paid: ["Paid", "bg-success/15 text-success"],
  owned: ["Owned", "bg-success/10 text-success"],
  unlocked: ["Opened", "bg-sky-500/15 text-sky-700 dark:text-sky-300"],
  due: ["Due", "bg-amber-500/15 text-amber-700 dark:text-amber-300"],
  waiting: ["After previous", "bg-lb-muted text-lb-ink"],
  upcoming: ["Later", "bg-lb-muted text-lb-soft"],
  locked: ["—", "bg-lb-muted text-lb-soft"],
};

function RecordPayment({ target, onClose, classId }: { target: { reg: string; name: string; course_id: string; title: string; price?: number } | null; onClose: () => void; classId: string }) {
  const refresh = useRefresh(classId);
  const [amount, setAmount] = useState("");
  const [note, setNote] = useState("");
  useEffect(() => {
    if (target) {
      setAmount(target.price ? String(target.price) : "");
      setNote("");
    }
  }, [target]);
  const save = useMutation({
    mutationFn: () => classApi.recordPayment(target!.reg, { course_id: target!.course_id, amount: Number(amount || 0), note: note || undefined }),
    onSuccess: async () => {
      toast.success("Payment recorded — the course is open for the learner.");
      await refresh();
      onClose();
    },
    onError: (e) => toast.error(getApiErrorMessage(e, "Could not record the payment")),
  });
  return (
    <Dialog open={!!target} onOpenChange={(v) => !v && onClose()}>
      <DialogContent className="w-[calc(100vw-1.5rem)] max-w-[420px] p-5">
        <DialogHeader className="text-left">
          <DialogTitle>Record a payment</DialogTitle>
          <DialogDescription>
            {target?.name} — {target?.title}. For money received outside the site (EVC, cash …). It shows in Orders like any sale.
          </DialogDescription>
        </DialogHeader>
        <div className="space-y-3">
          <div className="space-y-1.5">
            <Label>Amount (USD, 0 = free)</Label>
            <Input type="number" min={0} step="0.01" value={amount} onChange={(e) => setAmount(e.target.value)} />
          </div>
          <div className="space-y-1.5">
            <Label>Note (optional)</Label>
            <Input value={note} onChange={(e) => setNote(e.target.value)} maxLength={300} placeholder="EVC 61… — 12 Dec" />
          </div>
          <Button onClick={() => save.mutate()} disabled={save.isPending} className="w-full bg-lb-navy text-white hover:bg-lb-navy/90">
            {save.isPending ? <Loader2 className="h-4 w-4 animate-spin" /> : null} Record and open the course
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}

/** staff: open a course for a learner who paid by hand (no amount — money stays with the admin) */
function ActivateCourse({ target, onClose, classId }: { target: { reg: string; name: string; course_id: string; title: string } | null; onClose: () => void; classId: string }) {
  const refresh = useRefresh(classId);
  const save = useMutation({
    mutationFn: () => classApi.unlock(target!.reg, target!.course_id),
    onSuccess: async () => {
      toast.success("Course activated for the learner.");
      await refresh();
      onClose();
    },
    onError: (e) => toast.error(getApiErrorMessage(e, "Could not activate the course")),
  });
  return (
    <Dialog open={!!target} onOpenChange={(v) => !v && onClose()}>
      <DialogContent className="w-[calc(100vw-1.5rem)] max-w-[420px] p-5">
        <DialogHeader className="text-left">
          <DialogTitle>Activate the course</DialogTitle>
          <DialogDescription>
            {target?.name} — {target?.title}. Do this once the learner has paid by hand (EVC, cash …). The course opens at once; the admin records the amount.
          </DialogDescription>
        </DialogHeader>
        <Button onClick={() => save.mutate()} disabled={save.isPending} className="w-full bg-lb-navy text-white hover:bg-lb-navy/90">
          {save.isPending ? <Loader2 className="h-4 w-4 animate-spin" /> : null} Activate the course
        </Button>
      </DialogContent>
    </Dialog>
  );
}

export function PaymentsTab({ c }: { c: ClassDetail }) {
  const q = useQuery({ queryKey: ["mentorship-class", c.id, "payments"], queryFn: () => classApi.payments(c.id) });
  const [target, setTarget] = useState<{ reg: string; name: string; course_id: string; title: string; price?: number } | null>(null);
  const [activate, setActivate] = useState<{ reg: string; name: string; course_id: string; title: string } | null>(null);
  if (q.isLoading) return <Skeleton className="h-48 rounded-2xl" />;
  const p = q.data;
  if (!p || !p.courses.length) return <Empty>No paid course in the learning path: nothing to collect.</Empty>;
  return (
    <div className="space-y-4">
      <div className="grid gap-3 sm:grid-cols-3">
        <Stat label="Courses paid / owned" value={p.totals.paid} />
        <Stat label="Payments due" value={p.totals.due} />
        <Stat label="Learners" value={p.learners.length} />
      </div>
      <p className="m-0 text-[13px] text-lb-soft">
        A purchase of the course anywhere on Laambad counts here (no double charge).{" "}
        {p.can_see_money
          ? "Press “Due” to record a payment made outside the site — the course opens for the learner."
          : c.can_manage_learners
            ? "Press “Due” to activate a course the learner paid by hand. Amounts are visible to admins only."
            : "Amounts are visible to admins only."}
      </p>
      <div className="overflow-x-auto rounded-2xl border bg-card">
        <table className="w-full min-w-max border-collapse text-[13px]">
          <thead>
            <tr className="border-b bg-lb-muted/50">
              <th className="sticky left-0 z-10 bg-lb-card px-3 py-2 text-left font-semibold">Learner</th>
              {p.courses.map((co) => (
                <th key={co.course_id} className="max-w-[160px] px-2 py-2 text-left font-medium">
                  <span className="block truncate">{co.title}</span>
                  <span className="block text-[11px] font-normal text-lb-soft">
                    {co.week ? `Week ${co.week}` : co.month ? `Month ${co.month}` : ""}
                    {co.price != null ? ` · $${co.price.toFixed(2)}` : ""}
                  </span>
                </th>
              ))}
              {p.can_see_money ? <th className="px-3 py-2 text-right font-semibold">Due</th> : null}
            </tr>
          </thead>
          <tbody>
            {p.learners.map((l) => (
              <tr key={l.registration_id} className="border-b last:border-0">
                <td className="sticky left-0 z-10 max-w-[200px] truncate bg-lb-card px-3 py-2 font-medium">{l.name}</td>
                {l.cells.map((cell) => {
                  const [label, style] = PAY_STYLE[cell.state];
                  const co = p.courses.find((x) => x.course_id === cell.course_id)!;
                  return (
                    <td key={cell.course_id} className="px-2 py-2">
                      {cell.state === "due" && (p.can_see_money || c.can_manage_learners) ? (
                        <button
                          type="button"
                          onClick={() =>
                            p.can_see_money
                              ? setTarget({ reg: l.registration_id, name: l.name, course_id: cell.course_id, title: co.title, price: co.price })
                              : setActivate({ reg: l.registration_id, name: l.name, course_id: cell.course_id, title: co.title })
                          }
                          className={cn("rounded-full px-2 py-0.5 text-[11px] font-bold underline-offset-2 hover:underline", style)}
                        >
                          {label}
                        </button>
                      ) : (
                        <span className={cn("rounded-full px-2 py-0.5 text-[11px] font-bold", style)}>{label}</span>
                      )}
                    </td>
                  );
                })}
                {p.can_see_money ? <td className="px-3 py-2 text-right font-semibold tabular-nums">{l.due_amount ? `$${l.due_amount.toFixed(2)}` : "—"}</td> : null}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <RecordPayment target={target} onClose={() => setTarget(null)} classId={c.id} />
      <ActivateCourse target={activate} onClose={() => setActivate(null)} classId={c.id} />
    </div>
  );
}

// ───────────────────────── Reports ─────────────────────────

function csv(rows: (string | number)[][]) {
  return rows.map((r) => r.map((v) => `"${String(v).replace(/"/g, '""')}"`).join(",")).join("\n");
}

export function ReportsTab({ c }: { c: ClassDetail }) {
  const q = useQuery({ queryKey: ["mentorship-class", c.id, "reports"], queryFn: () => classApi.reports(c.id) });
  if (q.isLoading) return <Skeleton className="h-64 rounded-2xl" />;
  const r = q.data;
  if (!r) return <Empty>No report yet.</Empty>;
  const download = () => {
    const rows: (string | number)[][] = [
      ["Class", c.title],
      [],
      ["Enrollment", "Waiting", r.enrollment.pending, "Accepted", r.enrollment.accepted, "Declined", r.enrollment.declined, "Added by team", r.enrollment.added_by_staff],
      ["Attendance", "Sessions", r.attendance.sessions, "Average %", r.attendance.average],
      ["Progress", "Average completion %", r.progress.average_completion],
      ["Payments", "Paid", r.payments.paid, "Due", r.payments.due, "Opened by team", r.payments.unlocked_by_staff],
      ["Engagement", "Messages (30 days)", r.engagement.messages_30d, "Learners posting", r.engagement.learners_posting_30d, "Announcements", r.engagement.announcements, "Active (7 days)", r.engagement.active_learners_7d],
      [],
      ["Course", "Week", "Completed", "In progress", "Not started", "Waiting payment", "Learners"],
      ...r.completion.map((x) => [x.title, x.week ?? (x.month ? `month ${x.month}` : ""), x.completed, x.in_progress, x.not_started, x.waiting_payment, x.learners]),
    ];
    const url = URL.createObjectURL(new Blob([csv(rows)], { type: "text/csv;charset=utf-8" }));
    const a = document.createElement("a");
    a.href = url;
    a.download = `${c.slug}-report.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };
  return (
    <div className="space-y-5">
      <div className="flex justify-end">
        <Button variant="outline" onClick={download}>
          <Download className="h-4 w-4" /> Download CSV
        </Button>
      </div>
      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        <Stat label="Learners" value={r.enrollment.accepted} hint={`${r.enrollment.pending} waiting · ${r.enrollment.added_by_staff} added by the team${r.enrollment.seats ? ` · ${r.enrollment.seats} seats` : ""}`} />
        <Stat label="Average attendance" value={`${r.attendance.average}%`} hint={`${r.attendance.sessions} live sessions`} />
        <Stat label="Average progress" value={`${r.progress.average_completion}%`} hint="course-based completion" />
        <Stat label="Payments" value={`${r.payments.paid} paid`} hint={`${r.payments.due} due · ${r.payments.unlocked_by_staff} opened by the team`} />
      </div>
      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        <Stat label="Messages (30 days)" value={r.engagement.messages_30d} hint={`${r.engagement.learners_posting_30d} learners wrote`} />
        <Stat label="Announcements" value={r.engagement.announcements} />
        <Stat label="Active learners (7 days)" value={r.engagement.active_learners_7d} />
        <Stat label="Confirmed WhatsApp numbers" value={r.enrollment.verified_phones} />
      </div>
      {r.completion.length ? (
        <div className="overflow-x-auto rounded-2xl border bg-card">
          <table className="w-full min-w-[620px] border-collapse text-[13px]">
            <thead>
              <tr className="border-b bg-lb-muted/50 text-left">
                <th className="px-3 py-2 font-semibold">Course</th>
                <th className="px-3 py-2 font-semibold">Completed</th>
                <th className="px-3 py-2 font-semibold">In progress</th>
                <th className="px-3 py-2 font-semibold">Not started</th>
                <th className="px-3 py-2 font-semibold">Waiting payment</th>
                <th className="w-[160px] px-3 py-2 font-semibold">Completion</th>
              </tr>
            </thead>
            <tbody>
              {r.completion.map((x) => (
                <tr key={x.course_id} className="border-b last:border-0">
                  <td className="max-w-[260px] truncate px-3 py-2 font-medium">
                    {x.week ? <span className="mr-1.5 text-lb-soft">W{x.week}</span> : x.month ? <span className="mr-1.5 text-lb-soft">M{x.month}</span> : null}
                    {x.title}
                  </td>
                  <td className="px-3 py-2 tabular-nums">{x.completed}</td>
                  <td className="px-3 py-2 tabular-nums">{x.in_progress}</td>
                  <td className="px-3 py-2 tabular-nums">{x.not_started}</td>
                  <td className="px-3 py-2 tabular-nums">{x.waiting_payment}</td>
                  <td className="px-3 py-2">
                    <Bar value={x.learners ? (x.completed / x.learners) * 100 : 0} tone="green" className="h-1.5" />
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : null}
    </div>
  );
}

// ───────────────────────── Automated reminders (Settings) ─────────────────────────

export function RemindersCard({ c }: { c: ClassDetail }) {
  const qc = useQueryClient();
  const [s, setS] = useState<ReminderSettings>(c.reminders);
  useEffect(() => setS(c.reminders), [c.reminders]);
  const save = useMutation({
    mutationFn: () => classApi.saveReminders(c.id, s),
    onSuccess: async () => {
      toast.success("Reminders saved");
      await qc.invalidateQueries({ queryKey: ["mentorship-class", c.id] });
    },
    onError: (e) => toast.error(getApiErrorMessage(e, "Could not save")),
  });
  const row = (key: "live" | "payment" | "upcoming" | "ending", title: string, hint: string, icon: React.ReactNode) => (
    <label className="flex items-start justify-between gap-3 rounded-xl border p-3">
      <span className="flex min-w-0 gap-2.5">
        <span className="mt-0.5 text-lb-orange">{icon}</span>
        <span className="min-w-0">
          <span className="block text-sm font-semibold">{title}</span>
          <span className="block text-xs text-lb-soft">{hint}</span>
        </span>
      </span>
      <Switch checked={s[key]} onCheckedChange={(v) => setS((x) => ({ ...x, [key]: v }))} />
    </label>
  );
  return (
    <section className="space-y-3 rounded-2xl border border-lb-line bg-lb-card p-4 sm:p-5">
      <div>
        <h3 className="m-0 text-[16px] font-bold">Automated reminders</h3>
        <p className="m-0 text-[13px] text-lb-soft">Sent every morning (in the bell and by e-mail) to the learners of this class only.</p>
      </div>
      {row("live", "Live sessions", "On the day before and the day of each live session.", <Video className="h-4 w-4" />)}
      {row("payment", "Payment dates", "When a paid course opens and is not bought yet — then weekly, 3 times at most.", <Hourglass className="h-4 w-4" />)}
      <div className="rounded-xl border p-3">
        <label className="flex items-start justify-between gap-3">
          <span className="flex min-w-0 gap-2.5">
            <CalendarPlus className="mt-0.5 h-4 w-4 text-lb-orange" />
            <span className="min-w-0">
              <span className="block text-sm font-semibold">Upcoming courses</span>
              <span className="block text-xs text-lb-soft">A few days before the next course opens.</span>
            </span>
          </span>
          <Switch checked={s.upcoming} onCheckedChange={(v) => setS((x) => ({ ...x, upcoming: v }))} />
        </label>
        {s.upcoming ? (
          <div className="mt-2 flex items-center gap-2 pl-6 text-sm">
            <Input type="number" min={1} max={14} value={s.upcoming_days} onChange={(e) => setS((x) => ({ ...x, upcoming_days: Number(e.target.value) || 1 }))} className="h-8 w-20" />
            days before
          </div>
        ) : null}
      </div>
      {row("ending", "Deadlines", "7 days before the class ends (assignments and lessons to finish). Quiz / assignment reminders also go as usual.", <Clock className="h-4 w-4" />)}
      <div className="flex justify-end">
        <Button onClick={() => save.mutate()} disabled={save.isPending} className="bg-lb-navy text-white hover:bg-lb-navy/90">
          {save.isPending ? <Loader2 className="h-4 w-4 animate-spin" /> : null} Save reminders
        </Button>
      </div>
    </section>
  );
}
