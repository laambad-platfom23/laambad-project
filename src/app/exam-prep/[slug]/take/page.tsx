"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { ChevronLeft, ChevronRight, Clock, Loader2, Send } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Skeleton } from "@/components/ui/skeleton";
import { examPrepApi, QUESTION_TYPE_LABEL, type StartedAttempt, type StudentQuestion } from "@/services/api/exam-prep";
import { cn, getApiErrorMessage } from "@/lib/utils";

type Answers = Record<string, unknown>;

/** A20: take an exam prep — one question at a time, a question map, the timer, then the result page. */
export default function TakeExamPrepPage() {
  const { slug } = useParams<{ slug: string }>();
  const router = useRouter();
  const qc = useQueryClient();
  const detail = useQuery({ queryKey: ["exam-prep", slug, "take"], queryFn: () => examPrepApi.get(slug).then((r) => r.data) });
  const [attempt, setAttempt] = useState<StartedAttempt | null>(null);
  const [error, setError] = useState<string | null>(null);
  const started = useRef(false);
  const [answers, setAnswers] = useState<Answers>({});
  const [i, setI] = useState(0);

  useEffect(() => {
    if (!detail.data || started.current) return;
    started.current = true;
    // A46: ?unit=<section id> practises one unit; none = the whole exam
    const unit = new URLSearchParams(window.location.search).get("unit");
    examPrepApi
      .start(detail.data.id, unit)
      .then((r) => setAttempt(r.data))
      .catch((e) => setError(getApiErrorMessage(e, "The exam could not be started")));
  }, [detail.data]);

  const submit = useMutation({
    mutationFn: () => examPrepApi.submit(attempt!.attempt_id, answers).then((r) => r.data),
    onSuccess: (r) => {
      qc.setQueryData(["exam-prep-result", r.attempt_id], r);
      qc.invalidateQueries({ queryKey: ["exam-prep", slug] });
      router.replace(`/exam-prep/result/${r.attempt_id}`);
    },
    onError: (e) => toast.error(getApiErrorMessage(e, "Could not submit — try again")),
  });
  const submitRef = useRef(submit.mutate);
  submitRef.current = submit.mutate;

  const left = useCountdown(attempt?.ends_at ?? null, useCallback(() => {
    toast.message("Time is up — your answers are being submitted");
    submitRef.current();
  }, []));

  if (error) {
    return (
      <div className="mx-auto max-w-xl px-4 py-20 text-center">
        <p className="text-muted-foreground">{error}</p>
        <Button asChild variant="outline" className="mt-4">
          <Link href={`/exam-prep/${encodeURIComponent(slug)}`}>Back</Link>
        </Button>
      </div>
    );
  }
  if (!attempt) {
    return (
      <div className="mx-auto max-w-3xl px-4 py-10">
        <Skeleton className="h-80 rounded-2xl" />
      </div>
    );
  }
  const qs = attempt.questions;
  const q = qs[i];
  const answered = (x: StudentQuestion) => isAnswered(x, answers[x.id]);
  const done = qs.filter(answered).length;
  const set = (v: unknown) => setAnswers((a) => ({ ...a, [q.id]: v }));

  return (
    <div className="mx-auto max-w-3xl px-4 py-6 sm:py-10">
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
        <div className="min-w-0">
          <p className="truncate text-sm text-muted-foreground">{attempt.title}</p>
          <p className="text-sm font-semibold">
            Question {i + 1} of {qs.length} · {done} answered
          </p>
        </div>
        {left != null ? (
          <span className={cn("inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 text-sm font-bold tabular-nums", left < 60 ? "bg-destructive/10 text-destructive" : "bg-muted")}>
            <Clock className="h-4 w-4" /> {fmtLeft(left)}
          </span>
        ) : null}
      </div>
      <div className="mb-4 h-1.5 overflow-hidden rounded-full bg-muted">
        <div className="h-full bg-brand transition-all" style={{ width: `${(done / qs.length) * 100}%` }} />
      </div>

      <div className="rounded-2xl border bg-card p-5 shadow-sm sm:p-7">
        <p className="mb-2 text-xs font-semibold uppercase tracking-wide text-brand">
          {QUESTION_TYPE_LABEL[q.type]}
          {q.type === "mcq" && q.multiple ? " · choose all that apply" : ""} · {q.points} pt{q.points === 1 ? "" : "s"}
        </p>
        {q.type !== "fill_blank" ? <p className="whitespace-pre-line text-lg font-semibold leading-relaxed">{q.prompt}</p> : null}
        <div className="mt-5">
          <QuestionInput q={q} value={answers[q.id]} onChange={set} />
        </div>
      </div>

      <div className="mt-4 flex items-center justify-between gap-2">
        <Button variant="outline" disabled={i === 0} onClick={() => setI(i - 1)}>
          <ChevronLeft className="mr-1 h-4 w-4" /> Previous
        </Button>
        {i < qs.length - 1 ? (
          <Button onClick={() => setI(i + 1)}>
            Next <ChevronRight className="ml-1 h-4 w-4" />
          </Button>
        ) : (
          <Button
            className="bg-brand text-white hover:bg-brand-hover"
            disabled={submit.isPending}
            onClick={() => {
              if (done < qs.length && !window.confirm(`${qs.length - done} question(s) have no answer. Submit anyway?`)) return;
              submit.mutate();
            }}
          >
            {submit.isPending ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <Send className="mr-2 h-4 w-4" />} Submit
          </Button>
        )}
      </div>

      <div className="mt-6 flex flex-wrap gap-1.5" aria-label="Questions">
        {qs.map((x, k) => (
          <button
            key={x.id}
            type="button"
            onClick={() => setI(k)}
            className={cn(
              "h-9 w-9 rounded-lg border text-sm font-semibold tabular-nums transition",
              k === i ? "border-brand bg-brand text-white" : answered(x) ? "border-brand/40 bg-brand/10 text-brand" : "hover:bg-muted"
            )}
          >
            {k + 1}
          </button>
        ))}
      </div>
    </div>
  );
}

