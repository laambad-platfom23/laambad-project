"use client";

import { useEffect, useState } from "react";
import { Plus, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { QUESTION_TYPE_LABEL, type ExamSection, type QuestionInput, type QuestionType, type StaffQuestion } from "@/services/api/exam-prep";
import { cn } from "@/lib/utils";

const BLANK = /_{3,}/g;

type Draft = {
  type: QuestionType;
  prompt: string;
  points: string;
  explanation: string;
  options: string[];
  correct: number[];
  answer: boolean | null;
  /** fill in the blank: per blank, the accepted answers separated by | */
  blanks: string[];
  pairs: { left: string; right: string }[];
  sectionId: string;
  refPage: string;
};

const empty = (type: QuestionType = "mcq"): Draft => ({
  type,
  prompt: "",
  points: "1",
  explanation: "",
  options: ["", "", "", ""],
  correct: [],
  answer: null,
  blanks: [],
  pairs: [
    { left: "", right: "" },
    { left: "", right: "" },
    { left: "", right: "" },
  ],
  sectionId: "",
  refPage: "",
});

function fromQuestion(q: StaffQuestion): Draft {
  const d = empty(q.type);
  return {
    ...d,
    prompt: q.prompt,
    points: String(q.points),
    explanation: q.explanation ?? "",
    options: q.data.options?.length ? q.data.options : d.options,
    correct: q.data.correct ?? [],
    answer: typeof q.data.answer === "boolean" ? q.data.answer : null,
    blanks: (q.data.answers ?? []).map((a) => a.join(" | ")),
    pairs: q.data.pairs?.length ? q.data.pairs : d.pairs,
    sectionId: q.section_id ?? "",
    refPage: q.ref_page ? String(q.ref_page) : "",
  };
}

function toInput(d: Draft): QuestionInput {
  const base = {
    type: d.type,
    prompt: d.prompt.trim(),
    points: Number(d.points) || 1,
    explanation: d.explanation.trim() || null,
    section_id: d.sectionId || null,
    ref_page: d.refPage.trim() ? Number(d.refPage) : null,
  };
  if (d.type === "mcq") {
    // keep the right options' positions while dropping empty ones
    const kept: string[] = [];
    const correct: number[] = [];
    d.options.forEach((o, i) => {
      if (!o.trim()) return;
      if (d.correct.includes(i)) correct.push(kept.length);
      kept.push(o.trim());
    });
    return { ...base, data: { options: kept, correct } };
  }
  if (d.type === "true_false") return { ...base, data: { answer: d.answer ?? undefined } };
  if (d.type === "fill_blank") {
    return { ...base, data: { answers: d.blanks.map((b) => b.split("|").map((x) => x.trim()).filter(Boolean)) } };
  }
  return { ...base, data: { pairs: d.pairs.filter((p) => p.left.trim() || p.right.trim()).map((p) => ({ left: p.left.trim(), right: p.right.trim() })) } };
}

/** A20: add / edit one exam prep question (the four kinds, with the answer key). */
export function QuestionEditor({
  open,
  question,
  onClose,
  onSave,
  saving,
  sections = [],
  defaults,
  pageCount,
}: {
  open: boolean;
  question: StaffQuestion | null;
  onClose: () => void;
  onSave: (input: QuestionInput) => void;
  saving: boolean;
  /** A22: the exam's sections and the reference book's pages */
  sections?: ExamSection[];
  defaults?: { sectionId?: string | null; page?: number | null };
  pageCount?: number | null;
}) {
  const [d, setD] = useState<Draft>(empty());
  useEffect(() => {
    if (open)
      setD(
        question
          ? fromQuestion(question)
          : { ...empty(d.type), sectionId: defaults?.sectionId ?? "", refPage: defaults?.page ? String(defaults.page) : "" }
      );
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, question]);
  const set = (p: Partial<Draft>) => setD((cur) => ({ ...cur, ...p }));
  const blankCount = (d.prompt.match(BLANK) ?? []).length;
  useEffect(() => {
    if (d.type !== "fill_blank") return;
    setD((cur) => {
      if (cur.blanks.length === blankCount) return cur;
      const next = cur.blanks.slice(0, blankCount);
      while (next.length < blankCount) next.push("");
      return { ...cur, blanks: next };
    });
  }, [blankCount, d.type]);

  return (
    <Dialog open={open} onOpenChange={(o) => !o && onClose()}>
      <DialogContent className="max-h-[92vh] max-w-2xl overflow-y-auto overflow-x-hidden [&>*]:min-w-0">
        <DialogHeader>
          <DialogTitle>{question ? "Edit question" : "New question"}</DialogTitle>
          <DialogDescription>Students see the question; the answer and the explanation are shown after they submit.</DialogDescription>
        </DialogHeader>
        <div className="space-y-4">
          {!question ? (
            <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
              {(Object.keys(QUESTION_TYPE_LABEL) as QuestionType[]).map((t) => (
                <button
                  key={t}
                  type="button"
                  onClick={() => set({ type: t })}
                  className={cn("rounded-lg border px-2 py-2 text-sm font-semibold transition", d.type === t ? "border-primary bg-primary/5 ring-1 ring-primary" : "hover:bg-muted")}
                >
                  {QUESTION_TYPE_LABEL[t]}
                </button>
              ))}
            </div>
          ) : (
            <p className="text-sm font-semibold text-primary">{QUESTION_TYPE_LABEL[d.type]}</p>
          )}

          <div className="space-y-1.5">
            <Label htmlFor="q-prompt">Question</Label>
            <Textarea
              id="q-prompt"
              rows={3}
              value={d.prompt}
              onChange={(e) => set({ prompt: e.target.value })}
              placeholder={d.type === "fill_blank" ? "The capital of Somalia is ___ ." : d.type === "matching" ? "Match each country with its capital." : "Write the question"}
            />
            {d.type === "fill_blank" ? (
              <p className="text-xs text-muted-foreground">Write ___ (three underscores) where the student types the answer. {blankCount} blank(s).</p>
            ) : null}
          </div>

          {d.type === "mcq" ? (
            <div className="space-y-2">
              <Label>Options — tick the right one(s)</Label>
              {d.options.map((o, i) => (
                <div key={i} className="flex items-center gap-2">
                  <input
                    type="checkbox"
                    aria-label={`Option ${i + 1} is right`}
                    checked={d.correct.includes(i)}
                    onChange={(e) => set({ correct: e.target.checked ? [...d.correct, i] : d.correct.filter((x) => x !== i) })}
                    className="h-4 w-4 accent-brand-orange"
                  />
                  <span className="w-5 text-sm font-semibold text-muted-foreground">{String.fromCharCode(65 + i)}</span>
                  <Input value={o} onChange={(e) => set({ options: d.options.map((x, k) => (k === i ? e.target.value : x)) })} />
                  <Button
                    type="button"
                    size="icon"
                    variant="ghost"
                    disabled={d.options.length <= 2}
                    onClick={() =>
                      set({
                        options: d.options.filter((_, k) => k !== i),
                        correct: d.correct.filter((x) => x !== i).map((x) => (x > i ? x - 1 : x)),
                      })
                    }
                    aria-label="Remove option"
                  >
                    <Trash2 className="h-4 w-4" />
                  </Button>
                </div>
              ))}
              {d.options.length < 8 ? (
                <Button type="button" size="sm" variant="outline" onClick={() => set({ options: [...d.options, ""] })}>
                  <Plus className="mr-1 h-4 w-4" /> Option
                </Button>
              ) : null}
              <p className="text-xs text-muted-foreground">Tick more than one to make a “choose all that apply” question.</p>
            </div>
          ) : null}

          {d.type === "true_false" ? (
            <div className="space-y-1.5">
              <Label>The right answer</Label>
              <div className="grid grid-cols-2 gap-2">
                {[true, false].map((b) => (
                  <button
                    key={String(b)}
                    type="button"
                    onClick={() => set({ answer: b })}
                    className={cn("rounded-lg border-2 py-2.5 font-bold", d.answer === b ? "border-primary bg-primary/10 text-primary" : "hover:bg-muted")}
                  >
                    {b ? "True" : "False"}
                  </button>
                ))}
              </div>
            </div>
          ) : null}

          {d.type === "fill_blank" && blankCount ? (
            <div className="space-y-2">
              <Label>Answers</Label>
              {d.blanks.map((b, i) => (
                <div key={i} className="space-y-1">
                  <Input
                    value={b}
                    onChange={(e) => set({ blanks: d.blanks.map((x, k) => (k === i ? e.target.value : x)) })}
                    placeholder={`Blank ${i + 1} — e.g. Mogadishu | Muqdisho`}
                  />
                </div>
              ))}
              <p className="text-xs text-muted-foreground">Separate other accepted spellings with | . Capital letters and extra spaces do not matter.</p>
            </div>
          ) : null}

          {d.type === "matching" ? (
            <div className="space-y-2">
              <Label>Pairs (the right-hand items are mixed for the student)</Label>
              {d.pairs.map((p, i) => (
                <div key={i} className="grid grid-cols-[1fr_1fr_auto] items-center gap-2">
                  <Input value={p.left} placeholder="Left" onChange={(e) => set({ pairs: d.pairs.map((x, k) => (k === i ? { ...x, left: e.target.value } : x)) })} />
                  <Input value={p.right} placeholder="Matches" onChange={(e) => set({ pairs: d.pairs.map((x, k) => (k === i ? { ...x, right: e.target.value } : x)) })} />
                  <Button type="button" size="icon" variant="ghost" disabled={d.pairs.length <= 2} onClick={() => set({ pairs: d.pairs.filter((_, k) => k !== i) })} aria-label="Remove pair">
                    <Trash2 className="h-4 w-4" />
                  </Button>
                </div>
              ))}
              {d.pairs.length < 12 ? (
                <Button type="button" size="sm" variant="outline" onClick={() => set({ pairs: [...d.pairs, { left: "", right: "" }] })}>
                  <Plus className="mr-1 h-4 w-4" /> Pair
                </Button>
              ) : null}
            </div>
          ) : null}

          {sections.length || pageCount ? (
            <div className="grid gap-3 sm:grid-cols-[1fr_140px]">
              <div className="min-w-0 space-y-1.5">
                <Label htmlFor="q-section">Section</Label>
                <select
                  id="q-section"
                  value={d.sectionId}
                  onChange={(e) => {
                    const sec = sections.find((x) => x.id === e.target.value);
                    set({ sectionId: e.target.value, refPage: d.refPage || (sec?.page_from ? String(sec.page_from) : "") });
                  }}
                  className="h-10 w-full min-w-0 rounded-md border bg-background px-3 text-sm"
                >
                  <option value="">— no section —</option>
                  {sections.map((x) => (
                    <option key={x.id} value={x.id}>
                      {x.title}
                      {x.page_from ? ` (p. ${x.page_from}–${x.page_to ?? x.page_from})` : ""}
                    </option>
                  ))}
                </select>
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="q-page">Book page</Label>
                <Input
                  id="q-page"
                  inputMode="numeric"
                  value={d.refPage}
                  onChange={(e) => set({ refPage: e.target.value.replace(/[^0-9]/g, "").slice(0, 4) })}
                  placeholder={pageCount ? `1–${pageCount}` : "e.g. 12"}
                />
              </div>
              <p className="text-[11px] text-muted-foreground sm:col-span-2">After the exam, the student can open this page of the book to read the answer.</p>
            </div>
          ) : null}

          <div className="grid gap-3 sm:grid-cols-[1fr_120px]">
            <div className="space-y-1.5">
              <Label htmlFor="q-expl">Explanation (shown after submitting)</Label>
              <Textarea id="q-expl" rows={2} value={d.explanation} onChange={(e) => set({ explanation: e.target.value })} />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="q-points">Points</Label>
              <Input id="q-points" inputMode="numeric" value={d.points} onChange={(e) => set({ points: e.target.value.replace(/[^0-9]/g, "").slice(0, 3) })} />
            </div>
          </div>
        </div>
        <div className="flex justify-end gap-2">
          <Button variant="outline" onClick={onClose}>
            Cancel
          </Button>
          <Button onClick={() => onSave(toInput(d))} disabled={saving || !d.prompt.trim()}>
            Save question
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}
