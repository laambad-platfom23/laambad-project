"use client";

import { useState } from "react";
import { BarChart3, Repeat, Square, Trash2, Video } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { liveApi, type LiveSession } from "@/services/api/course-features";
import { LiveReportDialog } from "@/components/learning/live-report";
import { cn, getApiErrorMessage } from "@/lib/utils";

function when(s: LiveSession) {
  const d = new Date(s.starts_at);
  return d.toLocaleString([], { weekday: "short", day: "numeric", month: "short", hour: "numeric", minute: "2-digit" });
}

/**
 * One live session: time, course, join button (link from 15 minutes before), cancel for staff.
 * A19: "Join" records the student's attendance; staff can end the session and open its report.
 */
export function SessionRow({ s, staff, onCancel, onChanged }: { s: LiveSession; staff?: boolean; onCancel?: () => void; onChanged?: () => void }) {
  const [report, setReport] = useState(false);
  const [ending, setEnding] = useState(false);
  const live = s.phase ? s.phase === "live" : s.is_live;
  const join = () => {
    // the Meet tab opens right away; attendance is recorded in the background
    liveApi.join(s.id).catch(() => undefined);
  };
  const end = async () => {
    if (!window.confirm(`End "${s.title}" now? Students can no longer join.`)) return;
    setEnding(true);
    try {
      await liveApi.end(s.id);
      toast.success("Session ended");
      onChanged?.();
    } catch (e) {
      toast.error(getApiErrorMessage(e, "Could not end the session"));
    } finally {
      setEnding(false);
    }
  };
  return (
    <div className={cn("flex flex-wrap items-center gap-3 px-4 py-3", live && "bg-success-soft")}>
      <div className={cn("flex h-10 w-10 shrink-0 items-center justify-center rounded-xl", live ? "bg-success text-white" : "bg-brand-soft text-brand")}>
        <Video className="h-5 w-5" />
      </div>
      <div className="min-w-0 flex-1">
        <p className="flex items-center gap-1.5 truncate font-medium">
          {s.title}
          {s.series_id ? (
            <span className="inline-flex items-center gap-0.5 rounded-full bg-muted px-1.5 text-[10px] font-semibold uppercase text-muted-foreground">
              <Repeat className="h-3 w-3" /> weekly
            </span>
          ) : null}
        </p>
        <p className="text-xs text-muted-foreground">
          {s.course_title ? `${s.course_title} · ` : ""}
          {when(s)} · {s.duration_min} min {live ? "· LIVE now" : ""}
        </p>
      </div>
      {s.meet_url && !s.is_past ? (
        <Button asChild size="sm" className={cn(live && "bg-success hover:bg-success/90")}>
          <a href={s.meet_url} target="_blank" rel="noopener noreferrer" onClick={join}>
            {staff ? "Open Google Meet" : "Join on Google Meet"}
          </a>
        </Button>
      ) : s.is_past ? (
        <span className="text-xs text-muted-foreground">Ended</span>
      ) : (
        <span className="text-xs text-muted-foreground">Link opens 15 min before</span>
      )}
      {staff && live && !s.ended_at ? (
        <Button size="sm" variant="outline" onClick={end} disabled={ending}>
          <Square className="h-3.5 w-3.5" /> End session
        </Button>
      ) : null}
      {staff && (live || s.is_past) ? (
        <Button size="sm" variant="outline" onClick={() => setReport(true)}>
          <BarChart3 className="h-4 w-4" /> Report
        </Button>
      ) : null}
      {staff && onCancel && !live && !s.is_past ? (
        <Button size="sm" variant="outline" className="text-destructive" onClick={onCancel} aria-label="Cancel session">
          <Trash2 className="h-4 w-4" />
        </Button>
      ) : null}
      {report ? <LiveReportDialog id={s.id} onClose={() => setReport(false)} /> : null}
    </div>
  );
}
