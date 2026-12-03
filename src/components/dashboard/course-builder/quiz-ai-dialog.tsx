"use client";

/**
 * A40 — "Write with AI" in the quiz editor. The AI drafts questions from a lesson, some book pages or pasted
 * text; they are added to the quiz in the editor, where the instructor checks and edits them before saving.
 */
import { useEffect, useState } from "react";
import { Loader2, Sparkles } from "lucide-react";
import { toast } from "sonner";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { aiQuizApi, type EditorQuestion, type QuestionType } from "@/services/api/course-items";
import type { TopicOption } from "@/components/dashboard/course-builder/position-select";
import { cn, getApiErrorMessage } from "@/lib/utils";

const TYPES: { type: QuestionType; label: string }[] = [
  { type: "single_choice", label: "One correct answer" },
  { type: "multiple_choice", label: "Several correct answers" },
  { type: "true_false", label: "True / False" },
  { type: "short_answer", label: "Short answer" },
];

export function QuizAiDialog({
  open,
  onOpenChange,
  courseId,
  topics,
  books,
  lessonId,
  onAdd,
}: {
  open: boolean;
  onOpenChange: (o: boolean) => void;
  courseId: string;
  topics: TopicOption[];
  books: { id: string; title: string }[];
  /** the lesson the quiz comes after (chosen first) */
  lessonId: string | null;
  onAdd: (qs: EditorQuestion[]) => void;
}) {
  const lessons = topics.flatMap((t) => t.lessons.map((l) => ({ ...l, topic: t.title })));
  const [source, setSource] = useState<"lesson" | "book" | "text">("lesson");
  const [lesson, setLesson] = useState("");
  const [book, setBook] = useState("");
  const [from, setFrom] = useState("1");
  const [to, setTo] = useState("5");
  const [text, setText] = useState("");
  const [count, setCount] = useState("5");
  const [types, setTypes] = useState<QuestionType[]>(["single_choice", "true_false"]);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (!open) return;
    setLesson((cur) => cur || lessonId || lessons[0]?.id || "");
    if (!lessons.length) setSource((s) => (s === "lesson" ? "text" : s));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open]);

  const ready =
    types.length > 0 &&
    (source === "lesson" ? !!lesson : source === "book" ? !!book && Number(from) >= 1 && Number(to) >= Number(from) : text.trim().length >= 80);

  const run = async () => {
    setBusy(true);
    try {
      const r = await aiQuizApi.questions({
        course_id: courseId,
        source,
        lesson_id: source === "lesson" ? lesson : undefined,
        book_id: source === "book" ? book : undefined,
        page_from: source === "book" ? Number(from) : undefined,
        page_to: source === "book" ? Number(to) : undefined,
        text: source === "text" ? text : undefined,
        count: Math.min(15, Math.max(1, Number(count) || 5)),
        types,
      });
      const qs = r.data.questions;
      onAdd(qs);
      toast.success(`${qs.length} question${qs.length === 1 ? "" : "s"} written — check them, then save the quiz`);
      onOpenChange(false);
    } catch (e) {
      toast.error(getApiErrorMessage(e, "The AI could not write questions — try again."));
    } finally {
      setBusy(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={(o) => !busy && onOpenChange(o)}>
      <DialogContent className="max-h-[92vh] overflow-y-auto sm:max-w-lg">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <Sparkles className="h-5 w-5 text-brand-orange" /> Write questions with AI
          </DialogTitle>
          <DialogDescription>The AI drafts questions from your material. They are added to this quiz for you to check — nothing is saved until you save the quiz.</DialogDescription>
        </DialogHeader>

        <div className="space-y-4">
          <div className="space-y-1.5">
            <Label>Write from</Label>
            <div className="grid grid-cols-3 gap-2">
              {(
                [
                  ["lesson", "A lesson"],
                  ["book", "Book pages"],
                  ["text", "Pasted text"],
                ] as const
              ).map(([v, l]) => (
                <Button key={v} type="button" variant="outline" className={cn(source === v && "border-brand text-brand")} onClick={() => setSource(v)} disabled={v === "lesson" && !lessons.length}>
                  {l}
                </Button>
              ))}
            </div>
          </div>

          {source === "lesson" ? (
            <div className="space-y-1.5">
              <Label>Lesson</Label>
              <Select value={lesson} onValueChange={setLesson}>
                <SelectTrigger>
                  <SelectValue placeholder="Choose a lesson" />
                </SelectTrigger>
                <SelectContent>
                  {lessons.map((l) => (
                    <SelectItem key={l.id} value={l.id}>
                      {l.topic} · {l.title}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
              <p className="text-xs text-muted-foreground">Uses the lesson&apos;s written text (description / content). A video-only lesson has little text — use book pages or paste the text instead.</p>
            </div>
          ) : source === "book" ? (
            <div className="space-y-3">
              <div className="space-y-1.5">
                <Label>Book</Label>
                <Select value={book} onValueChange={setBook}>
                  <SelectTrigger>
                    <SelectValue placeholder="Choose a book" />
                  </SelectTrigger>
                  <SelectContent>
                    {books.map((b) => (
                      <SelectItem key={b.id} value={b.id}>
                        {b.title}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div className="space-y-1.5">
                  <Label>From page</Label>
                  <Input type="number" min={1} value={from} onChange={(e) => setFrom(e.target.value)} />
                </div>
                <div className="space-y-1.5">
                  <Label>To page</Label>
                  <Input type="number" min={1} value={to} onChange={(e) => setTo(e.target.value)} />
                </div>
              </div>
              <p className="text-xs text-muted-foreground">Up to 40 pages at a time. Each question links to the page it comes from.</p>
            </div>
          ) : (
            <div className="space-y-1.5">
              <Label>Text</Label>
              <Textarea rows={7} value={text} onChange={(e) => setText(e.target.value)} placeholder="Paste the notes or chapter the questions should test…" maxLength={40000} />
            </div>
          )}

          <div className="space-y-1.5">
            <Label>Kinds of question</Label>
            <div className="grid grid-cols-2 gap-2">
              {TYPES.map((t) => {
                const on = types.includes(t.type);
                return (
                  <Button
                    key={t.type}
                    type="button"
                    variant="outline"
                    className={cn("justify-start", on && "border-brand text-brand")}
                    onClick={() => setTypes((cur) => (on ? cur.filter((x) => x !== t.type) : [...cur, t.type]))}
                  >
                    {t.label}
                  </Button>
                );
              })}
            </div>
          </div>

          <div className="space-y-1.5">
            <Label>How many questions (1–15)</Label>
            <Input type="number" min={1} max={15} value={count} onChange={(e) => setCount(e.target.value)} className="w-28" />
          </div>
        </div>

        <div className="flex justify-end gap-2 pt-2">
          <Button type="button" variant="outline" onClick={() => onOpenChange(false)} disabled={busy}>
            Cancel
          </Button>
          <Button type="button" onClick={run} disabled={busy || !ready} className="bg-brand text-white hover:bg-brand-hover">
            {busy ? <Loader2 className="h-4 w-4 animate-spin" /> : <Sparkles className="h-4 w-4" />}
            {busy ? "Writing… (up to a minute)" : "Write questions"}
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}
