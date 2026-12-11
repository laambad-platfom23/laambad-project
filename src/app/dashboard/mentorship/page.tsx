"use client";

/**
 * A80 (admin) — Mentorship classes: make a program (its page is shared by link only), copy the link, see and
 * accept the registrations, and open the program's hidden class to add live sessions, lessons and quizzes.
 */
import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  CheckCircle2,
  Copy,
  ExternalLink,
  Hourglass,
  Loader2,
  Pencil,
  Settings2,
  Sparkles,
  Trash2,
  Users,
  XCircle,
} from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Skeleton } from "@/components/ui/skeleton";
import { Switch } from "@/components/ui/switch";
import { Textarea } from "@/components/ui/textarea";
import { CourseCoverField } from "@/components/dashboard/course-cover-field";
import { CreateButton, PageHeader } from "@/components/dashboard/page-header";
import { Face } from "@/components/home/lb-ui";
import { useAuthStore } from "@/store/auth-store";
import { userCan } from "@/lib/auth-routing";
import { cn, getApiErrorMessage } from "@/lib/utils";
import { usersApi } from "@/services/api/users";
import {
  mentorshipApi,
  mentorshipLink,
  type MentorshipInput,
  type MentorshipProgram,
  type MentorshipRegistration,
} from "@/services/api/mentorship";

const EMPTY: MentorshipInput = {
  title: "",
  tagline: "",
  description: "",
  covers: "",
  duration: "",
  delivery: "",
  schedule: "",
  starts_on: "",
  seats: "",
  cover_url: "",
  approval: "review",
  is_open: true,
  mentor_id: "",
};

function toInput(p: MentorshipProgram): MentorshipInput {
  return {
    title: p.title,
    slug: p.slug,
    tagline: p.tagline ?? "",
    description: p.description ?? "",
    covers: p.covers ?? "",
    duration: p.duration ?? "",
    delivery: p.delivery ?? "",
    schedule: p.schedule ?? "",
    starts_on: p.starts_on ?? "",
    seats: p.seats ?? "",
    cover_url: p.cover_url ?? "",
    approval: p.approval,
    is_open: p.is_open,
    mentor_id: p.mentor.id,
  };
}

async function copy(slug: string) {
  try {
    await navigator.clipboard.writeText(mentorshipLink(slug));
    toast.success("Link copied — send it to the people you want to invite.");
  } catch {
    toast.message(mentorshipLink(slug));
  }
}

