"use client";

import { useEffect, useState } from "react";
import { keepPreviousData, useQuery } from "@tanstack/react-query";
import { BrainCircuit, CheckCircle2, Loader2, Search, XCircle } from "lucide-react";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Card, CardContent } from "@/components/ui/card";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Skeleton } from "@/components/ui/skeleton";
import { PaginationBar } from "@/components/ui/pagination-bar";
import { instructorApi, type AttemptRow } from "@/services/api/instructor";
import { quizPlayApi } from "@/services/api/quiz-play";
import { useAuthStore } from "@/store/auth-store";
import { isAdminUser, isStaffUser } from "@/lib/auth-routing";
import { cn, formatDateTime, getApiErrorMessage, getInitials } from "@/lib/utils";

/** Phase 2: every quiz the students of my courses took — score, pass / fail, and each answer. */
export default function QuizAttemptsPage() {
  const user = useAuthStore((s) => s.user);
  const staff = !!user && isStaffUser(user);
  const admin = isAdminUser(user);
  const [course, setCourse] = useState("all");
  const [quiz, setQuiz] = useState("all");
  const [result, setResult] = useState<"all" | "passed" | "failed">("all");
  const [text, setText] = useState("");
  const [q, setQ] = useState("");
  const [page, setPage] = useState(1);
  const [open, setOpen] = useState<AttemptRow | null>(null);
  useEffect(() => {
    const t = setTimeout(() => {
      setQ(text.trim());
      setPage(1);
    }, 300);
    return () => clearTimeout(t);
  }, [text]);

  const { data, isLoading, isFetching } = useQuery({
    queryKey: ["staff-quiz-attempts", course, quiz, result, q, page],
    queryFn: () => instructorApi.quizAttempts({ course, quiz, result, q, page }).then((r) => r.data),
    enabled: staff,
    placeholderData: keepPreviousData,
  });

  if (user && !staff) return <p className="py-16 text-center text-muted-foreground">Instructors only.</p>;
  const s = data?.summary;

  return (
    <div className="space-y-6">
      <div>
        <h1 className="flex items-center gap-2 text-2xl font-bold tracking-tight">
          <BrainCircuit className="h-7 w-7 text-primary" /> Quiz attempts
        </h1>
        <p className="mt-1 text-muted-foreground">
          {admin ? "Every quiz the students took, newest first." : "Every quiz your students took in your courses, newest first."} Open one to see the answers.
        </p>
      </div>

      {data ? (
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
          {[
            ["Attempts", data.total.toLocaleString(), ""],
            ["Passed", (s?.passed ?? 0).toLocaleString(), "text-success"],
            ["Not passed", (s?.failed ?? 0).toLocaleString(), "text-destructive"],
            ["Average score", s?.average_percent == null ? "—" : `${s.average_percent}%`, ""],
          ].map(([label, value, cls]) => (
            <div key={label} className="rounded-xl border bg-card px-4 py-3">
              <p className="text-xs text-muted-foreground">{label}</p>
              <p className={cn("text-xl font-bold tabular-nums", cls)}>{value}</p>
            </div>
          ))}
        </div>
      ) : null}

      <div className="flex flex-wrap items-center gap-2">
        <div className="relative w-full sm:w-64">
          <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
          <Input value={text} onChange={(e) => setText(e.target.value)} placeholder="Search a student" className="pl-9" />
        </div>
        <select
          value={course}
          onChange={(e) => {
            setCourse(e.target.value);
            setQuiz("all");
            setPage(1);
          }}
          className="h-10 w-full rounded-md border bg-background px-3 text-sm sm:w-64"
          aria-label="Course"
        >
          <option value="all">{admin ? "All courses" : "All my courses"}</option>
          {(data?.courses ?? []).map((c) => (
            <option key={c.id} value={c.id}>
              {c.title}
            </option>
          ))}
        </select>
        <select
          value={quiz}
          onChange={(e) => {
            setQuiz(e.target.value);
            setPage(1);
          }}
          className="h-10 w-full rounded-md border bg-background px-3 text-sm sm:w-60"
          aria-label="Quiz"
        >
          <option value="all">All quizzes</option>
          {(data?.quizzes ?? []).map((x) => (
            <option key={x.id} value={x.id}>
              {x.title}
            </option>
          ))}
        </select>
        <div className="flex gap-1.5">
          {(
            [
              ["all", "All"],
              ["passed", "Passed"],
              ["failed", "Not passed"],
            ] as const
          ).map(([k, label]) => (
            <button
              key={k}
              type="button"
              onClick={() => {
                setResult(k);
                setPage(1);
              }}
              className={cn("rounded-full border px-3 py-1.5 text-sm font-medium", result === k ? "border-brand bg-brand text-white" : "hover:bg-muted")}
            >
              {label}
            </button>
          ))}
        </div>
        {isFetching && !isLoading ? <Loader2 className="h-4 w-4 animate-spin text-muted-foreground" /> : null}
      </div>

      {isLoading ? (
        <div className="space-y-2">
          {[1, 2, 3, 4].map((i) => (
            <Skeleton key={i} className="h-16 rounded-xl" />
          ))}
        </div>
      ) : !data?.data.length ? (
        <Card className="border-dashed">
          <CardContent className="py-14 text-center text-sm text-muted-foreground">
            <BrainCircuit className="mx-auto mb-3 h-10 w-10 text-muted-foreground/40" />
            {q || course !== "all" || quiz !== "all" || result !== "all" ? "No attempt matches." : "No quiz attempts on your courses yet."}
          </CardContent>
        </Card>
      ) : (
        <div className="space-y-4">
          <ul className="divide-y overflow-hidden rounded-xl border bg-card">
            {data.data.map((a) => (
              <li key={a.id}>
                <button type="button" onClick={() => setOpen(a)} className="flex w-full items-center gap-3 px-4 py-3 text-left hover:bg-muted/50">
                  <Avatar className="h-9 w-9">
                    {a.student.avatar_url ? <AvatarImage src={a.student.avatar_url} alt="" className="object-cover" /> : null}
                    <AvatarFallback className="text-xs">{getInitials(a.student.name || "?")}</AvatarFallback>
                  </Avatar>
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-sm font-semibold">{a.student.name}</span>
                    <span className="block truncate text-xs text-muted-foreground">
                      {a.quiz.title} · {a.course.title}
                      {a.attempt > 1 ? ` · attempt ${a.attempt}` : ""}
                    </span>
                  </span>
                  <span className="hidden shrink-0 text-right text-xs text-muted-foreground sm:block">
                    {a.score}/{a.max_score} points
                    <span className="block">{formatDateTime(a.finished_at)}</span>
                  </span>
                  <span
                    className={cn(
                      "inline-flex shrink-0 items-center gap-1 rounded-full px-2.5 py-0.5 text-xs font-semibold",
                      a.passed ? "bg-success-soft text-success" : "bg-destructive/10 text-destructive"
                    )}
                  >
                    {a.passed ? <CheckCircle2 className="h-3.5 w-3.5" /> : <XCircle className="h-3.5 w-3.5" />}
                    {Math.round(a.percent)}%
                  </span>
                </button>
              </li>
            ))}
          </ul>
          <PaginationBar page={data.page} pageSize={data.page_size} total={data.total} onPage={setPage} noun="attempts" />
        </div>
      )}

      {open ? <AttemptDialog a={open} onClose={() => setOpen(null)} /> : null}
    </div>
  );
}

