"use client";

import { InstructorName } from "@/components/courses/instructor-name";
import { useMemo, useState } from "react";
import Link from "next/link";
import { useQuery } from "@tanstack/react-query";
import { Clock, FileQuestion, ListChecks, Search } from "lucide-react";
import { Input } from "@/components/ui/input";
import { Skeleton } from "@/components/ui/skeleton";
import { examPrepApi, examPrice, QUESTION_TYPE_LABEL, type ExamPrepCard, type QuestionType } from "@/services/api/exam-prep";
import { useAuthStore } from "@/store/auth-store";
import { ExamCover } from "@/components/exam-prep/exam-cover";

/** A20: the public Exam Prep shelf — practice exams sold like courses and books. */
export default function ExamPrepCatalogPage() {
  const user = useAuthStore((s) => s.user);
  const { data, isLoading } = useQuery({
    queryKey: ["exam-prep-catalog", user?.id ?? "guest"],
    queryFn: () => examPrepApi.list().then((r) => r.data.data),
  });
  const [q, setQ] = useState("");
  const list = useMemo(() => {
    const term = q.trim().toLowerCase();
    return (data ?? []).filter((e) => !term || e.title.toLowerCase().includes(term) || (e.description ?? "").toLowerCase().includes(term));
  }, [data, q]);

  return (
    <div className="mx-auto max-w-6xl px-4 py-10 sm:px-6 lg:py-14">
      <p className="text-sm font-semibold uppercase tracking-wider text-brand">Practice</p>
      <h1 className="mt-1 text-3xl font-extrabold tracking-tight text-brand-navy dark:text-white sm:text-4xl">Exam prep</h1>
      <p className="mt-2 max-w-2xl text-muted-foreground">
        Practice exams with multiple choice, true / false, fill-in-the-blank and matching questions. See your score and the right answers
        with explanations, and try again as often as you like.
      </p>
      <div className="relative mt-6 max-w-md">
        <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
        <Input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search an exam…" className="h-11 rounded-xl pl-9" />
      </div>

      {isLoading ? (
        <div className="mt-8 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
          {Array.from({ length: 6 }).map((_, i) => (
            <Skeleton key={i} className="h-64 rounded-2xl" />
          ))}
        </div>
      ) : !list.length ? (
        <div className="mt-10 rounded-2xl border border-dashed p-10 text-center text-muted-foreground">
          <FileQuestion className="mx-auto mb-3 h-10 w-10 opacity-50" />
          {q ? "No exam matches your search." : "Exam preps are coming soon."}
        </div>
      ) : (
        <div className="mt-8 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
          {list.map((e) => (
            <ExamCard key={e.id} e={e} />
          ))}
        </div>
      )}
    </div>
  );
}

function ExamCard({ e }: { e: ExamPrepCard }) {
  const types = Object.keys(e.question_types) as QuestionType[];
  return (
    <Link
      href={`/exam-prep/${encodeURIComponent(e.slug)}`}
      className="group flex flex-col overflow-hidden rounded-2xl border bg-card shadow-sm transition hover:-translate-y-0.5 hover:shadow-md"
    >
      <ExamCover url={e.cover_url} title={e.title} />
      <div className="flex flex-1 flex-col gap-2 p-4">
        <h2 className="line-clamp-2 font-bold leading-snug group-hover:text-brand">{e.title}</h2>
        {e.instructor_name ? (
          <p className="text-xs text-muted-foreground">
            by <InstructorName id={e.instructor_id} name={e.instructor_name} nested />
          </p>
        ) : null}
        <div className="flex flex-wrap gap-x-3 gap-y-1 text-xs text-muted-foreground">
          <span className="inline-flex items-center gap-1">
            <ListChecks className="h-3.5 w-3.5" /> {e.question_count} questions
          </span>
          {e.time_limit_minutes ? (
            <span className="inline-flex items-center gap-1">
              <Clock className="h-3.5 w-3.5" /> {e.time_limit_minutes} min
            </span>
          ) : null}
        </div>
        {types.length ? (
          <div className="flex flex-wrap gap-1">
            {types.map((t) => (
              <span key={t} className="rounded-full bg-muted px-2 py-0.5 text-[10px] font-medium text-muted-foreground">
                {QUESTION_TYPE_LABEL[t]}
              </span>
            ))}
          </div>
        ) : null}
        <div className="mt-auto flex items-center justify-between pt-2">
          {e.owned ? (
            <span className="text-sm font-semibold text-success">You have it</span>
          ) : (
            <span className="flex items-baseline gap-2">
              <span className="text-lg font-extrabold text-brand-navy dark:text-white">{examPrice(e.effective_price)}</span>
              {e.sale_price != null && e.effective_price < e.price ? (
                <span className="text-xs text-muted-foreground line-through">{examPrice(e.price)}</span>
              ) : null}
            </span>
          )}
          <span className="text-sm font-semibold text-brand">Open →</span>
        </div>
      </div>
    </Link>
  );
}