function ProgramForm({ program, open, onClose }: { program: MentorshipProgram | null; open: boolean; onClose: () => void }) {
  const qc = useQueryClient();
  const [f, setF] = useState<MentorshipInput>(EMPTY);
  useEffect(() => {
    if (open) setF(program ? toInput(program) : EMPTY);
  }, [open, program]);
  const set = <K extends keyof MentorshipInput>(k: K, v: MentorshipInput[K]) => setF((x) => ({ ...x, [k]: v }));

  // mentors = instructors and admins
  const mentors = useQuery({
    queryKey: ["mentorship-mentors"],
    enabled: open,
    queryFn: async () => {
      const [a, b] = await Promise.all([usersApi.list(1, 100, { role: "instructor" }), usersApi.list(1, 50, { role: "admin" })]);
      return [...(a.data.data ?? []), ...(b.data.data ?? [])].sort((x, y) => x.name.localeCompare(y.name));
    },
    staleTime: 5 * 60_000,
  });

  const save = useMutation({
    mutationFn: () => {
      const body = { ...f, seats: f.seats === "" ? null : f.seats, mentor_id: f.mentor_id || undefined };
      return program ? mentorshipApi.update(program.id, body) : mentorshipApi.create(body);
    },
    onSuccess: async (p) => {
      toast.success(program ? "Saved" : "Program created — copy its link to share it.");
      await qc.invalidateQueries({ queryKey: ["admin-mentorship"] });
      if (!program) void copy(p.slug);
      onClose();
    },
    onError: (e) => toast.error(getApiErrorMessage(e, "Could not save")),
  });

  return (
    <Dialog open={open} onOpenChange={(v) => !v && !save.isPending && onClose()}>
      <DialogContent className="max-h-[92dvh] w-[calc(100vw-1.5rem)] max-w-[760px] gap-0 overflow-y-auto p-4 sm:p-6">
        <DialogHeader className="pr-8 text-left">
          <DialogTitle>{program ? "Edit mentorship program" : "New mentorship program"}</DialogTitle>
          <DialogDescription>
            The page is shared by its link only. A hidden class is made for it: add live sessions, lessons and quizzes there like in any course.
          </DialogDescription>
        </DialogHeader>
        <form
          className="mt-5 grid gap-4 sm:grid-cols-2"
          onSubmit={(e) => {
            e.preventDefault();
            if (!save.isPending) save.mutate();
          }}
        >
          <div className="space-y-1.5 sm:col-span-2">
            <Label htmlFor="m-title">Program name *</Label>
            <Input id="m-title" required maxLength={255} value={f.title} onChange={(e) => set("title", e.target.value)} placeholder="e.g. Data Analysis Mentorship — Cohort 1" />
          </div>
          <div className="space-y-1.5 sm:col-span-2">
            <Label htmlFor="m-tag">Short line under the name</Label>
            <Input id="m-tag" maxLength={320} value={f.tagline ?? ""} onChange={(e) => set("tagline", e.target.value)} placeholder="8 weeks of live classes with a mentor, for working professionals" />
          </div>
          <div className="space-y-1.5 sm:col-span-2">
            <Label htmlFor="m-desc">About the program</Label>
            <Textarea id="m-desc" rows={4} value={f.description ?? ""} onChange={(e) => set("description", e.target.value)} placeholder="Who it is for, what learners will be able to do at the end…" />
          </div>
          <div className="space-y-1.5 sm:col-span-2">
            <Label htmlFor="m-covers">What it covers (one point per line)</Label>
            <Textarea id="m-covers" rows={5} value={f.covers ?? ""} onChange={(e) => set("covers", e.target.value)} placeholder={"Excel for analysis\nPower BI dashboards\nA final project with feedback"} />
          </div>
          <div className="space-y-1.5 sm:col-span-2">
            <Label htmlFor="m-how">How it will be covered</Label>
            <Textarea id="m-how" rows={3} value={f.delivery ?? ""} onChange={(e) => set("delivery", e.target.value)} placeholder="Two live classes a week on Google Meet, recorded lessons, weekly assignments, one-to-one feedback…" />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="m-dur">Duration</Label>
            <Input id="m-dur" maxLength={160} value={f.duration ?? ""} onChange={(e) => set("duration", e.target.value)} placeholder="8 weeks" />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="m-start">Start date</Label>
            <Input id="m-start" type="date" value={f.starts_on ?? ""} onChange={(e) => set("starts_on", e.target.value)} />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="m-sched">Schedule</Label>
            <Input id="m-sched" maxLength={255} value={f.schedule ?? ""} onChange={(e) => set("schedule", e.target.value)} placeholder="Sat & Tue, 7–9 pm (EAT)" />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="m-seats">Seats (empty = no limit)</Label>
            <Input id="m-seats" type="number" min={1} value={f.seats ?? ""} onChange={(e) => set("seats", e.target.value)} placeholder="30" />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="m-mentor">Mentor</Label>
            <select
              id="m-mentor"
              value={f.mentor_id ?? ""}
              onChange={(e) => set("mentor_id", e.target.value)}
              className="h-10 w-full rounded-xl border border-lb-line bg-lb-card px-3 text-sm"
            >
              <option value="">{program ? program.mentor.name : "Me"}</option>
              {(mentors.data ?? []).map((u) => (
                <option key={u.id} value={u.id}>
                  {u.name}
                </option>
              ))}
            </select>
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="m-appr">Registrations</Label>
            <select
              id="m-appr"
              value={f.approval}
              onChange={(e) => set("approval", e.target.value as MentorshipInput["approval"])}
              className="h-10 w-full rounded-xl border border-lb-line bg-lb-card px-3 text-sm"
            >
              <option value="review">I accept each one</option>
              <option value="auto">Accept at once (the class opens)</option>
            </select>
          </div>
          <CourseCoverField id="m-cover" value={f.cover_url ?? ""} onChange={(u) => set("cover_url", u)} className="sm:col-span-2" />
          <label className="flex items-center justify-between gap-3 rounded-xl border p-3 sm:col-span-2">
            <span>
              <span className="block text-sm font-semibold">Registration open</span>
              <span className="block text-xs text-muted-foreground">Turn off to stop new registrations (the page stays).</span>
            </span>
            <Switch checked={f.is_open} onCheckedChange={(v) => set("is_open", v)} />
          </label>
          <div className="flex flex-col-reverse gap-2 sm:col-span-2 sm:flex-row sm:justify-end">
            <Button type="button" variant="ghost" onClick={onClose} disabled={save.isPending}>
              Cancel
            </Button>
            <Button type="submit" disabled={save.isPending || !f.title.trim()} className="bg-lb-navy text-white hover:bg-lb-navy/90">
              {save.isPending ? <Loader2 className="h-4 w-4 animate-spin" /> : null} {program ? "Save" : "Create program"}
            </Button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  );
}

