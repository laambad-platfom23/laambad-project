"use client";

import Link from "next/link";
import { useParams } from "next/navigation";
import { useQuery } from "@tanstack/react-query";
import { BookOpen, CheckCircle2, RotateCcw, XCircle } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { examPrepApi, QUESTION_TYPE_LABEL, type ReviewedQuestion } from "@/services/api/exam-prep";
import { cn } from "@/lib/utils";

/** A20: the result of an exam prep attempt, with every right answer and the explanations. */
export default function ExamPrepResultPage() {
  const { attemptId } = useParams<{ attemptId: string }>();
  const q = useQuery({ queryKey: ["exam-prep-result", attemptId], queryFn: () => examPrepApi.result(attemptId).then((r) => r.data) });
  const r = q.data;
  if (q.isLoading) {
    return (
      <div className="mx-auto max-w-3xl px-4 py-10">
        <Skeleton className="h-64 rounded-2xl" />
      </div>
    );
  }
  if (!r) return <p className="px-4 py-20 text-center text-muted-foreground">Result not found.</p>;
  const right = r.questions.filter((x) => x.correct).length;
  return (
    <div className="mx-auto max-w-3xl px-4 py-8 sm:py-12">
      <div className={cn("rounded-2xl p-6 text-center text-white sm:p-8", r.passed ? "bg-emerald-600" : "bg-brand-navy")}>
        <p className="text-sm text-white/80">{r.title}</p>
        <p className="mt-2 text-6xl font-black tabular-nums">{r.percent}%</p>
        <p className="mt-1 text-lg font-semibold">
          {r.passed
            ? "Passed — well done!"
            : r.timed_out
              ? "Time ran out — submitted after the time limit, so it does not count as passed"
              : `Not passed yet (pass mark ${r.pass_percent}%)`}
        </p>
        <p className="mt-1 text-sm text-white/80">
          {right} of {r.questions.length} right · {r.score}/{r.max_score} points
        </p>
        <div className="mt-5 flex flex-wrap justify-center gap-2">
          <Button asChild className="bg-white text-brand-navy hover:bg-white/90">
            <Link href={`/exam-prep/${encodeURIComponent(r.slug)}/take`}>
              <RotateCcw className="mr-2 h-4 w-4" /> Try again
            </Link>
          </Button>
          <Button asChild variant="outline" className="border-white/50 bg-transparent text-white hover:bg-white/10">
            <Link href={`/exam-prep/${encodeURIComponent(r.slug)}`}>Back to the exam</Link>
          </Button>
        </div>
      </div>

      <h2 className="mb-3 mt-8 text-lg font-semibold">Answers</h2>
      <div className="space-y-3">
        {r.questions.map((x, k) => (
          <ReviewCard key={x.id} q={x} n={k + 1} />
        ))}
      </div>
    </div>
  );
}

function ReviewCard({ q, n }: { q: ReviewedQuestion; n: number }) {
  return (
    <div className={cn("rounded-xl border-l-4 border bg-card p-4", q.correct ? "border-l-emerald-500" : "border-l-destructive")}>
      <div className="flex items-start gap-2">
        {q.correct ? <CheckCircle2 className="mt-0.5 h-5 w-5 shrink-0 text-emerald-600" /> : <XCircle className="mt-0.5 h-5 w-5 shrink-0 text-destructive" />}
        <div className="min-w-0 flex-1">
          <p className="text-xs text-muted-foreground">
            {n}. {QUESTION_TYPE_LABEL[q.type]}
            {q.section ? ` · ${q.section}` : ""}
          </p>
          <p className="whitespace-pre-line font-semibold">{q.prompt}</p>
          <div className="mt-2 space-y-1 text-sm">
            <Answer q={q} />
          </div>
          {q.explanation ? <p className="mt-2 rounded-lg bg-muted/60 p-2.5 text-sm text-muted-foreground">💡 {q.explanation}</p> : null}
          {q.read_url ? (
            <Link
              href={q.read_url}
              className={cn(
                "mt-2 inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-xs font-semibold transition",
                q.correct ? "bg-muted text-foreground hover:bg-muted/70" : "bg-brand-orange/10 text-brand-orange hover:bg-brand-orange/15"
              )}
            >
              <BookOpen className="h-3.5 w-3.5" /> Read page {q.ref_page} in the book
            </Link>
          ) : q.ref_page ? (
            <p className="mt-2 text-xs text-muted-foreground">Book page {q.ref_page}</p>
          ) : null}
        </div>
      </div>
    </div>
  );
}

function Answer({ q }: { q: ReviewedQuestion }) {
  const g = q.given;
  if (q.type === "true_false") {
    return (
      <>
        <p>Your answer: <b>{typeof g === "boolean" ? (g ? "True" : "False") : "—"}</b></p>
        {!q.correct ? <p className="text-emerald-700 dark:text-emerald-400">Right answer: <b>{q.key.answer ? "True" : "False"}</b></p> : null}
      </>
    );
  }
  if (q.type === "mcq") {
    const opts = q.key.options ?? [];
    const picked = Array.isArray(g) ? (g as number[]) : [];
    const right = q.key.correct ?? [];
    return (
      <ul className="space-y-1">
        {opts.map((o, k) => (
          <li
            key={k}
            className={cn(
              "rounded-md px-2 py-1",
              right.includes(k) ? "bg-emerald-50 font-medium text-emerald-800 dark:bg-emerald-950/40 dark:text-emerald-300" : picked.includes(k) ? "bg-destructive/10 text-destructive" : ""
            )}
          >
            {String.fromCharCode(65 + k)}. {o} {picked.includes(k) ? "← your answer" : ""}
          </li>
        ))}
      </ul>
    );
  }
  if (q.type === "fill_blank") {
    const vals = Array.isArray(g) ? (g as string[]) : [];
    return (
      <ul className="space-y-1">
        {(q.key.answers ?? []).map((alts, k) => (
          <li key={k} className={q.key.each?.[k] ? "text-emerald-700 dark:text-emerald-400" : "text-destructive"}>
            Blank {k + 1}: <b>{vals[k] || "—"}</b>
            {!q.key.each?.[k] ? <span className="text-muted-foreground"> · right: {alts.join(" / ")}</span> : null}
          </li>
        ))}
      </ul>
    );
  }
  const vals = Array.isArray(g) ? (g as string[]) : [];
  return (
    <ul className="space-y-1">
      {(q.key.pairs ?? []).map((p, k) => (
        <li key={k} className={q.key.each?.[k] ? "text-emerald-700 dark:text-emerald-400" : "text-destructive"}>
          {p.left} → <b>{vals[k] || "—"}</b>
          {!q.key.each?.[k] ? <span className="text-muted-foreground"> · right: {p.right}</span> : null}
        </li>
      ))}
    </ul>
  );
}
