"use client";

/**
 * A36 / A45 / A52 — lesson minutes from VdoCipher:
 *  - "Update lesson minutes": reads the real length of every VdoCipher lesson again and fixes the ones that
 *    differ — for ONE course (chosen in the list, or the course open in the Course Builder) or for all courses
 *    (admins); runs batch after batch until done, with progress;
 *  - "Fill missing only": only lessons without minutes, all courses (also done every night automatically).
 */
import { useRef, useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { Clock, Loader2, RefreshCw, Square } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { coursesApi } from "@/services/api/courses";
import { decodeHtmlEntities } from "@/lib/html-entities";
import { getApiErrorMessage } from "@/lib/utils";

const ALL = "__all__";

export function LessonMinutesTool({ courseId }: { courseId?: string } = {}) {
  const qc = useQueryClient();
  const [busy, setBusy] = useState<null | "run" | "missing">(null);
  const [progress, setProgress] = useState<{ checked: number; updated: number; failed: number; total: number; left: number } | null>(null);
  const [picked, setPicked] = useState<string>("");
  const stop = useRef(false);

  // admin pages: pick one course (or all); in the Course Builder the course is fixed
  const { data: courseList } = useQuery({
    queryKey: ["lesson-minutes-courses"],
    queryFn: async () => {
      // the list gives at most 100 per page
      const all = [];
      for (let page = 1; page <= 5; page++) {
        const rows = (await coursesApi.list(page, 100)).data.data ?? [];
        all.push(...rows);
        if (rows.length < 100) break;
      }
      return all;
    },
    enabled: !courseId,
    staleTime: 5 * 60_000,
  });
  const options = [...(courseList ?? [])]
    .map((c) => ({ id: c.id, title: decodeHtmlEntities(c.title) }))
    .sort((a, b) => a.title.localeCompare(b.title));
  const target = courseId ?? (picked === ALL ? null : picked || undefined);

  const run = async () => {
    if (target === undefined) return toast.error("Choose a course first");
    setBusy("run");
    stop.current = false;
    const sum = { checked: 0, updated: 0, failed: 0, total: 0, left: 0 };
    let cursor: string | null = null;
    try {
      for (let i = 0; i < 400 && !stop.current; i++) {
        const r: Awaited<ReturnType<typeof coursesApi.refreshVideoDurations>>["data"] = (await coursesApi.refreshVideoDurations(cursor, target)).data;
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
          : sum.total === 0
            ? "This course has no VdoCipher lessons"
            : `Lesson minutes checked: ${sum.updated} updated${sum.failed ? `, ${sum.failed} videos not found on VdoCipher` : ""}`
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
          <Clock className="h-4 w-4 text-brand" />
          {courseId ? "Lesson minutes: read each VdoCipher video's real length in this course." : "Lesson minutes: read each VdoCipher video's real length."}
        </p>
        <div className="flex flex-wrap items-center gap-2">
          {!courseId ? (
            <select
              className="h-9 max-w-[16rem] rounded-md border border-input bg-background px-2 text-sm"
              value={picked}
              disabled={!!busy}
              onChange={(e) => {
                setPicked(e.target.value);
                setProgress(null);
              }}
              aria-label="Course"
            >
              <option value="">Choose a course…</option>
              {options.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.title}
                </option>
              ))}
              <option value={ALL}>All courses (takes long)</option>
            </select>
          ) : null}
          {busy === "run" ? (
            <Button size="sm" variant="outline" onClick={() => (stop.current = true)}>
              <Square className="h-3.5 w-3.5" /> Stop
            </Button>
          ) : (
            <Button size="sm" onClick={run} disabled={!!busy || target === undefined}>
              <RefreshCw className="h-4 w-4" /> Update lesson minutes
            </Button>
          )}
          {!courseId ? (
            <Button size="sm" variant="outline" onClick={runMissing} disabled={!!busy}>
              {busy === "missing" ? <Loader2 className="h-4 w-4 animate-spin" /> : null} Fill missing only
            </Button>
          ) : null}
        </div>
      </div>
      {progress ? (
        <div className="space-y-1">
          <div className="h-2 overflow-hidden rounded-full bg-muted">
            <div className="h-full rounded-full bg-brand-orange transition-all" style={{ width: `${pct}%` }} />
          </div>
          <p className="text-xs text-muted-foreground">
            {busy === "run" ? <Loader2 className="mr-1 inline h-3 w-3 animate-spin" /> : null}
            {done} of {progress.total} video lessons checked · {progress.updated} updated
            {progress.failed ? ` · ${progress.failed} not found on VdoCipher` : ""}
          </p>
        </div>
      ) : null}
    </div>
  );
}