const STATUS_STYLE: Record<MentorshipRegistration["status"], string> = {
  pending: "bg-amber-500/15 text-amber-700 dark:text-amber-300",
  accepted: "bg-success/15 text-success",
  declined: "bg-destructive/10 text-destructive",
};

function Registrations({ program, onClose }: { program: MentorshipProgram | null; onClose: () => void }) {
  const qc = useQueryClient();
  const [filter, setFilter] = useState<"all" | MentorshipRegistration["status"]>("pending");
  const q = useQuery({
    queryKey: ["admin-mentorship-registrations", program?.id],
    queryFn: () => mentorshipApi.registrations(program!.id),
    enabled: !!program,
  });
  useEffect(() => setFilter("pending"), [program?.id]);
  const decide = useMutation({
    mutationFn: ({ id, action }: { id: string; action: "accept" | "decline" }) => mentorshipApi.decide(id, action),
    onSuccess: async (r) => {
      toast.success(r.status === "accepted" ? "Accepted — the class is open for the learner." : "Declined.");
      await Promise.all([
        qc.invalidateQueries({ queryKey: ["admin-mentorship-registrations", program?.id] }),
        qc.invalidateQueries({ queryKey: ["admin-mentorship"] }),
      ]);
    },
    onError: (e) => toast.error(getApiErrorMessage(e, "Could not save")),
  });
  const rows = useMemo(() => (q.data ?? []).filter((r) => filter === "all" || r.status === filter), [q.data, filter]);
  const n = (s: MentorshipRegistration["status"]) => (q.data ?? []).filter((r) => r.status === s).length;

  return (
    <Dialog open={!!program} onOpenChange={(v) => !v && onClose()}>
      <DialogContent className="max-h-[90dvh] w-[calc(100vw-1.5rem)] max-w-[820px] gap-0 overflow-y-auto p-4 sm:p-6">
        <DialogHeader className="pr-8 text-left">
          <DialogTitle>Registrations</DialogTitle>
          <DialogDescription>{program?.title}</DialogDescription>
        </DialogHeader>
        <div className="lb-no-scrollbar mt-4 overflow-x-auto">
          <div className="inline-flex min-w-max gap-1 rounded-2xl border border-lb-line bg-lb-card p-1">
            {(
              [
                ["pending", `Waiting (${n("pending")})`],
                ["accepted", `Accepted (${n("accepted")})`],
                ["declined", `Declined (${n("declined")})`],
                ["all", `All (${q.data?.length ?? 0})`],
              ] as const
            ).map(([id, label]) => (
              <button
                key={id}
                type="button"
                onClick={() => setFilter(id)}
                className={cn(
                  "rounded-xl px-3.5 py-2 text-[13px] font-semibold transition-colors",
                  filter === id ? "bg-lb-navy text-white dark:bg-lb-orange dark:text-lb-navy" : "text-lb-soft hover:bg-lb-muted hover:text-lb-ink"
                )}
              >
                {label}
              </button>
            ))}
          </div>
        </div>
        <div className="mt-4 space-y-2.5">
          {q.isLoading ? (
            Array.from({ length: 3 }).map((_, i) => <Skeleton key={i} className="h-20 rounded-xl" />)
          ) : !rows.length ? (
            <p className="rounded-xl border border-dashed p-8 text-center text-sm text-muted-foreground">No registrations here.</p>
          ) : (
            rows.map((r) => (
              <div key={r.id} className="flex flex-col gap-3 rounded-xl border p-3.5 sm:flex-row sm:items-start">
                <div className="flex min-w-0 flex-1 items-start gap-3">
                  <Face name={r.user.name} src={r.user.avatar_url} className="h-10 w-10 text-xs" />
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <p className="m-0 font-semibold">{r.user.name}</p>
                      <span className={cn("rounded-full px-2 py-0.5 text-[11px] font-bold uppercase", STATUS_STYLE[r.status])}>{r.status}</span>
                    </div>
                    <p className="m-0 break-all text-[12.5px] text-muted-foreground">
                      {r.user.email}
                      {r.phone ? ` · ${r.phone}` : ""}
                      {r.created_at ? ` · ${new Date(r.created_at).toLocaleDateString("en-GB")}` : ""}
                    </p>
                    {r.motivation ? <p className="m-0 mt-1.5 whitespace-pre-line break-words text-[13.5px]">{r.motivation}</p> : null}
                  </div>
                </div>
                <div className="grid shrink-0 grid-cols-2 gap-2 sm:w-[220px]">
                  {r.status !== "accepted" ? (
                    <Button
                      size="sm"
                      className="h-10 bg-success text-white hover:bg-success/90"
                      disabled={decide.isPending}
                      onClick={() => decide.mutate({ id: r.id, action: "accept" })}
                    >
                      <CheckCircle2 className="h-4 w-4" /> Accept
                    </Button>
                  ) : (
                    <span />
                  )}
                  {r.status !== "declined" ? (
                    <Button
                      size="sm"
                      variant="outline"
                      className="h-10 text-destructive"
                      disabled={decide.isPending}
                      onClick={() => {
                        if (r.status !== "accepted" || window.confirm(`Close the class for ${r.user.name}?`)) decide.mutate({ id: r.id, action: "decline" });
                      }}
                    >
                      <XCircle className="h-4 w-4" /> Decline
                    </Button>
                  ) : null}
                </div>
              </div>
            ))
          )}
        </div>
      </DialogContent>
    </Dialog>
  );
}

