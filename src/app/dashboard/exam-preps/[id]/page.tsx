"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { ArrowDown, ArrowLeft, ArrowUp, ExternalLink, Loader2, Pencil, Send, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Skeleton } from "@/components/ui/skeleton";
import { Switch } from "@/components/ui/switch";
import { Textarea } from "@/components/ui/textarea";
import { ExamCover } from "@/components/exam-prep/exam-cover";
import { QuestionEditor } from "@/components/exam-prep/question-editor";
import { ReferenceBookCard, SectionsCard } from "@/components/exam-prep/book-and-sections";
import { STATUS_LOOK } from "@/components/exam-prep/status";
import { shrinkImage } from "@/components/dashboard/asset-upload-button";
import { uploadsApi } from "@/services/api/uploads";
import { coursesApi } from "@/services/api/courses";
import { examPrepApi, QUESTION_TYPE_LABEL, type QuestionInput, type StaffExamPrep, type StaffQuestion } from "@/services/api/exam-prep";
import { useAuthStore } from "@/store/auth-store";
import { isAdminUser } from "@/lib/auth-routing";
import { decodeHtmlEntities } from "@/lib/html-entities";
import { cn, getApiErrorMessage } from "@/lib/utils";
import { CreateButton } from "@/components/dashboard/page-header";

const major = (cents: number | null | undefined) => (cents == null ? "" : (cents / 100).toFixed(2));
const cents = (v: string) => (v.trim() ? Math.round(parseFloat(v) * 100) : null);

