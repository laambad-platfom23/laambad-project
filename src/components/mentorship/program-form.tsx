"use client";

/** A80 / A83 — the form of a mentorship program (new / edit): page text, dates, seats, mentor, registrations. */
import { useEffect, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Loader2 } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { Textarea } from "@/components/ui/textarea";
import { CourseCoverField } from "@/components/dashboard/course-cover-field";
import { useAuthStore } from "@/store/auth-store";
import { userCan } from "@/lib/auth-routing";
import { getApiErrorMessage } from "@/lib/utils";
import { usersApi } from "@/services/api/users";
import { mentorshipApi, mentorshipLink, type MentorshipInput, type MentorshipProgram } from "@/services/api/mentorship";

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
  months: "",
  weeks: "",
  ends_on: "",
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
    months: p.months ?? "",
    weeks: p.weeks ?? "",
    ends_on: p.ends_on ?? "",
  };
}

export async function copyProgramLink(slug: string) {
  try {
    await navigator.clipboard.writeText(mentorshipLink(slug));
    toast.success("Link copied — send it to the people you want to invite.");
  } catch {
    toast.message(mentorshipLink(slug));
  }
}

export function ProgramForm({ program, open, onClose }: { program: MentorshipProgram | null; open: boolean; onClose: () => void }) {
  const qc = useQueryClient();
  const [f, setF] = useState<MentorshipInput>(EMPTY);
  useEffect(() => {
    if (open) setF(program ? toInput(program) : EMPTY);
  }, [open, program]);
  const set = <K extends keyof MentorshipInput>(k: K, v: MentorshipInput[K]) => setF((x) => ({ ...x, [k]: v }));

  // mentors = instructors and admins (only the team chooses; an instructor mentors their own classes)
  const team = userCan(useAuthStore((s) => s.user), "catalog");
  const mentors = useQuery({
    queryKey: ["mentorship-mentors"],
    enabled: open && team,
    queryFn: async () => {
      const [a, b] = await Promise.all([usersApi.list(1, 100, { role: "instructor" }), usersApi.list(1, 50, { role: "admin" })]);
      return [...(a.data.data ?? []), ...(b.data.data ?? [])].sort((x, y) => x.name.localeCompare(y.name));
    },
    staleTime: 5 * 60_000,
  });

  const save = useMutation({
    mutationFn: () => {
      // a length in weeks replaces the old one in months
      const weeks = f.weeks === "" || f.weeks == null ? null : f.weeks;
      const body = { ...f, seats: f.seats === "" ? null : f.seats, weeks, months: weeks ? null : f.months === "" ? null : f.months, mentor_id: f.mentor_id || undefined };
      return program ? mentorshipApi.update(program.id, body) : mentorshipApi.create(body);
    },
    onSuccess: async (p) => {
      toast.success(program ? "Saved" : "Program created — copy its link to share it.");
      await qc.invalidateQueries({ queryKey: ["admin-mentorship"] });
      await qc.invalidateQueries({ queryKey: ["mentorship-class"] });
      if (!program) void copyProgramLink(p.slug);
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
            The page is public: it is listed on the home page and on /mentorship. A hidden class is made for it: add live sessions, lessons and quizzes there like in any course.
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
            <Label htmlFor="m-weeks">Length (weeks)</Label>
            <Input id="m-weeks" type="number" min={1} max={260} value={f.weeks ?? ""} onChange={(e) => set("weeks", e.target.value)} placeholder="12" />
            {!f.weeks && f.months ? <p className="m-0 text-[12px] text-lb-soft">Set up as {f.months} months — enter the length in weeks.</p> : null}
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="m-end">End date (empty = start + length)</Label>
            <Input id="m-end" type="date" value={f.ends_on ?? ""} onChange={(e) => set("ends_on", e.target.value)} />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="m-sched">Schedule</Label>
            <Input id="m-sched" maxLength={255} value={f.schedule ?? ""} onChange={(e) => set("schedule", e.target.value)} placeholder="Sat & Tue, 7–9 pm (EAT)" />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="m-seats">Seats (empty = no limit)</Label>
            <Input id="m-seats" type="number" min={1} value={f.seats ?? ""} onChange={(e) => set("seats", e.target.value)} placeholder="30" />
          </div>
          <div className={team ? "space-y-1.5" : "hidden"}>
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