export default function AdminMentorshipPage() {
  const user = useAuthStore((s) => s.user);
  const qc = useQueryClient();
  const q = useQuery({ queryKey: ["admin-mentorship"], queryFn: mentorshipApi.list, enabled: userCan(user, "catalog") });
  const [form, setForm] = useState<{ open: boolean; program: MentorshipProgram | null }>({ open: false, program: null });
  const [regs, setRegs] = useState<MentorshipProgram | null>(null);
  const del = useMutation({
    mutationFn: (id: string) => mentorshipApi.remove(id),
    onSuccess: async () => {
      toast.success("The program page is removed (its class and learners stay).");
      await qc.invalidateQueries({ queryKey: ["admin-mentorship"] });
    },
    onError: (e) => toast.error(getApiErrorMessage(e, "Could not remove")),
  });

  if (!userCan(user, "catalog")) return <p className="text-sm text-muted-foreground">Admins only.</p>;

  return (
    <div className="space-y-5">
      <PageHeader
        icon={Sparkles}
        title="Mentorship classes"
        description="Programs shared by link only, with a registration pop-up. Each one has a hidden class for live sessions, lessons and reports."
        actions={<CreateButton onClick={() => setForm({ open: true, program: null })}>New program</CreateButton>}
      />

      {q.isLoading ? (
        <div className="grid gap-4 md:grid-cols-2">
          {Array.from({ length: 2 }).map((_, i) => (
            <Skeleton key={i} className="h-56 rounded-2xl" />
          ))}
        </div>
      ) : q.isError ? (
        <p className="rounded-2xl border p-6 text-sm text-destructive">{getApiErrorMessage(q.error, "Could not load the programs")}</p>
      ) : !q.data?.length ? (
        <div className="rounded-2xl border border-dashed p-10 text-center">
          <Sparkles className="mx-auto h-10 w-10 text-lb-orange" />
          <p className="mt-3 font-semibold">No mentorship programs yet</p>
          <p className="mx-auto mt-1 max-w-md text-sm text-muted-foreground">
            Create one: you get a page link to send to the people you choose. They register in a pop-up, and you accept them here.
          </p>
        </div>
      ) : (
        <div className="grid gap-4 md:grid-cols-2">
          {q.data.map((p) => (
            <article key={p.id} className="flex min-w-0 flex-col rounded-2xl border bg-card p-4 shadow-sm sm:p-5">
              <div className="flex items-start justify-between gap-3">
                <div className="min-w-0">
                  <h3 className="m-0 break-words text-[17px] font-bold leading-snug">{p.title}</h3>
                  <p className="m-0 mt-1 text-[12.5px] text-muted-foreground">
                    Mentor: {p.mentor.name}
                    {p.duration ? ` · ${p.duration}` : ""}
                    {p.starts_on ? ` · starts ${new Date(`${p.starts_on}T00:00:00Z`).toLocaleDateString("en-GB", { timeZone: "UTC" })}` : ""}
                  </p>
                </div>
                <span
                  className={cn(
                    "shrink-0 rounded-full px-2.5 py-1 text-[11px] font-bold uppercase",
                    p.is_open ? "bg-success/15 text-success" : "bg-muted text-muted-foreground"
                  )}
                >
                  {p.is_open ? "Open" : "Closed"}
                </span>
              </div>

              <div className="mt-4 grid grid-cols-3 gap-2 text-center">
                <div className="rounded-xl bg-amber-500/10 p-2.5">
                  <p className="m-0 text-lg font-extrabold tabular-nums">{p.registrations.pending}</p>
                  <p className="m-0 text-[11px] text-muted-foreground">Waiting</p>
                </div>
                <div className="rounded-xl bg-success/10 p-2.5">
                  <p className="m-0 text-lg font-extrabold tabular-nums">{p.registrations.accepted}</p>
                  <p className="m-0 text-[11px] text-muted-foreground">Accepted</p>
                </div>
                <div className="rounded-xl bg-muted p-2.5">
                  <p className="m-0 text-lg font-extrabold tabular-nums">{p.seats == null ? "∞" : p.seats_left}</p>
                  <p className="m-0 text-[11px] text-muted-foreground">Seats left</p>
                </div>
              </div>

              <div className="mt-3 flex min-w-0 items-center gap-2 rounded-xl border bg-muted/40 px-3 py-2">
                <span className="min-w-0 flex-1 truncate font-mono text-[12px] text-muted-foreground">{mentorshipLink(p.slug)}</span>
                <Button size="sm" variant="ghost" className="h-8 shrink-0" onClick={() => copy(p.slug)}>
                  <Copy className="h-3.5 w-3.5" /> Copy
                </Button>
              </div>

              <div className="mt-4 grid grid-cols-2 gap-2 sm:grid-cols-3">
                <Button variant="default" className="h-10 bg-lb-navy text-white hover:bg-lb-navy/90" onClick={() => setRegs(p)}>
                  {p.registrations.pending ? <Hourglass className="h-4 w-4 text-lb-orange" /> : <Users className="h-4 w-4" />} Registrations
                </Button>
                <Button asChild variant="outline" className="h-10">
                  <Link href={`/dashboard/courses/${p.course.id}/builder`}>
                    <Settings2 className="h-4 w-4" /> Class
                  </Link>
                </Button>
                <Button asChild variant="outline" className="h-10">
                  <a href={`/mentorship/${encodeURIComponent(p.slug)}`} target="_blank" rel="noopener noreferrer">
                    <ExternalLink className="h-4 w-4" /> Page
                  </a>
                </Button>
                <Button variant="ghost" className="h-10" onClick={() => setForm({ open: true, program: p })}>
                  <Pencil className="h-4 w-4" /> Edit
                </Button>
                <Button
                  variant="ghost"
                  className="h-10 text-destructive"
                  disabled={del.isPending}
                  onClick={() => window.confirm(`Remove the page of "${p.title}"? Its class and learners stay.`) && del.mutate(p.id)}
                >
                  <Trash2 className="h-4 w-4" /> Remove
                </Button>
              </div>
            </article>
          ))}
        </div>
      )}

      <ProgramForm program={form.program} open={form.open} onClose={() => setForm({ open: false, program: null })} />
      <Registrations program={regs} onClose={() => setRegs(null)} />
    </div>
  );
}
