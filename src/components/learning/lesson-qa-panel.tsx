"use client";

import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { isAxiosError } from "axios";
import { Loader2, MessageCircleQuestion, Send, UserCircle2 } from "lucide-react";
import { lessonQaApi } from "@/services/api/lesson-qa";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { cn } from "@/lib/utils";
import { getApiErrorMessage } from "@/lib/utils";
import { toast } from "sonner";
import { PaginationBar } from "@/components/ui/pagination-bar";

const PAGE_SIZE = 10;

/** D1: the list answers 403 to anyone who is not a member of the course */
const isNotMember = (e: unknown) => isAxiosError(e) && e.response?.status === 403;

type Props = {
  lessonId: string | null;
  isInstructor: boolean;
};

function formatWhen(iso: string) {
  try {
    const d = new Date(iso);
    return d.toLocaleString(undefined, {
      dateStyle: "medium",
      timeStyle: "short",
    });
  } catch {
    return iso;
  }
}

export function LessonQAPanel({ lessonId, isInstructor }: Props) {
  const queryClient = useQueryClient();
  const [draft, setDraft] = useState("");
  const [answerDrafts, setAnswerDrafts] = useState<Record<string, string>>({});
  // D1: the server pages the questions; back to page 1 when the lesson changes
  const [lessonPage, setLessonPage] = useState<{ lessonId: string | null; page: number }>({ lessonId, page: 1 });
  const page = lessonPage.lessonId === lessonId ? lessonPage.page : 1;
  const setPage = (p: number) => setLessonPage({ lessonId, page: p });

  const { data: result, isLoading, isError, error } = useQuery({
    queryKey: ["lesson-qa", lessonId, page],
    queryFn: () => lessonQaApi.list(lessonId!, page, PAGE_SIZE).then((r) => r.data),
    enabled: !!lessonId,
    staleTime: 30 * 1000,
    // keep the current page on screen while the next one loads, but never another lesson's questions
    placeholderData: (prev, prevQuery) => (prevQuery?.queryKey[1] === lessonId ? prev : undefined),
    // a non-member's 403 will not change by retrying
    retry: (n, e) => !isNotMember(e) && n < 2,
  });
  const data = result?.data;
  const notMember = isError && isNotMember(error);

  const askMutation = useMutation({
    mutationFn: () => lessonQaApi.ask(lessonId!, draft.trim()),
    onSuccess: () => {
      setDraft("");
      setPage(1); // newest first: show the question just posted
      queryClient.invalidateQueries({ queryKey: ["lesson-qa", lessonId] });
      toast.success("Question posted");
    },
    onError: (e: unknown) => toast.error(getApiErrorMessage(e, "Could not post question")),
  });

  const answerMutation = useMutation({
    mutationFn: ({ questionId, text }: { questionId: string; text: string }) =>
      lessonQaApi.answer(questionId, text),
    onSuccess: (_, v) => {
      setAnswerDrafts((m) => {
        const n = { ...m };
        delete n[v.questionId];
        return n;
      });
      queryClient.invalidateQueries({ queryKey: ["lesson-qa", lessonId] });
      toast.success("Answer published — visible to the course's students");
    },
    onError: (e: unknown) => toast.error(getApiErrorMessage(e, "Could not save answer")),
  });

  if (!lessonId) return null;

  return (
    <section
      className={cn(
        "mt-4 flex min-h-0 flex-col rounded-2xl border border-brand-navy/12 bg-white/95 shadow-[0_12px_40px_-24px_rgba(11,31,58,0.18)]",
        "dark:border-white/25 dark:bg-[#132948]/90",
      )}
    >
      <div className="flex items-center gap-2 border-b border-brand-navy/10 px-4 py-3 dark:border-white/20">
        <MessageCircleQuestion className="h-5 w-5 shrink-0 text-brand-navy dark:text-brand-orange-light" aria-hidden />
        <div>
          <h3 className="text-sm font-bold tracking-tight text-[#0f172a] dark:text-white">Lesson Q&amp;A</h3>
          <p className="text-[11px] text-muted-foreground dark:text-[#c4d4f4]/85">
            Ask the instructor. Questions and answers are visible to the course&apos;s students and staff.
          </p>
        </div>
      </div>

      <div className="min-h-0 flex-1 space-y-3 p-4">
        <div>
          <Textarea
            placeholder="Type your question about this lesson…"
            value={draft}
            onChange={(e) => setDraft(e.target.value)}
            rows={3}
            className="resize-y border-brand-navy/15 bg-[#f8fafc] text-sm dark:border-white/25 dark:bg-[#0d1f35]/80"
            disabled={askMutation.isPending}
          />
          <Button
            type="button"
            size="sm"
            className="mt-2 gap-1.5 bg-brand-navy font-semibold text-white hover:bg-brand-navy/90 dark:bg-brand-navy dark:text-white dark:hover:bg-brand-navy-soft"
            disabled={askMutation.isPending || !draft.trim()}
            onClick={() => askMutation.mutate()}
          >
            {askMutation.isPending ? <Loader2 className="h-4 w-4 animate-spin" /> : <Send className="h-4 w-4" />}
            Post question
          </Button>
        </div>

        <div className="border-t border-dashed border-brand-navy/12 pt-3 dark:border-white/20">
          <p className="text-[11px] font-semibold uppercase tracking-wide text-muted-foreground">
            Questions &amp; answers
          </p>
          {isLoading ? (
            <div className="flex items-center gap-2 py-6 text-sm text-muted-foreground">
              <Loader2 className="h-4 w-4 animate-spin" />
              Loading…
            </div>
          ) : notMember ? (
            <p className="py-4 text-sm text-muted-foreground">Enroll in the course to see and ask questions.</p>
          ) : isError ? (
            <p className="py-4 text-sm text-destructive">Could not load questions.</p>
          ) : !data?.length ? (
            <p className="py-4 text-sm text-muted-foreground">No questions yet — be the first to ask.</p>
          ) : (
            <div className="mt-2 space-y-4">
            <ul className="space-y-4">
              {data.map((q) => (
                <li
                  key={q.id}
                  className="rounded-xl border border-brand-navy/10 bg-[#f8fafc]/90 p-3 dark:border-white/20 dark:bg-[#0d1f35]/60"
                >
                  <div className="flex gap-2">
                    <UserCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-brand-navy/60 dark:text-white/75" />
                    <div className="min-w-0 flex-1">
                      <p className="text-[11px] text-muted-foreground">
                        <span className="font-medium text-foreground">{q.author_name}</span>
                        <span className="text-muted-foreground/80"> · {formatWhen(q.created_at)}</span>
                      </p>
                      <p className="mt-1 whitespace-pre-wrap text-sm leading-relaxed text-foreground">{q.body}</p>
                      {q.answer ? (
                        <div className="mt-3 rounded-lg border border-l-4 border-brand-orange/40 bg-brand-navy/[0.06] px-3 py-2.5 dark:bg-brand-orange/10">
                          <p className="text-[11px] font-semibold text-brand-navy dark:text-brand-orange-light">
                            {q.answerer_name ?? "Instructor"}
                            {q.answered_at ? (
                              <span className="font-normal text-muted-foreground">
                                {" "}
                                · {formatWhen(q.answered_at)}
                              </span>
                            ) : null}
                          </p>
                          <p className="mt-1 whitespace-pre-wrap text-sm leading-relaxed">{q.answer}</p>
                        </div>
                      ) : isInstructor ? (
                        <div className="mt-3 space-y-2">
                          <Textarea
                            placeholder="Write your public answer…"
                            value={answerDrafts[q.id] ?? ""}
                            onChange={(e) =>
                              setAnswerDrafts((m) => ({ ...m, [q.id]: e.target.value }))
                            }
                            rows={3}
                            className="text-sm dark:bg-[#0d1f35]/80"
                          />
                          <Button
                            type="button"
                            size="sm"
                            variant="secondary"
                            className="border-brand-orange/40 bg-brand-navy/15 font-semibold text-white hover:bg-brand-navy-soft/25 dark:text-brand-orange-light"
                            disabled={
                              answerMutation.isPending || !(answerDrafts[q.id] ?? "").trim()
                            }
                            onClick={() =>
                              answerMutation.mutate({
                                questionId: q.id,
                                text: (answerDrafts[q.id] ?? "").trim(),
                              })
                            }
                          >
                            {answerMutation.isPending ? (
                              <Loader2 className="h-4 w-4 animate-spin" />
                            ) : null}
                            Post answer (public)
                          </Button>
                        </div>
                      ) : (
                        <p className="mt-2 text-[11px] italic text-muted-foreground">
                          Waiting for instructor reply…
                        </p>
                      )}
                    </div>
                  </div>
                </li>
              ))}
            </ul>
            <PaginationBar page={page} pageSize={PAGE_SIZE} total={result?.total ?? 0} onPage={setPage} noun="questions" />
            </div>
          )}
        </div>
      </div>
    </section>
  );
}