/** A20 (staff): edit an exam prep — settings, price, questions, review status. */
export default function EditExamPrepPage() {
  const { id } = useParams<{ id: string }>();
  const user = useAuthStore((s) => s.user);
  const admin = isAdminUser(user);
  const router = useRouter();
  const qc = useQueryClient();
  const q = useQuery({ queryKey: ["staff-exam-prep", id], queryFn: () => examPrepApi.staffGet(id).then((r) => r.data) });
  const e = q.data;
  const refresh = () => {
    qc.invalidateQueries({ queryKey: ["staff-exam-prep", id] });
    qc.invalidateQueries({ queryKey: ["staff-exam-preps"] });
  };

  const [editing, setEditing] = useState<StaffQuestion | null>(null);
  const [adding, setAdding] = useState(false);
  const [defaults, setDefaults] = useState<{ sectionId?: string | null; page?: number | null }>({});
  const saveQ = useMutation({
    mutationFn: (input: QuestionInput) => (editing ? examPrepApi.updateQuestion(editing.id, input) : examPrepApi.addQuestion(id, input)),
    onSuccess: () => {
      toast.success("Question saved");
      setEditing(null);
      setAdding(false);
      refresh();
    },
    onError: (err) => toast.error(getApiErrorMessage(err, "Could not save the question")),
  });
  const delQ = useMutation({
    mutationFn: (qid: string) => examPrepApi.deleteQuestion(qid),
    onSuccess: refresh,
    onError: (err) => toast.error(getApiErrorMessage(err, "Could not delete")),
  });
  const move = useMutation({
    mutationFn: async ({ a, b }: { a: StaffQuestion; b: StaffQuestion }) => {
      await examPrepApi.updateQuestion(a.id, { sort_order: b.sort_order });
      await examPrepApi.updateQuestion(b.id, { sort_order: a.sort_order === b.sort_order ? a.sort_order + 1 : a.sort_order });
    },
    onSuccess: refresh,
  });
  const status = useMutation({
    mutationFn: (v: { action: "submit" | "publish" | "unpublish" | "reject"; note?: string }) => examPrepApi.setStatus(id, v.action, v.note),
    onSuccess: (r) => {
      toast.success(STATUS_LOOK[r.data.status]?.label ?? "Saved");
      refresh();
    },
    onError: (err) => toast.error(getApiErrorMessage(err, "Could not change the status")),
  });
  const remove = useMutation({
    mutationFn: () => examPrepApi.remove(id),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["staff-exam-preps"] });
      router.push("/dashboard/exam-preps");
    },
  });

  if (q.isLoading) return <Skeleton className="h-96 rounded-xl" />;
  if (!e) return <p className="text-sm text-muted-foreground">Exam prep not found.</p>;
  const qs = e.questions;

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <Link href="/dashboard/exam-preps" className="inline-flex items-center gap-1 text-sm text-muted-foreground hover:text-foreground">
          <ArrowLeft className="h-4 w-4" /> Exam preps
        </Link>
        <div className="flex flex-wrap gap-2">
          <Button asChild size="sm" variant="outline">
            <Link href={`/exam-prep/${encodeURIComponent(e.slug)}`} target="_blank">
              <ExternalLink className="mr-1.5 h-4 w-4" /> Preview
            </Link>
          </Button>
          {e.status === "published" ? (
            <Button size="sm" variant="outline" disabled={status.isPending} onClick={() => status.mutate({ action: "unpublish" })}>
              Unpublish
            </Button>
          ) : admin ? (
            <Button size="sm" disabled={status.isPending || !qs.length} onClick={() => status.mutate({ action: "publish" })}>
              <Send className="mr-1.5 h-4 w-4" /> Publish
            </Button>
          ) : e.status !== "pending" ? (
            <Button size="sm" disabled={status.isPending || !qs.length} onClick={() => status.mutate({ action: "submit" })}>
              <Send className="mr-1.5 h-4 w-4" /> Send for review
            </Button>
          ) : null}
          {admin && e.status === "pending" ? (
            <Button
              size="sm"
              variant="outline"
              disabled={status.isPending}
              onClick={() => {
                const note = window.prompt("What must the instructor change?");
                if (note?.trim()) status.mutate({ action: "reject", note: note.trim() });
              }}
            >
              Ask for changes
            </Button>
          ) : null}
          <Button
            size="sm"
            variant="ghost"
            className="text-destructive"
            onClick={() => window.confirm("Delete this exam prep? Students who bought it lose it.") && remove.mutate()}
          >
            <Trash2 className="h-4 w-4" />
          </Button>
        </div>
      </div>

      <div className="flex flex-wrap items-center gap-2">
        <h1 className="text-2xl font-bold tracking-tight">{e.title}</h1>
        <span className={cn("rounded-full px-2.5 py-0.5 text-xs font-semibold", STATUS_LOOK[e.status]?.tone)}>{STATUS_LOOK[e.status]?.label}</span>
      </div>
      {e.review_note && e.status === "rejected" ? (
        <p className="rounded-lg border border-destructive/30 bg-destructive/5 p-3 text-sm">
          <b>Changes needed:</b> {e.review_note}
        </p>
      ) : null}

      <SettingsCard e={e} admin={admin} onSaved={refresh} />

      {/* A22: the book the exam is built on, then its parts (pages + number of questions) */}
      <div className="grid gap-4">
        <ReferenceBookCard e={e} onChanged={refresh} />
        <SectionsCard
          e={e}
          onChanged={refresh}
          onAddQuestion={(sectionId, page) => {
            setEditing(null);
            setDefaults({ sectionId, page });
            setAdding(true);
          }}
        />
      </div>

      <section className="space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="text-lg font-semibold">Questions ({qs.length})</h2>
          <CreateButton
            onClick={() => {
              setEditing(null);
              setDefaults({});
              setAdding(true);
            }}
          >Add question</CreateButton>
        </div>
        {!qs.length ? (
          <Card>
            <CardContent className="p-8 text-center text-sm text-muted-foreground">No question yet. Add multiple choice, true / false, fill in the blank or matching questions.</CardContent>
          </Card>
        ) : (
          <div className="space-y-2">
            {qs.map((x, k) => (
              <Card key={x.id}>
                <CardContent className="flex items-start gap-3 p-3.5">
                  <span className="mt-0.5 w-6 shrink-0 text-sm font-bold text-muted-foreground">{k + 1}.</span>
                  <div className="min-w-0 flex-1">
                    <p className="flex flex-wrap items-center gap-x-2 text-xs font-semibold text-primary">
                      {QUESTION_TYPE_LABEL[x.type]} · {x.points} pt{x.points === 1 ? "" : "s"}
                      {x.section_id ? (
                        <span className="rounded-full bg-muted px-2 py-0.5 font-medium text-muted-foreground">
                          {e.sections.find((y) => y.id === x.section_id)?.title ?? "section"}
                        </span>
                      ) : null}
                      {x.ref_page ? <span className="rounded-full bg-brand-orange/10 px-2 py-0.5 font-medium text-brand-orange">p. {x.ref_page}</span> : null}
                    </p>
                    <p className="line-clamp-2 text-sm">{x.prompt}</p>
                    <p className="mt-0.5 truncate text-xs text-muted-foreground">{answerSummary(x)}</p>
                  </div>
                  <div className="flex shrink-0 items-center">
                    <Button size="icon" variant="ghost" disabled={k === 0 || move.isPending} onClick={() => move.mutate({ a: x, b: qs[k - 1] })} aria-label="Move up">
                      <ArrowUp className="h-4 w-4" />
                    </Button>
                    <Button size="icon" variant="ghost" disabled={k === qs.length - 1 || move.isPending} onClick={() => move.mutate({ a: x, b: qs[k + 1] })} aria-label="Move down">
                      <ArrowDown className="h-4 w-4" />
                    </Button>
                    <Button
                      size="icon"
                      variant="ghost"
                      onClick={() => {
                        setAdding(false);
                        setEditing(x);
                      }}
                      aria-label="Edit"
                    >
                      <Pencil className="h-4 w-4" />
                    </Button>
                    <Button size="icon" variant="ghost" className="text-destructive" onClick={() => window.confirm("Delete this question?") && delQ.mutate(x.id)} aria-label="Delete">
                      <Trash2 className="h-4 w-4" />
                    </Button>
                  </div>
                </CardContent>
              </Card>
            ))}
          </div>
        )}
      </section>

      <QuestionEditor
        open={adding || !!editing}
        question={editing}
        saving={saveQ.isPending}
        onClose={() => {
          setAdding(false);
          setEditing(null);
        }}
        onSave={(input) => saveQ.mutate(input)}
        sections={e.sections}
        defaults={defaults}
        pageCount={e.book?.page_count ?? null}
      />
    </div>
  );
}

