"use client";

/**
 * A36 / A45 — lesson minutes from VdoCipher (admin):
 *  - "Update all lesson minutes": reads the real length of EVERY VdoCipher lesson in all courses again and
 *    fixes the ones that differ (runs batch after batch until done, with progress);
 *  - "Fill missing only": only lessons without minutes (also done every night automatically).
 */
import { useRef, useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { Clock, Loader2, RefreshCw, Square } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { coursesApi } from "@/services/api/courses";
import { getApiErrorMessage } from "@/lib/utils";

export function LessonMinutesTool() {
  const qc = useQueryClient();
  const [busy, setBusy] = useState<null | "all" | "missing">(null);
  const [progress, setProgress] = useState<{ checked: number; updated: number; failed: number; total: number; left: number } | null>(null);
  const stop = useRef(false);

  const runAll = async () => {
    setBusy("all");
    stop.current = false;
    const sum = { checked: 0, updated: 0, failed: 0, total: 0, left: 0 };
    let cursor: string | null = null;
    try {
      for (let i = 0; i < 400 && !stop.current; i++) {
        const r: Awaited<ReturnType<typeof coursesApi.refreshVideoDurations>>["data"] = (await coursesApi.refreshVideoDurations(cursor)).data;
        sum.checked += r.checked;
        sum.updated += r.updated;
        sum.failed += r.failed;
        sum.total = r.total;
        sum.left = r.left;
        setProgress({ ...sum });
        if (r.done || !r.cursor) break;
        cursor = r.cursor;
      }
      void qc.invalidateQueries();
      toast.success(
        stop.current
          ? `Stopped — ${sum.updated} lessons updated so far`
          : `All lesson minutes checked: ${sum.updated} updated${sum.failed ? `, ${sum.failed} videos not found on VdoCipher` : ""}`
      );
    } catch (e) {
      toast.error(getApiErrorMessage(e, "Could not read the video lengths"));
    } finally {
      setBusy(null);
    }
  };

  const runMissing = async () => {
    setBusy("missing");
    try {
      let filled = 0;
      for (let i = 0; i < 50; i++) {
        const r = (await coursesApi.fillVideoDurations()).data;
        filled += r.filled;
        if (!r.remaining || !r.filled) break;
      }
      void qc.invalidateQueries();
      toast.success(`${filled} missing lesson minutes filled`);
    } catch (e) {
      toast.error(getApiErrorMessage(e, "Could not read the video lengths"));
    } finally {
      setBusy(null);
    }
  };

  const done = progress ? progress.total - progress.left : 0;
  const pct = progress && progress.total ? Math.min(100, Math.round((100 * done) / progress.total)) : 0;
  return (
    <div className="space-y-2 rounded-xl border p-3">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <p className="flex items-center gap-2 text-sm">
          <Clock className="h-4 w-4 text-brand" /> Lesson minutes: read each VdoCipher video&apos;s real length, in all courses.
        </p>
        <div className="flex flex-wrap gap-2">
          {busy === "all" ? (
            <Button size="sm" variant="outline" onClick={() => (stop.current = true)}>
              <Square className="h-3.5 w-3.5" /> Stop
            </Button>
          ) : (
            <Button size="sm" onClick={runAll} disabled={!!busy}>
              <RefreshCw className="h-4 w-4" /> Update all lesson minutes
            </Button>
          )}
          <Button size="sm" variant="outline" onClick={runMissing} disabled={!!busy}>
            {busy === "missing" ? <Loader2 className="h-4 w-4 animate-spin" /> : null} Fill missing only
          </Button>
        </div>
      </div>
      {progress ? (
        <div className="space-y-1">
          <div className="h-2 overflow-hidden rounded-full bg-muted">
            <div className="h-full rounded-full bg-brand-orange transition-all" style={{ width: `${pct}%` }} />
          </div>
          <p className="text-xs text-muted-foreground">
            {busy === "all" ? <Loader2 className="mr-1 inline h-3 w-3 animate-spin" /> : null}
            {done} of {progress.total} video lessons checked · {progress.updated} updated
            {progress.failed ? ` · ${progress.failed} not found on VdoCipher` : ""}
          </p>
        </div>
      ) : null}
    </div>
  );
}
