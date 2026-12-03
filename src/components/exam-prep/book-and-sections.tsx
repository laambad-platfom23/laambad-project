"use client";

import { useRef, useState } from "react";
import Link from "next/link";
import { useMutation, useQuery } from "@tanstack/react-query";
import { BookMarked, ExternalLink, Layers, Loader2, Pencil, Plus, Sparkles, Trash2, Upload } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Panel } from "@/components/dashboard/page-header";
import { booksApi, type Book } from "@/services/api/student-features";
import { examPrepApi, QUESTION_TYPE_LABEL, type ExamSection, type QuestionType, type StaffExamPrep } from "@/services/api/exam-prep";
import { cn, getApiErrorMessage } from "@/lib/utils";

/**
 * A22: the reference book of an exam prep — pick a book already on Laambad or upload a PDF (it becomes a
 * book that only the students of this exam can read, unless it is published on its own).
 */
export function ReferenceBookCard({ e, onChanged }: { e: StaffExamPrep; onChanged: () => void }) {
  const fileRef = useRef<HTMLInputElement>(null);
  const [busy, setBusy] = useState<string | null>(null);
  const [picking, setPicking] = useState(false);
  const books = useQuery({
    queryKey: ["exam-ref-books"],
    queryFn: async () => {
      const [mine, pub] = await Promise.all([booksApi.staffList().then((r) => r.data).catch(() => [] as Book[]), booksApi.list().then((r) => r.data).catch(() => [] as Book[])]);
      const seen = new Map<string, Book>();
      for (const b of [...mine, ...pub]) if (!seen.has(b.id)) seen.set(b.id, b);
      return [...seen.values()].sort((a, b) => a.title.localeCompare(b.title));
    },
    enabled: picking,
  });
  const link = useMutation({
    mutationFn: (bookId: string | null) => examPrepApi.update(e.id, { book_id: bookId }),
    onSuccess: () => {
      setPicking(false);
      onChanged();
    },
    onError: (err) => toast.error(getApiErrorMessage(err, "Could not save")),
  });

  const upload = async (file: File) => {
    if (file.type !== "application/pdf" && !file.name.toLowerCase().endsWith(".pdf")) {
      toast.error("Choose a PDF file");
      return;
    }
    try {
      setBusy("Creating the book…");
      const book = (await booksApi.create({ title: `${e.title} — reference book`.slice(0, 250), is_free: true })).data;
      const ticket = (await booksApi.uploadTicket(book.id)).data;
      if (file.size > ticket.max_bytes) throw new Error("The PDF is too large");
      if (ticket.mode === "blob") {
        setBusy("Uploading…");
        const { put } = await import("@vercel/blob/client");
        const blob = await put(ticket.pathname, file, {
          access: "public",
          token: ticket.token,
          contentType: "application/pdf",
          multipart: file.size > 20 * 1024 * 1024,
          onUploadProgress: (p) => setBusy(`Uploading… ${Math.round(p.percentage)}%`),
        });
        await booksApi.attachBlob(book.id, blob.url, file.name, file.size);
      } else {
        setBusy("Uploading…");
        await booksApi.uploadServer(book.id, file);
      }
      try {
        setBusy("Counting pages…");
        const pdfjs = await import("pdfjs-dist/legacy/build/pdf.mjs");
        pdfjs.GlobalWorkerOptions.workerSrc = new URL("pdfjs-dist/legacy/build/pdf.worker.min.mjs", import.meta.url).toString();
        const doc = await pdfjs.getDocument({ data: new Uint8Array(await file.arrayBuffer()) }).promise;
        await booksApi.update(book.id, { page_count: doc.numPages });
        void doc.destroy();
      } catch {
        /* the reader counts them later */
      }
      await examPrepApi.update(e.id, { book_id: book.id });
      toast.success("Reference book uploaded — now add the sections");
      onChanged();
    } catch (err) {
      toast.error(getApiErrorMessage(err, err instanceof Error ? err.message : "Upload failed"));
    } finally {
      setBusy(null);
      if (fileRef.current) fileRef.current.value = "";
    }
  };

  return (
    <Panel title="Reference book" icon={BookMarked}>
      <div className="space-y-3 p-4">
        {e.book ? (
          <div className="flex flex-wrap items-center gap-3 rounded-xl border bg-muted/30 p-3">
            <span className="flex h-11 w-11 items-center justify-center rounded-xl bg-brand-navy text-white">
              <BookMarked className="h-5 w-5" />
            </span>
            <div className="min-w-0 flex-1">
              <p className="truncate font-semibold">{e.book.title}</p>
              <p className="text-xs text-muted-foreground">
                {e.book.page_count ? `${e.book.page_count} pages` : "pages not counted yet"} · {e.book.has_file ? "PDF ready" : "no PDF yet"}
              </p>
            </div>
            <Button asChild size="sm" variant="outline">
              <Link href={`/books/${encodeURIComponent(e.book.slug)}/read`} target="_blank">
                <ExternalLink className="h-4 w-4" /> Open
              </Link>
            </Button>
            <Button size="sm" variant="ghost" onClick={() => setPicking(true)}>
              Change
            </Button>
            <Button size="sm" variant="ghost" className="text-destructive" onClick={() => window.confirm("Remove the reference book from this exam?") && link.mutate(null)}>
              Remove
            </Button>
          </div>
        ) : (
          <p className="text-sm text-muted-foreground">
            Upload the book the exam is built on. Questions then point to the page they come from, and students can open that page from their results.
          </p>
        )}
        <div className="flex flex-wrap gap-2">
          <input ref={fileRef} type="file" accept="application/pdf,.pdf" className="hidden" onChange={(ev) => ev.target.files?.[0] && upload(ev.target.files[0])} />
          <Button className="bg-brand-orange text-white hover:bg-[#d63f1e]" disabled={!!busy} onClick={() => fileRef.current?.click()}>
            {busy ? <Loader2 className="h-4 w-4 animate-spin" /> : <Upload className="h-4 w-4" />} {busy ?? (e.book ? "Upload another PDF" : "Upload the book (PDF)")}
          </Button>
          {!e.book ? (
            <Button variant="outline" onClick={() => setPicking(true)}>
              Choose a book on Laambad
            </Button>
          ) : null}
        </div>
      </div>
      <Dialog open={picking} onOpenChange={setPicking}>
        <DialogContent className="max-w-lg overflow-x-hidden [&>*]:min-w-0">
          <DialogHeader>
            <DialogTitle>Choose the reference book</DialogTitle>
            <DialogDescription>Students of this exam can read it, even if they did not buy it.</DialogDescription>
          </DialogHeader>
          <div className="max-h-80 overflow-y-auto rounded-lg border p-1">
            {books.isLoading ? <p className="p-3 text-sm text-muted-foreground">Loading…</p> : null}
            {(books.data ?? []).map((b) => (
              <button
                key={b.id}
                type="button"
                disabled={link.isPending}
                onClick={() => link.mutate(b.id)}
                className={cn("flex w-full items-center justify-between gap-2 rounded-md px-2 py-2 text-left text-sm hover:bg-muted", e.book_id === b.id && "bg-brand-soft font-semibold text-brand")}
              >
                <span className="truncate">{b.title}</span>
                <span className="shrink-0 text-xs text-muted-foreground">{b.page_count ? `${b.page_count} p.` : ""}</span>
              </button>
            ))}
            {books.data && !books.data.length ? <p className="p-3 text-sm text-muted-foreground">No book yet — upload the PDF instead.</p> : null}
          </div>
        </DialogContent>
      </Dialog>
    </Panel>
  );
}