function answerSummary(q: StaffQuestion) {
  const d = q.data;
  if (q.type === "mcq") return `Right: ${(d.correct ?? []).map((i) => `${String.fromCharCode(65 + i)}. ${d.options?.[i] ?? ""}`).join(", ")}`;
  if (q.type === "true_false") return `Right: ${d.answer ? "True" : "False"}`;
  if (q.type === "fill_blank") return `Right: ${(d.answers ?? []).map((a) => a.join(" / ")).join(" · ")}`;
  return (d.pairs ?? []).map((p) => `${p.left} → ${p.right}`).join(" · ");
}

function SettingsCard({ e, admin, onSaved }: { e: StaffExamPrep; admin: boolean; onSaved: () => void }) {
  const [f, setF] = useState({
    title: e.title,
    description: e.description ?? "",
    cover_url: e.cover_url,
    is_free: e.is_free,
    price: major(e.price),
    sale_price: major(e.sale_price),
    time_limit_minutes: e.time_limit_minutes ? String(e.time_limit_minutes) : "",
    pass_percent: String(e.pass_percent),
    // A46
    questions_per_attempt: e.questions_per_attempt ? String(e.questions_per_attempt) : "",
    highlights: (e.highlights ?? []).join("\n"),
    shuffle_questions: e.shuffle_questions,
    course_id: e.course_id ?? "",
  });
  useEffect(() => {
    setF((cur) => ({ ...cur, title: e.title }));
  }, [e.title]);
  const set = (p: Partial<typeof f>) => setF((cur) => ({ ...cur, ...p }));
  const coverRef = useRef<HTMLInputElement>(null);
  const [uploading, setUploading] = useState(false);
  const courses = useQuery({
    queryKey: ["exam-prep-courses", admin],
    queryFn: () => coursesApi.list(1, 100, !admin).then((r) => r.data.data),
    staleTime: 5 * 60_000,
  });
  const save = useMutation({
    mutationFn: () =>
      examPrepApi.update(e.id, {
        title: f.title.trim(),
        description: f.description.trim() || null,
        cover_url: f.cover_url,
        is_free: f.is_free,
        price: f.is_free ? 0 : cents(f.price) ?? 0,
        sale_price: f.is_free ? null : cents(f.sale_price),
        time_limit_minutes: f.time_limit_minutes.trim() ? Number(f.time_limit_minutes) : null,
        pass_percent: Number(f.pass_percent) || 50,
        questions_per_attempt: f.questions_per_attempt.trim() ? Number(f.questions_per_attempt) : null,
        highlights: f.highlights.trim() || null,
        shuffle_questions: f.shuffle_questions,
        course_id: f.course_id || null,
      }),
    onSuccess: () => {
      toast.success("Saved");
      onSaved();
    },
    onError: (err) => toast.error(getApiErrorMessage(err, "Could not save")),
  });
  const upload = async (file: File) => {
    setUploading(true);
    try {
      const r = await uploadsApi.uploadMedia(await shrinkImage(file), "assets");
      set({ cover_url: r.url });
    } catch (err) {
      toast.error(getApiErrorMessage(err, "Could not upload the cover"));
    } finally {
      setUploading(false);
      if (coverRef.current) coverRef.current.value = "";
    }
  };
  return (
    <Card>
      <CardContent className="grid gap-4 p-5 sm:grid-cols-2">
        <div className="space-y-1.5 sm:col-span-2">
          <Label htmlFor="ep-t">Title</Label>
          <Input id="ep-t" value={f.title} onChange={(ev) => set({ title: ev.target.value })} />
        </div>
        <div className="space-y-1.5 sm:col-span-2">
          <Label htmlFor="ep-d">Description</Label>
          <Textarea id="ep-d" rows={3} value={f.description} onChange={(ev) => set({ description: ev.target.value })} placeholder="What the exam covers and who it is for" />
        </div>
        <div className="space-y-1.5">
          <Label htmlFor="ep-hl">What you&apos;ll practise (one point per line)</Label>
          <Textarea id="ep-hl" rows={3} value={f.highlights} onChange={(ev) => set({ highlights: ev.target.value })} placeholder={"Cells and genetics\nEcology\nPast-paper style questions"} />
        </div>
        <div className="flex items-center gap-3 sm:col-span-2">
          <ExamCover url={f.cover_url} title={f.title} className="h-16 w-28 shrink-0 rounded-md object-cover" compact />
          <input ref={coverRef} type="file" accept="image/*" className="hidden" onChange={(ev) => ev.target.files?.[0] && upload(ev.target.files[0])} />
          <Button type="button" size="sm" variant="outline" disabled={uploading} onClick={() => coverRef.current?.click()}>
            {uploading ? <Loader2 className="mr-1.5 h-4 w-4 animate-spin" /> : null} {f.cover_url ? "Change cover" : "Upload cover"}
          </Button>
          {f.cover_url ? (
            <Button type="button" size="sm" variant="ghost" onClick={() => set({ cover_url: null })}>
              Remove
            </Button>
          ) : null}
        </div>
        <div className="flex items-center justify-between rounded-lg border px-3 py-2 sm:col-span-2">
          <span className="text-sm font-medium">Free exam prep</span>
          <Switch checked={f.is_free} onCheckedChange={(v) => set({ is_free: v })} />
        </div>
        {!f.is_free ? (
          <>
            <div className="space-y-1.5">
              <Label htmlFor="ep-p">Price (USD)</Label>
              <Input id="ep-p" inputMode="decimal" value={f.price} onChange={(ev) => set({ price: ev.target.value })} placeholder="e.g. 5.00" />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="ep-s">Sale price (optional)</Label>
              <Input id="ep-s" inputMode="decimal" value={f.sale_price} onChange={(ev) => set({ sale_price: ev.target.value })} placeholder="e.g. 3.00" />
            </div>
          </>
        ) : null}
        <div className="space-y-1.5">
          <Label htmlFor="ep-tl">Time limit in minutes (empty = none)</Label>
          <Input id="ep-tl" inputMode="numeric" value={f.time_limit_minutes} onChange={(ev) => set({ time_limit_minutes: ev.target.value.replace(/[^0-9]/g, "").slice(0, 3) })} />
        </div>
        <div className="space-y-1.5">
          <Label htmlFor="ep-qpa">Questions per practice (empty = all)</Label>
          <Input id="ep-qpa" inputMode="numeric" value={f.questions_per_attempt} onChange={(ev) => set({ questions_per_attempt: ev.target.value.replace(/[^0-9]/g, "").slice(0, 3) })} placeholder="All" />
        </div>
        <div className="space-y-1.5">
          <Label htmlFor="ep-pp">Pass mark (%)</Label>
          <Input id="ep-pp" inputMode="numeric" value={f.pass_percent} onChange={(ev) => set({ pass_percent: ev.target.value.replace(/[^0-9]/g, "").slice(0, 3) })} />
        </div>
        <div className="min-w-0 space-y-1.5 sm:col-span-2">
          <Label htmlFor="ep-c">Free for the students of a course (optional)</Label>
          <select id="ep-c" value={f.course_id} onChange={(ev) => set({ course_id: ev.target.value })} className="h-10 w-full min-w-0 rounded-md border bg-background px-3 text-sm">
            <option value="">— none —</option>
            {(courses.data ?? []).map((c) => (
              <option key={c.id} value={c.id}>
                {decodeHtmlEntities(c.title)}
              </option>
            ))}
          </select>
        </div>
        <div className="flex items-center justify-between rounded-lg border px-3 py-2 sm:col-span-2">
          <span className="text-sm">Mix the question order for every try</span>
          <Switch checked={f.shuffle_questions} onCheckedChange={(v) => set({ shuffle_questions: v })} />
        </div>
        <div className="flex justify-end sm:col-span-2">
          <Button onClick={() => save.mutate()} disabled={save.isPending || !f.title.trim()}>
            {save.isPending ? <Loader2 className="mr-1.5 h-4 w-4 animate-spin" /> : null} Save settings
          </Button>
        </div>
      </CardContent>
    </Card>
  );
}
