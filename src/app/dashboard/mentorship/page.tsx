"use client";

/**
 * A80 (admin) — Mentorship classes: make a program (its page is public, listed on /mentorship), copy the link, see and
 * accept the registrations, and open the program's hidden class to add live sessions, lessons and quizzes.
 * A83: "Manage" opens the class workspace (/dashboard/mentorship/<id>); instructors run their own classes here.
 */
import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  CheckCircle2,
  Copy,
  ExternalLink,
  Hourglass,
  LayoutDashboard,
  Pencil,
  Sparkles,
  Trash2,
  Users,
  XCircle,
} from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Skeleton } from "@/components/ui/skeleton";
import { ProgramForm, copyProgramLink } from "@/components/mentorship/program-form";
import { CreateButton, PageHeader } from "@/components/dashboard/page-header";
import { Face } from "@/components/home/lb-ui";
import { useAuthStore } from "@/store/auth-store";
import { isAdminUser, isInstructorUser, isStaffUser } from "@/lib/auth-routing";
import { cn, getApiErrorMessage } from "@/lib/utils";
import {
  mentorshipApi,
  mentorshipLink,
  type MentorshipProgram,
  type MentorshipRegistration,
} from "@/services/api/mentorship";

const STATUS_STYLE: Record<MentorshipRegistration["status"], string> = {
  pending: "bg-amber-500/15 text-amber-700 dark:text-amber-300",
  accepted: "bg-success/15 text-success",
  declined: "bg-destructive/10 text-destructive",
};

function Registrations({ program, onClose, canManage }: { program: MentorshipProgram | null; onClose: () => void; canManage: boolean }) {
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
                {canManage ? (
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
                ) : null}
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
  // only the admin creates and manages classes; staff run the learners; an instructor sees the classes they mentor
  const canManage = isAdminUser(user);
  const canLearners = canManage || isStaffUser(user);
  const q = useQuery({ queryKey: ["admin-mentorship"], queryFn: mentorshipApi.list, enabled: canLearners || isInstructorUser(user) });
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

  if (!canLearners && !isInstructorUser(user)) return <p className="text-sm text-muted-foreground">Only the admin and the instructors of these classes.</p>;

  return (
    <div className="space-y-5">
      <PageHeader
        icon={Sparkles}
        title="Mentorship classes"
        description={
          canManage
            ? "Programs listed on the website (home page and /mentorship), with a registration pop-up. Each one has a hidden class for live sessions, lessons and reports."
            : canLearners
              ? "Accept registrations and activate the courses learners paid for by hand. The admin creates and sets up the classes."
              : "The classes you mentor. The admin creates and manages them; you can follow your learners here."
        }
        actions={canManage ? <CreateButton onClick={() => setForm({ open: true, program: null })}>New program</CreateButton> : undefined}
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
          <p className="mt-3 font-semibold">{canLearners ? "No mentorship programs yet" : "No class is assigned to you yet"}</p>
          <p className="mx-auto mt-1 max-w-md text-sm text-muted-foreground">
            {canLearners
              ? "Create one: you get a page link to send to the people you choose. They register in a pop-up, and you accept them here."
              : "When the admin makes you the mentor of a class, it appears here."}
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
                <Button size="sm" variant="ghost" className="h-8 shrink-0" onClick={() => copyProgramLink(p.slug)}>
                  <Copy className="h-3.5 w-3.5" /> Copy
                </Button>
              </div>

              <div className="mt-4 grid grid-cols-2 gap-2 sm:grid-cols-3">
                <Button variant="default" className="h-10 bg-lb-navy text-white hover:bg-lb-navy/90" onClick={() => setRegs(p)}>
                  {p.registrations.pending ? <Hourglass className="h-4 w-4 text-lb-orange" /> : <Users className="h-4 w-4" />} Registrations
                </Button>
                <Button asChild variant="outline" className="h-10 border-lb-orange/60">
                  <Link href={`/dashboard/mentorship/${p.id}`}>
                    <LayoutDashboard className="h-4 w-4" /> {canManage ? "Manage" : "Open"}
                  </Link>
                </Button>
                <Button asChild variant="outline" className="h-10">
                  <a href={`/mentorship/${encodeURIComponent(p.slug)}`} target="_blank" rel="noopener noreferrer">
                    <ExternalLink className="h-4 w-4" /> Page
                  </a>
                </Button>
                {canManage ? (
                  <>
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
                  </>
                ) : null}
              </div>
            </article>
          ))}
        </div>
      )}

      {canManage ? <ProgramForm program={form.program} open={form.open} onClose={() => setForm({ open: false, program: null })} /> : null}
      <Registrations program={regs} onClose={() => setRegs(null)} canManage={canLearners} />
    </div>
  );
}