/** One attempt: the score and every answer, right or wrong, with the correct answers. */
function AttemptDialog({ a, onClose }: { a: AttemptRow; onClose: () => void }) {
  const { data, isLoading, isError, error } = useQuery({
    queryKey: ["attempt-result", a.id],
    queryFn: () => quizPlayApi.result(a.id).then((r) => r.data),
  });
  return (
    <Dialog open onOpenChange={(o) => !o && onClose()}>
      <DialogContent className="max-h-[90dvh] max-w-2xl overflow-y-auto">
        <DialogHeader>
          <DialogTitle>
            {a.student.name} · {a.quiz.title}
          </DialogTitle>
          <DialogDescription>
            {a.course.title} · attempt {a.attempt} · {formatDateTime(a.finished_at)}
          </DialogDescription>
        </DialogHeader>
        <div className={cn("rounded-xl p-4 text-center", a.passed ? "bg-success-soft" : "bg-destructive/10")}>
          <p className="text-3xl font-extrabold">{Math.round(a.percent)}%</p>
          <p className="text-sm font-semibold">{a.passed ? "Passed" : `Not passed — needs ${a.quiz.pass_percent}%`}</p>
          <p className="text-xs text-muted-foreground">
            {a.score} / {a.max_score} points
          </p>
        </div>
        {isLoading ? (
          <div className="flex justify-center py-6">
            <Loader2 className="h-5 w-5 animate-spin text-muted-foreground" />
          </div>
        ) : isError ? (
          <p className="text-sm text-destructive">{getApiErrorMessage(error, "Could not load the answers")}</p>
        ) : !data?.feedback ? (
          <p className="text-center text-sm text-muted-foreground">This attempt was made on the old site — only the score was kept.</p>
        ) : (
          <div className="space-y-3">
            {data.feedback.map((f, i) => (
              <div key={f.question_id} className={cn("rounded-xl border p-3", f.correct ? "border-success/40" : "border-destructive/40")}>
                <div className="flex items-start gap-2">
                  {f.correct ? <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-success" /> : <XCircle className="mt-0.5 h-4 w-4 shrink-0 text-destructive" />}
                  <p className="text-sm font-medium">{/^\d+\s*[.)]/.test(f.text) ? f.text : `${i + 1}. ${f.text}`}</p>
                </div>
                {f.short ? (
                  <div className="mt-2 space-y-1 pl-6 text-sm">
                    <p className={cn("rounded-lg px-3 py-1.5", f.correct ? "bg-success-soft text-success" : "bg-destructive/10 text-destructive")}>
                      Student&apos;s answer: {f.chosen[0] ? `“${f.chosen[0]}”` : "(no answer)"}
                    </p>
                    {f.options.length ? (
                      <p className="rounded-lg bg-success-soft px-3 py-1.5 text-success">Accepted: {f.options.map((o) => o.text).join(" · ")}</p>
                    ) : null}
                  </div>
                ) : (
                  <ul className="mt-2 space-y-1 pl-6 text-sm">
                    {f.options.map((o) => (
                      <li
                        key={o.key}
                        className={cn(
                          "rounded-lg px-3 py-1.5",
                          o.correct === true && "bg-success-soft font-medium text-success",
                          o.chosen && o.correct === false && "bg-destructive/10 text-destructive"
                        )}
                      >
                        {o.chosen ? "➜ " : ""}
                        {o.text}
                        {o.correct === true ? " ✓" : ""}
                      </li>
                    ))}
                  </ul>
                )}
              </div>
            ))}
            <p className="text-xs text-muted-foreground">➜ = the student&apos;s choice · ✓ = a correct answer</p>
          </div>
        )}
      </DialogContent>
    </Dialog>
  );
}
