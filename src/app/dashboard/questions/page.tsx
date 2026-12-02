"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { keepPreviousData, useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { CheckCircle2, ExternalLink, Loader2, MessageCircleQuestion, Search, Send } from "lucide-react";
import { toast } from "sonner";
import { PageHeader } from "@/components/dashboard/page-header";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { PaginationBar } from "@/components/ui/pagination-bar";
import { growthApi, type StaffQuestion } from "@/services/api/growth";
import { useAuthStore } from "@/store/auth-store";
import { isStaffUser } from "@/lib/auth-routing";
import { cn, getApiErrorMessage } from "@/lib/utils";

const STATUSES = [
  { id: "open", label: "Waiting for an answer" },
  { id: "answered", label: "Answered" },
  { id: "all", label: "All" },
] as const;

const day = (iso: string | null) => (iso ? new Date(iso).toLocaleString("en-GB", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" }) : "");

/**
 * A25 — Q&A management: the lesson questions of all my courses on one page. The student is told when
 * the answer is saved (in-app, e-mail and WhatsApp if they opted in); a new question tells me the same way.
 */
export default function QuestionsPage() {
  const user = useAuthStore((s) => s.user);
  const staff = !!user && isStaffUser(user);
  const [status, setStatus] = useState<string>("open");
  const [course, setCourse] = useState("");
  const [text, setText] = useState("");
  const [q, setQ] = useState("");
  const [page, setPage] = useState(1);
  useEffect(() => {
    const t = setTimeout(() => {
      setQ(text.trim());
      setPage(1);
    }, 300);
    return () => clearTimeout(t);
  }, [text]);
  const list = useQuery({
    queryKey: ["staff-questions", status, course, q, page],
    queryFn: () => growthApi.staffQuestions({ status, course: course || undefined, q: q || undefined, page }).then((r) => r.data),
    enabled: staff,
    placeholderData: keepPreviousData,
  });
  const d = list.data;
  if (user && !staff) return <p className="text-sm text-muted-foreground">Instructors only.</p>;
  return (
    <div className="space-y-5">
      <PageHeader
        icon={MessageCircleQuestion}
        title="Q&A"
        description="Questions your students asked on lessons. Your answer reaches them in the lesson and by notification (e-mail, WhatsApp)."
      />
      <div className="flex flex-wrap items-center gap-2">
        <div className="flex gap-1 rounded-xl border bg-card p-1">
          {STATUSES.map((s) => (
            <button
              key={s.id}
              type="button"
              onClick={() => {
                setStatus(s.id);
                setPage(1);
              }}
              className={cn(
                "rounded-lg px-3 py-1.5 text-sm font-semibold transition",
                status === s.id ? "bg-brand-navy text-white dark:bg-brand-orange" : "text-muted-foreground hover:bg-muted"
              )}
            >
              {s.label}
              {d ? <span className="ml-1.5 opacity-70">{d.counts[s.id as "open" | "answered" | "all"]}</span> : null}
            </button>
          ))}
        </div>
        <select
          value={course}
          onChange={(e) => {
            setCourse(e.target.value);
            setPage(1);
          }}
          className="h-10 max-w-xs rounded-xl border bg-background px-3 text-sm"
        >
          <option value="">All courses</option>
          {(d?.courses ?? []).map((c) => (
            <option key={c.id} value={c.id}>
              {c.title}
            </option>
          ))}
        </select>
        <div className="relative min-w-[200px] flex-1">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
          <Input value={text} onChange={(e) => setText(e.target.value)} placeholder="Search questions, students or courses" className="h-10 rounded-xl pl-9" />
        </div>
      </div>
      {list.isLoading ? (
        <div className="space-y-3">
          {[1, 2, 3].map((i) => (
            <Skeleton key={i} className="h-32 rounded-2xl" />
          ))}
        </div>
      ) : list.isError ? (
        <p className="text-sm text-destructive">{getApiErrorMessage(list.error, "Could not load the questions")}</p>
      ) : !d?.data.length ? (
        <div className="rounded-2xl border border-dashed px-6 py-14 text-center">
          <CheckCircle2 className="mx-auto h-12 w-12 text-emerald-500/50" />
          <p className="mt-3 font-semibold">{status === "open" ? "No question is waiting — well done!" : "No questions here."}</p>
        </div>
      ) : (
        <div className="space-y-3">
          {d.data.map((x) => (
            <QuestionCard key={x.id} x={x} />
          ))}
          <PaginationBar page={d.page} pageSize={d.page_size} total={d.total} onPage={setPage} noun="questions" />
        </div>
      )}
    </div>
  );
}

function QuestionCard({ x }: { x: StaffQuestion }) {
  const qc = useQueryClient();
  const [open, setOpen] = useState(!x.answer);
  const [draft, setDraft] = useState(x.answer ?? "");
  const save = useMutation({
    mutationFn: () => growthApi.answerQuestion(x.id, draft.trim()),
    onSuccess: () => {
      toast.success("Answer saved — the student was told");
      setOpen(false);
      void qc.invalidateQueries({ queryKey: ["staff-questions"] });
      void qc.invalidateQueries({ queryKey: ["staff-open-questions"] });
    },
    onError: (e) => toast.error(getApiErrorMessage(e, "Could not save the answer")),
  });
  return (
    <div className={cn("rounded-2xl border bg-card p-4 shadow-sm", !x.answer && "border-l-4 border-l-brand-orange")}>
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div className="min-w-0">
          <p className="text-xs font-medium text-muted-foreground">
            <span className="font-semibold text-foreground">{x.author_name}</span> · {x.course.title}
            {x.lesson ? ` · ${x.lesson.title}` : ""} · {day(x.created_at)}
          </p>
          <p className="mt-1.5 whitespace-pre-wrap break-words text-[15px] font-medium">{x.body}</p>
        </div>
        <Link href={x.link} className="inline-flex shrink-0 items-center gap-1 text-xs font-semibold text-brand hover:underline">
          Open lesson <ExternalLink className="h-3 w-3" />
        </Link>
      </div>
      {x.answer && !open ? (
        <div className="mt-3 rounded-xl bg-emerald-500/[0.07] p-3 ring-1 ring-emerald-500/20">
          <p className="text-xs font-semibold text-emerald-700 dark:text-emerald-400">Answered {day(x.answered_at)}</p>
          <p className="mt-1 whitespace-pre-wrap text-sm">{x.answer}</p>
          <button type="button" className="mt-1.5 text-xs font-semibold text-muted-foreground hover:text-foreground" onClick={() => setOpen(true)}>
            Edit answer
          </button>
        </div>
      ) : (
        <form
          className="mt-3 space-y-2"
          onSubmit={(e) => {
            e.preventDefault();
            if (draft.trim()) save.mutate();
          }}
        >
          <Textarea value={draft} onChange={(e) => setDraft(e.target.value)} rows={3} placeholder="Write your answer…" maxLength={5000} />
          <div className="flex justify-end gap-2">
            {x.answer ? (
              <Button type="button" variant="ghost" onClick={() => setOpen(false)}>
                Cancel
              </Button>
            ) : null}
            <Button type="submit" disabled={!draft.trim() || save.isPending} className="bg-brand-orange hover:bg-[#d63f1e]">
              {save.isPending ? <Loader2 className="h-4 w-4 animate-spin" /> : <Send className="h-4 w-4" />} {x.answer ? "Update answer" : "Send answer"}
            </Button>
          </div>
        </form>
      )}
    </div>
  );
}
