"use client";

import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { BarChart3, Clock3, Users } from "lucide-react";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Skeleton } from "@/components/ui/skeleton";
import { liveApi } from "@/services/api/course-features";
import { cn, getInitials } from "@/lib/utils";

const when = (iso: string) => new Date(iso).toLocaleString([], { weekday: "short", day: "numeric", month: "short", hour: "numeric", minute: "2-digit" });
const time = (iso: string | null) => (iso ? new Date(iso).toLocaleTimeString([], { hour: "numeric", minute: "2-digit" }) : "—");

/** A19 — one session's report: who joined, how many of the class, how long it really ran. */
export function LiveReportDialog({ id, onClose }: { id: string; onClose: () => void }) {
  const { data, isLoading } = useQuery({ queryKey: ["live-report", id], queryFn: () => liveApi.report(id).then((r) => r.data) });
  return (
    <Dialog open onOpenChange={(o) => !o && onClose()}>
      <DialogContent className="max-h-[90vh] max-w-2xl overflow-y-auto">
        <DialogHeader>
          <DialogTitle>{data?.session.title ?? "Session report"}</DialogTitle>
          <DialogDescription>{data ? `${data.session.course_title ?? ""} · ${when(data.session.starts_at)}` : "…"}</DialogDescription>
        </DialogHeader>
        {isLoading || !data ? (
          <Skeleton className="h-48 rounded-xl" />
        ) : (
          <div className="space-y-4">
            <div className="grid gap-3 sm:grid-cols-3">
              <Stat icon={Users} label="Joined" value={`${data.attended} / ${data.class_size}`} sub={`${data.attendance_rate}% of the class`} />
              <Stat icon={Clock3} label="Ran for" value={data.actual_minutes != null ? `${data.actual_minutes} min` : "—"} sub={`planned ${data.planned_minutes} min`} />
              <Stat icon={BarChart3} label="Start → end" value={`${time(data.started_at)} – ${time(data.ended_at)}`} sub="real times" />
            </div>
            <div className="overflow-hidden rounded-xl border">
              <div className="grid grid-cols-[minmax(0,1fr)_5rem_5rem_4rem] gap-2 border-b bg-muted/40 px-3 py-2 text-[11px] font-semibold uppercase tracking-wide text-muted-foreground">
                <span>Student</span>
                <span>Joined</span>
                <span>Late</span>
                <span>Times</span>
              </div>
              {!data.attendees.length ? (
                <p className="px-3 py-6 text-center text-sm text-muted-foreground">Nobody joined through Laambad.</p>
              ) : (
                <ul className="divide-y">
                  {data.attendees.map((a) => (
                    <li key={a.first_joined_at + a.name} className="grid grid-cols-[minmax(0,1fr)_5rem_5rem_4rem] items-center gap-2 px-3 py-2 text-sm">
                      <span className="flex min-w-0 items-center gap-2">
                        <Avatar className="h-7 w-7">
                          {a.avatar_url ? <AvatarImage src={a.avatar_url} alt="" className="object-cover" /> : null}
                          <AvatarFallback className="text-[10px]">{getInitials(a.name)}</AvatarFallback>
                        </Avatar>
                        <span className="min-w-0">
                          <span className="block truncate font-medium">{a.name}</span>
                          {a.email ? <span className="block truncate text-xs text-muted-foreground">{a.email}</span> : null}
                        </span>
                      </span>
                      <span className="tabular-nums">{time(a.first_joined_at)}</span>
                      <span className={cn("tabular-nums", a.late_minutes > 10 ? "text-warning" : "text-muted-foreground")}>{a.late_minutes ? `${a.late_minutes} min` : "on time"}</span>
                      <span className="tabular-nums text-muted-foreground">{a.joins}×</span>
                    </li>
                  ))}
                </ul>
              )}
            </div>
            <p className="text-xs text-muted-foreground">
              Attendance counts students who pressed “Join” on Laambad. “Ran for” uses the instructor&apos;s start (Join) and “End session” (or the planned end).
            </p>
          </div>
        )}
      </DialogContent>
    </Dialog>
  );
}

function Stat({ icon: Icon, label, value, sub }: { icon: React.ComponentType<{ className?: string }>; label: string; value: string; sub: string }) {
  return (
    <div className="rounded-xl border bg-card p-3">
      <p className="flex items-center gap-1.5 text-xs font-medium text-muted-foreground">
        <Icon className="h-3.5 w-3.5" /> {label}
      </p>
      <p className="mt-1 text-lg font-bold tabular-nums">{value}</p>
      <p className="text-xs text-muted-foreground">{sub}</p>
    </div>
  );
}

/** A19 — staff: past sessions of my courses with their attendance (admins: every course). */
export function PastSessionsReport() {
  const [open, setOpen] = useState<string | null>(null);
  const { data, isLoading } = useQuery({ queryKey: ["live-staff-report"], queryFn: () => liveApi.staffReport().then((r) => r.data) });
  return (
    <div>
      <div className="mb-2 flex flex-wrap items-end justify-between gap-2">
        <p className="text-sm font-semibold">Past sessions &amp; attendance</p>
        {data ? (
          <p className="text-xs text-muted-foreground">
            {data.sessions} sessions · average attendance {data.average_attendance}% · {data.total_joins} joins
          </p>
        ) : null}
      </div>
      {isLoading ? (
        <Skeleton className="h-24 rounded-xl" />
      ) : !data?.data.length ? (
        <Card className="border-dashed">
          <CardContent className="py-8 text-center text-sm text-muted-foreground">No past sessions yet.</CardContent>
        </Card>
      ) : (
        <div className="overflow-hidden rounded-xl border bg-card">
          <ul className="divide-y">
            {data.data.map((s) => (
              <li key={s.id} className="flex flex-wrap items-center gap-3 px-4 py-3">
                <div className="min-w-0 flex-1">
                  <p className="truncate font-medium">{s.title}</p>
                  <p className="truncate text-xs text-muted-foreground">
                    {s.course_title} · {when(s.starts_at)}
                    {s.series_id ? " · weekly" : ""}
                  </p>
                </div>
                <div className="w-32">
                  <div className="flex justify-between text-xs">
                    <span className="text-muted-foreground">
                      {s.attended}/{s.class_size}
                    </span>
                    <span className="font-semibold">{s.attendance_rate}%</span>
                  </div>
                  <div className="mt-1 h-1.5 overflow-hidden rounded-full bg-muted">
                    <div className="h-full rounded-full bg-brand" style={{ width: `${s.attendance_rate}%` }} />
                  </div>
                </div>
                <span className="w-16 text-right text-xs text-muted-foreground">{s.actual_minutes != null ? `${s.actual_minutes} min` : `${s.duration_min} min`}</span>
                <Button size="sm" variant="outline" onClick={() => setOpen(s.id)}>
                  Report
                </Button>
              </li>
            ))}
          </ul>
        </div>
      )}
      {open ? <LiveReportDialog id={open} onClose={() => setOpen(null)} /> : null}
    </div>
  );
}