const TYPES = Object.keys(QUESTION_TYPE_LABEL) as QuestionType[];

/** A22: the sections of an exam prep — a range of pages and how many questions of which kinds. */
export function SectionsCard({ e, onChanged, onAddQuestion }: { e: StaffExamPrep; onChanged: () => void; onAddQuestion: (sectionId: string, page: number | null) => void }) {
  const [edit, setEdit] = useState<Partial<ExamSection> | null>(null);
  // A41: "Write with AI" on a section without pages asks for the pages first, then writes at once
  const [writeAfter, setWriteAfter] = useState(false);
  const save = useMutation({
    mutationFn: () => {
      const body = {
        title: edit?.title,
        page_from: edit?.page_from ?? null,
        page_to: edit?.page_to ?? null,
        question_count: edit?.question_count ?? 10,
        question_types: edit?.question_types ?? ["mcq", "true_false"],
      };
      return edit?.id ? examPrepApi.updateSection(edit.id, body) : examPrepApi.addSection(e.id, body);
    },
    onSuccess: (r) => {
      const id = r.data?.id ?? edit?.id;
      setEdit(null);
      onChanged();
      if (writeAfter && id) gen.mutate(id);
      setWriteAfter(false);
    },
    onError: (err) => toast.error(getApiErrorMessage(err, "Could not save the section")),
  });
  const del = useMutation({ mutationFn: (sid: string) => examPrepApi.deleteSection(sid), onSuccess: onChanged });
  // A24: Claude writes the section's questions from its pages of the book
  const gen = useMutation({
    mutationFn: (sid: string) => examPrepApi.generateSection(sid).then((r) => r.data),
    onSuccess: (r) => {
      toast.success(
        r.created
          ? `${r.created} questions written${r.skipped ? ` (${r.skipped} left out because they were not complete)` : ""} — check them before you publish.`
          : "No question could be written for these pages."
      );
      onChanged();
    },
    onError: (err) => toast.error(getApiErrorMessage(err, "The AI could not write the questions")),
  });
  const num = (v: string) => (v.trim() ? Math.max(1, Math.round(Number(v.replace(/[^0-9]/g, "")))) : null);
  const pages = e.book?.page_count ?? null;
  return (
    <Panel
      title="Sections"
      icon={Layers}
      action={
        <Button size="sm" variant="outline" onClick={() => setEdit({ title: `Part ${e.sections.length + 1}`, question_count: 10, question_types: ["mcq", "true_false"] })}>
          <Plus className="h-4 w-4" /> Add section
        </Button>
      }
    >
      <div className="space-y-2 p-4">
        {!e.sections.length ? (
          <p className="text-sm text-muted-foreground">
            Split the book into parts (e.g. Chapter 1 = pages 1–24) and choose how many questions each part gets. Questions you add can belong to a part and point to a page.
          </p>
        ) : null}
        {e.sections.map((x) => {
          const pct = Math.min(100, Math.round((100 * x.questions) / Math.max(1, x.question_count)));
          // A38: why "Write with AI" cannot run now — shown as text (a hover title was never seen)
          const aiBlock = !e.ai_available
            ? "AI question writing is not switched on (set AI_PROVIDER and its key on the server)."
            : !e.book
              ? "Add the reference book above first."
              : !e.book.has_file
                ? "The reference book has no PDF yet — press “Upload another PDF” above."
                : null;
          return (
            <div key={x.id} className="rounded-xl border p-3">
              <div className="flex flex-wrap items-center gap-2">
                <p className="min-w-0 flex-1 truncate font-semibold" title={x.title}>{x.title}</p>
                <span className="rounded-full bg-muted px-2 py-0.5 text-xs">
                  {x.page_from ? `pages ${x.page_from}–${x.page_to ?? x.page_from}` : "no pages set"}
                </span>
                <Button size="sm" variant="outline" onClick={() => onAddQuestion(x.id, x.page_from)}>
                  <Plus className="h-4 w-4" /> Question
                </Button>
                <Button
                  size="sm"
                  variant="outline"
                  disabled={!e.ai_available || !e.book?.has_file || gen.isPending || x.questions >= x.question_count}
                  title={
                    !e.ai_available
                      ? "AI question writing is not switched on yet"
                      : !e.book?.has_file
                        ? "Upload the book first"
                        : !x.page_from
                          ? "Choose the pages the AI reads, then it writes the questions"
                          : x.questions >= x.question_count
                            ? "This section already has all its questions"
                            : "Claude reads these pages and writes up to 10 missing questions (about a minute)"
                  }
                  onClick={() => {
                    if (x.page_from) return gen.mutate(x.id);
                    // no pages yet: open the section with suggested pages; Save writes the questions
                    setWriteAfter(true);
                    setEdit({ ...x, page_from: 1, page_to: pages ? Math.min(pages, 20) : 20 });
                  }}
                >
                  {gen.isPending && gen.variables === x.id ? <Loader2 className="h-4 w-4 animate-spin" /> : <Sparkles className="h-4 w-4 text-brand-orange" />}
                  {gen.isPending && gen.variables === x.id ? "Writing… (about a minute)" : "Write with AI"}
                </Button>
                <Button size="icon" variant="ghost" onClick={() => setEdit(x)} aria-label="Edit section">
                  <Pencil className="h-4 w-4" />
                </Button>
                <Button size="icon" variant="ghost" className="text-destructive" onClick={() => window.confirm(`Delete "${x.title}"? Its questions stay.`) && del.mutate(x.id)} aria-label="Delete section">
                  <Trash2 className="h-4 w-4" />
                </Button>
              </div>
              <div className="mt-2 flex items-center gap-2 text-xs text-muted-foreground">
                <div className="h-1.5 flex-1 overflow-hidden rounded-full bg-muted">
                  <div className="h-full rounded-full bg-brand-orange" style={{ width: `${pct}%` }} />
                </div>
                <span className="shrink-0 tabular-nums">
                  {x.questions} / {x.question_count} questions
                </span>
              </div>
              <p className="mt-1 text-[11px] text-muted-foreground">{x.question_types.map((t) => QUESTION_TYPE_LABEL[t]).join(" · ")}</p>
              {aiBlock ? (
                <p className="mt-2 flex items-start gap-1.5 rounded-lg bg-warning-soft px-2.5 py-1.5 text-xs text-foreground">
                  <Sparkles className="mt-0.5 h-3.5 w-3.5 shrink-0 text-warning" /> Write with AI: {aiBlock}
                </p>
              ) : null}
            </div>
          );
        })}
      </div>
      <Dialog
        open={!!edit}
        onOpenChange={(o) => {
          if (!o) {
            setEdit(null);
            setWriteAfter(false);
          }
        }}
      >
        <DialogContent className="max-w-md overflow-x-hidden [&>*]:min-w-0">
          <DialogHeader>
            <DialogTitle>{edit?.id ? "Edit section" : "New section"}</DialogTitle>
            <DialogDescription>
              {writeAfter ? "Which pages should the AI read for this section? Save, and it writes the questions. " : ""}
              {pages ? `The book has ${pages} pages.` : "Set the pages once the book is uploaded."}
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-3">
            <div className="space-y-1.5">
              <Label htmlFor="sec-title">Title</Label>
              <Input id="sec-title" value={edit?.title ?? ""} onChange={(ev) => setEdit((x) => ({ ...x, title: ev.target.value }))} placeholder="e.g. Chapter 1 — Cells" />
            </div>
            <div className="grid grid-cols-3 gap-2">
              <div className="space-y-1.5">
                <Label htmlFor="sec-from">From page</Label>
                <Input id="sec-from" inputMode="numeric" value={edit?.page_from ?? ""} onChange={(ev) => setEdit((x) => ({ ...x, page_from: num(ev.target.value) }))} />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="sec-to">To page</Label>
                <Input id="sec-to" inputMode="numeric" value={edit?.page_to ?? ""} onChange={(ev) => setEdit((x) => ({ ...x, page_to: num(ev.target.value) }))} />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="sec-n">Questions</Label>
                <Input id="sec-n" inputMode="numeric" value={edit?.question_count ?? ""} onChange={(ev) => setEdit((x) => ({ ...x, question_count: num(ev.target.value) ?? undefined }))} />
              </div>
            </div>
            <div className="space-y-1.5">
              <Label>Kinds of questions</Label>
              <div className="grid grid-cols-2 gap-2">
                {TYPES.map((t) => {
                  const on = (edit?.question_types ?? []).includes(t);
                  return (
                    <button
                      key={t}
                      type="button"
                      onClick={() =>
                        setEdit((x) => ({ ...x, question_types: on ? (x?.question_types ?? []).filter((y) => y !== t) : [...(x?.question_types ?? []), t] }))
                      }
                      className={cn("rounded-lg border px-2 py-2 text-sm font-medium", on ? "border-primary bg-primary/5 ring-1 ring-primary" : "hover:bg-muted")}
                    >
                      {QUESTION_TYPE_LABEL[t]}
                    </button>
                  );
                })}
              </div>
            </div>
          </div>
          <div className="flex justify-end gap-2">
            <Button
              variant="outline"
              onClick={() => {
                setEdit(null);
                setWriteAfter(false);
              }}
            >
              Cancel
            </Button>
            <Button onClick={() => save.mutate()} disabled={save.isPending || !edit?.title?.trim() || !(edit?.question_types ?? []).length || (writeAfter && !edit?.page_from)}>
              {save.isPending ? <Loader2 className="h-4 w-4 animate-spin" /> : writeAfter ? <Sparkles className="h-4 w-4" /> : null} {writeAfter ? "Save & write with AI" : "Save"}
            </Button>
          </div>
        </DialogContent>
      </Dialog>
    </Panel>
  );
}
