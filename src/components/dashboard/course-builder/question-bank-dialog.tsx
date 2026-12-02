"use client";

import { useEffect, useState } from "react";
import { keepPreviousData, useQuery } from "@tanstack/react-query";
import { CheckCircle2, Library, Search } from "lucide-react";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Skeleton } from "@/components/ui/skeleton";
import { PaginationBar } from "@/components/ui/pagination-bar";
import { growthApi, type BankQuestion } from "@/services/api/growth";
import type { EditorQuestion, QuestionType } from "@/services/api/course-items";
import { cn } from "@/lib/utils";

const TYPES: { id: string; label: string }[] = [
  { id: "", label: "All types" },
  { id: "single_choice", label: "One correct answer" },
  { id: "multiple_choice", label: "Several correct" },
  { id: "true_false", label: "True / False" },
  { id: "short_answer", label: "Short answer" },
];

/**
 * A25 — question bank: pick questions from any quiz of my courses; they are copied into this quiz
 * (as new questions, so editing them here never changes the original quiz).
 */
export function QuestionBankDialog({ open, onOpenChange, onAdd }: { open: boolean; onOpenChange: (v: boolean) => void; onAdd: (qs: EditorQuestion[]) => void }) {
  const [text, setText] = useState("");
  const [q, setQ] = useState("");
  const [type, setType] = useState("");
  const [page, setPage] = useState(1);
  const [picked, setPicked] = useState<Map<string, BankQuestion>>(new Map());
  useEffect(() => {
    const t = setTimeout(() => {
      setQ(text.trim());
      setPage(1);
    }, 300);
    return () => clearTimeout(t);
  }, [text]);
  useEffect(() => {
    if (!open) setPicked(new Map());
  }, [open]);
  const list = useQuery({
    queryKey: ["question-bank", q, type, page],
    queryFn: () => growthApi.questionBank({ q: q || undefined, type: type || undefined, page }).then((r) => r.data),
    enabled: open,
    placeholderData: keepPreviousData,
  });
  const toggle = (b: BankQuestion) =>
    setPicked((cur) => {
      const next = new Map(cur);
      if (next.has(b.bank_id)) next.delete(b.bank_id);
      else next.set(b.bank_id, b);
      return next;
    });
  const add = () => {
    onAdd(
      [...picked.values()].map((b) => ({
        type: b.type as QuestionType,
        text: b.text,
        explanation: b.explanation,
        points: b.points,
        options: b.options.map((o) => ({ ...o })),
        reference_book_id: null,
        reference_page: null,
      }))
    );
    onOpenChange(false);
  };
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="flex max-h-[90vh] max-w-3xl flex-col gap-0 overflow-hidden p-0">
        <DialogHeader className="border-b px-5 py-4">
          <DialogTitle className="flex items-center gap-2">
            <Library className="h-5 w-5 text-brand-orange" /> Question bank
          </DialogTitle>
          <DialogDescription>Questions from all your quizzes. Pick the ones to copy into this quiz.</DialogDescription>
        </DialogHeader>
        <div className="flex flex-wrap gap-2 border-b px-5 py-3">
          <div className="relative min-w-[200px] flex-1">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
            <Input value={text} onChange={(e) => setText(e.target.value)} placeholder="Search the questions" className="h-10 pl-9" />
          </div>
          <select
            value={type}
            onChange={(e) => {
              setType(e.target.value);
              setPage(1);
            }}
            className="h-10 rounded-md border bg-background px-3 text-sm"
          >
            {TYPES.map((t) => (
              <option key={t.id} value={t.id}>
                {t.label}
              </option>
            ))}
          </select>
        </div>
        <div className="min-h-0 flex-1 space-y-2 overflow-y-auto px-5 py-4">
          {list.isLoading ? (
            [1, 2, 3].map((i) => <Skeleton key={i} className="h-20 rounded-xl" />)
          ) : !list.data?.data.length ? (
            <p className="py-10 text-center text-sm text-muted-foreground">No questions found. Questions you write in your quizzes appear here.</p>
          ) : (
            <>
              {list.data.data.map((b) => {
                const on = picked.has(b.bank_id);
                return (
                  <button
                    key={b.bank_id}
                    type="button"
                    onClick={() => toggle(b)}
                    className={cn(
                      "flex w-full gap-3 rounded-xl border p-3 text-left transition",
                      on ? "border-brand-orange bg-brand-orange/[0.06]" : "hover:border-brand-navy/30 hover:bg-muted/40"
                    )}
                  >
                    <CheckCircle2 className={cn("mt-0.5 h-5 w-5 shrink-0", on ? "text-brand-orange" : "text-muted-foreground/30")} />
                    <span className="min-w-0 flex-1">
                      <span className="line-clamp-2 text-sm font-medium">{b.text}</span>
                      <span className="mt-1 block truncate text-xs text-muted-foreground">
                        {TYPES.find((t) => t.id === b.type)?.label} · {b.options.length} answers · {b.quiz_title} — {b.course_title}
                      </span>
                    </span>
                  </button>
                );
              })}
              <PaginationBar page={list.data.page} pageSize={list.data.page_size} total={list.data.total} onPage={setPage} noun="questions" />
            </>
          )}
        </div>
        <div className="flex items-center justify-between gap-2 border-t bg-muted/20 px-5 py-3">
          <span className="text-sm text-muted-foreground">{picked.size} selected</span>
          <div className="flex gap-2">
            <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>
              Cancel
            </Button>
            <Button type="button" disabled={!picked.size} onClick={add} className="bg-brand-orange text-white hover:bg-[#d63f1e]">
              Add {picked.size || ""} to quiz
            </Button>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}