function isAnswered(q: StudentQuestion, v: unknown) {
  if (q.type === "true_false") return typeof v === "boolean";
  if (q.type === "mcq") return Array.isArray(v) && v.length > 0;
  if (q.type === "fill_blank") return Array.isArray(v) && v.some((x) => String(x ?? "").trim());
  if (q.type === "matching") return Array.isArray(v) && v.some(Boolean);
  return false;
}

function QuestionInput({ q, value, onChange }: { q: StudentQuestion; value: unknown; onChange: (v: unknown) => void }) {
  if (q.type === "true_false") {
    return (
      <div className="grid grid-cols-2 gap-3">
        {[true, false].map((b) => (
          <button
            key={String(b)}
            type="button"
            onClick={() => onChange(b)}
            className={cn("rounded-xl border-2 px-4 py-4 text-lg font-bold transition", value === b ? "border-brand bg-brand/10 text-brand" : "hover:bg-muted")}
          >
            {b ? "True" : "False"}
          </button>
        ))}
      </div>
    );
  }
  if (q.type === "mcq") {
    const picked = Array.isArray(value) ? (value as number[]) : [];
    return (
      <div className="space-y-2">
        {(q.options ?? []).map((o, k) => {
          const on = picked.includes(k);
          return (
            <button
              key={k}
              type="button"
              onClick={() => onChange(q.multiple ? (on ? picked.filter((x) => x !== k) : [...picked, k]) : [k])}
              className={cn("flex w-full items-start gap-3 rounded-xl border-2 px-4 py-3 text-left transition", on ? "border-brand bg-brand/10" : "hover:bg-muted")}
            >
              <span
                className={cn(
                  "mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center border-2 text-[10px] font-bold",
                  q.multiple ? "rounded" : "rounded-full",
                  on ? "border-brand bg-brand text-white" : "border-muted-foreground/40"
                )}
              >
                {on ? "✓" : ""}
              </span>
              <span>
                <b className="mr-1.5 text-muted-foreground">{String.fromCharCode(65 + k)}.</b>
                {o}
              </span>
            </button>
          );
        })}
      </div>
    );
  }
  if (q.type === "fill_blank") {
    const parts = q.prompt.split(/_{3,}/);
    const vals = Array.isArray(value) ? (value as string[]) : [];
    return (
      <p className="text-lg font-semibold leading-[2.6]">
        {parts.map((p, k) => (
          <span key={k}>
            <span className="whitespace-pre-line">{p}</span>
            {k < parts.length - 1 ? (
              <Input
                value={vals[k] ?? ""}
                onChange={(e) => {
                  const next = [...vals];
                  while (next.length < parts.length - 1) next.push("");
                  next[k] = e.target.value;
                  onChange(next);
                }}
                aria-label={`Blank ${k + 1}`}
                className="mx-1 inline-flex h-9 w-40 border-2 border-brand/40 align-middle text-base"
              />
            ) : null}
          </span>
        ))}
      </p>
    );
  }
  // matching: choose the right item for every left item
  const lefts = q.lefts ?? [];
  const rights = q.rights ?? [];
  const vals = Array.isArray(value) ? (value as string[]) : [];
  return (
    <div className="space-y-2.5">
      {lefts.map((l, k) => (
        <div key={k} className="grid items-center gap-2 rounded-xl border p-3 sm:grid-cols-2">
          <span className="font-medium">{l}</span>
          <select
            value={vals[k] ?? ""}
            onChange={(e) => {
              const next = [...vals];
              while (next.length < lefts.length) next.push("");
              next[k] = e.target.value;
              onChange(next);
            }}
            className="h-10 w-full min-w-0 rounded-md border bg-background px-3 text-sm"
          >
            <option value="">Choose…</option>
            {rights.map((r) => (
              <option key={r} value={r}>
                {r}
              </option>
            ))}
          </select>
        </div>
      ))}
    </div>
  );
}

function useCountdown(endsAt: string | null, onEnd: () => void) {
  const [left, setLeft] = useState<number | null>(null);
  const fired = useRef(false);
  useEffect(() => {
    if (!endsAt) return;
    const end = new Date(endsAt).getTime();
    const tick = () => {
      const s = Math.max(0, Math.round((end - Date.now()) / 1000));
      setLeft(s);
      if (s === 0 && !fired.current) {
        fired.current = true;
        onEnd();
      }
    };
    tick();
    const t = setInterval(tick, 1000);
    return () => clearInterval(t);
  }, [endsAt, onEnd]);
  return left;
}

const fmtLeft = (s: number) => `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`;
