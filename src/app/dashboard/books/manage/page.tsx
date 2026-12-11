"use client";

import { Suspense, useRef, useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { ArrowLeft, Check, ExternalLink, FileUp, Loader2, MessageSquareWarning, Pencil, Send, Trash2, X, BookMarked } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Skeleton } from "@/components/ui/skeleton";
import { Textarea } from "@/components/ui/textarea";
import { booksApi, type Book } from "@/services/api/student-features";
import { uploadsApi } from "@/services/api/uploads";
import { coursesApi } from "@/services/api/courses";
import { shrinkImage } from "@/components/dashboard/asset-upload-button";
import { useAuthStore } from "@/store/auth-store";
import { isStaffUser, userCan } from "@/lib/auth-routing";
import { cn, formatDateTime, getApiErrorMessage } from "@/lib/utils";
import { toast } from "sonner";
import { PaginationBar } from "@/components/ui/pagination-bar";
import { usePaged } from "@/hooks/use-paged";
import { CreateButton, PageTitle } from "@/components/dashboard/page-header";

function money(cents: number, currency = "USD") {
  return new Intl.NumberFormat("en-US", { style: "currency", currency }).format(cents / 100);
}

/** A14: the four states of a book, in the words both sides understand */
function StatusBadge({ status }: { status: string }) {
  const map: Record<string, { label: string; cls: string }> = {
    draft: { label: "Draft", cls: "bg-muted text-muted-foreground" },
    pending: { label: "Waiting for review", cls: "bg-warning-soft text-warning" },
    published: { label: "Published", cls: "bg-success-soft text-success" },
    rejected: { label: "Changes requested", cls: "bg-destructive/10 text-destructive" },
  };
  const m = map[status] ?? { label: status, cls: "bg-muted text-muted-foreground" };
  return <span className={cn("inline-flex shrink-0 items-center rounded-full px-2.5 py-0.5 text-xs font-semibold", m.cls)}>{m.label}</span>;
}

/**
 * Books (A2 admin, A14 instructors): instructors add their own books like their courses and send them for review;
 * an admin approves (publishes) or asks for changes, and handles the book payments.
 */
function ManageBooksInner() {
  const user = useAuthStore((s) => s.user);
  const admin = userCan(user, "catalog");
  const staff = !!user && isStaffUser(user);
  const qc = useQueryClient();
  const params = useSearchParams();
  const [tab, setTab] = useState<"books" | "orders">("books");
  const [filter, setFilter] = useState<"all" | "pending">(params.get("status") === "pending" ? "pending" : "all");
  const [editing, setEditing] = useState<Book | "new" | null>(null);
  const [reviewing, setReviewing] = useState<Book | null>(null);

  const books = useQuery({
    queryKey: ["staff-books", user?.id],
    queryFn: () => booksApi.staffList().then((r) => r.data),
    enabled: staff,
  });
  const orders = useQuery({
    queryKey: ["book-orders"],
    queryFn: () => booksApi.orders().then((r) => r.data),
    enabled: admin && tab === "orders",
  });
  const refresh = () => {
    qc.invalidateQueries({ queryKey: ["staff-books"] });
    qc.invalidateQueries({ queryKey: ["books"] });
    qc.invalidateQueries({ queryKey: ["admin-pending-books"] });
  };

  const remove = useMutation({
    mutationFn: (id: string) => booksApi.remove(id),
    onSuccess: () => {
      toast.success("Book removed");
      refresh();
    },
    onError: (e) => toast.error(getApiErrorMessage(e, "Could not remove")),
  });
  const submit = useMutation({
    mutationFn: (id: string) => booksApi.submit(id),
    onSuccess: () => {
      toast.success("Sent for review — an admin will check the book and publish it");
      refresh();
    },
    onError: (e) => toast.error(getApiErrorMessage(e, "Could not send the book for review")),
  });
  const approveBook = useMutation({
    mutationFn: (id: string) => booksApi.review(id, true),
    onSuccess: () => {
      toast.success("Published — the instructor was told");
      refresh();
    },
    onError: (e) => toast.error(getApiErrorMessage(e, "Could not publish")),
  });
  const approve = useMutation({
    mutationFn: (id: string) => booksApi.approveOrder(id),
    onSuccess: () => {
      toast.success("Approved — the student can read the book");
      qc.invalidateQueries({ queryKey: ["book-orders"] });
    },
    onError: (e) => toast.error(getApiErrorMessage(e, "Could not approve")),
  });
  const reject = useMutation({
    mutationFn: (id: string) => booksApi.rejectOrder(id),
    onSuccess: () => qc.invalidateQueries({ queryKey: ["book-orders"] }),
    onError: (e) => toast.error(getApiErrorMessage(e, "Could not reject")),
  });

  const all = books.data ?? [];
  const pendingCount = all.filter((b) => b.status === "pending").length;
  const shown = filter === "pending" ? all.filter((b) => b.status === "pending") : all;
  const booksPage = usePaged(shown, { resetKey: filter });
  const ordersPage = usePaged(orders.data);

  if (!staff) {
    return <p className="py-16 text-center text-muted-foreground">Admins and instructors only.</p>;
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          {admin ? (
            <Link href="/dashboard/books" className="inline-flex items-center gap-1 text-sm text-muted-foreground hover:text-foreground">
              <ArrowLeft className="h-4 w-4" /> Books
            </Link>
          ) : null}
          <PageTitle icon={BookMarked} className="mt-1">{admin ? "Manage e-books" : "My e-books"}</PageTitle>
          <p className="mt-1 max-w-2xl text-sm text-muted-foreground">
            {admin
              ? "Every book, who added it and its state. Books from instructors wait for your review before students see them."
              : "Add your books like your courses: write the details, upload the PDF and send it for review. An admin publishes it."}
          </p>
        </div>
        {tab === "books" ? (
          <CreateButton onClick={() => setEditing("new")}>New book</CreateButton>
        ) : null}
      </div>

      {admin ? (
        <div className="flex flex-wrap items-center gap-3">
          <div className="inline-flex rounded-lg border p-1">
            {(["books", "orders"] as const).map((t) => (
              <button
                key={t}
                type="button"
                onClick={() => setTab(t)}
                className={cn(
                  "rounded-md px-4 py-1.5 text-sm font-medium transition",
                  tab === t ? "bg-primary text-primary-foreground" : "text-muted-foreground hover:text-foreground"
                )}
              >
                {t === "books" ? "E-Books" : "E-Book orders"}
              </button>
            ))}
          </div>
          {tab === "books" ? (
            <div className="flex gap-2">
              {(
                [
                  ["all", `All (${all.length})`],
                  ["pending", `Waiting for review (${pendingCount})`],
                ] as const
              ).map(([k, label]) => (
                <button
                  key={k}
                  type="button"
                  onClick={() => setFilter(k)}
                  className={cn(
                    "rounded-full border px-3 py-1.5 text-sm font-medium transition",
                    filter === k ? "border-brand bg-brand text-white" : "hover:bg-muted",
                    k === "pending" && pendingCount > 0 && filter !== k && "border-warning/50 text-warning"
                  )}
                >
                  {label}
                </button>
              ))}
            </div>
          ) : null}
        </div>
      ) : null}

      {tab === "books" ? (
        books.isLoading ? (
          <Skeleton className="h-64 rounded-xl" />
        ) : !shown.length ? (
          <Card className="border-dashed">
            <CardContent className="py-14 text-center text-sm text-muted-foreground">
              {filter === "pending" ? "No book is waiting for review." : admin ? "No books yet." : "You have not added a book yet. Use “New book”."}
            </CardContent>
          </Card>
        ) : (
          <div className="space-y-4">
            <div className="divide-y rounded-xl border bg-card">
              {booksPage.slice.map((b) => {
                const canEdit = admin || b.mine;
                const canSubmit = !admin && b.mine && (b.status === "draft" || b.status === "rejected");
                const canDelete = admin || (b.mine && b.status !== "published");
                return (
                  <div key={b.id} className="space-y-2 px-4 py-3">
                    <div className="flex flex-wrap items-center gap-3">
                      {b.cover_url ? (
                        // eslint-disable-next-line @next/next/no-img-element
                        <img src={b.cover_url} alt="" className="h-14 w-10 shrink-0 rounded object-cover" />
                      ) : (
                        <span className="h-14 w-10 shrink-0 rounded bg-muted" />
                      )}
                      <div className="min-w-0 flex-1">
                        <p className="truncate font-medium">{b.title}</p>
                        <p className="text-xs text-muted-foreground">
                          {b.author ? `${b.author} · ` : ""}
                          {b.is_free ? "Free" : money(b.price, b.currency)} ·{" "}
                          {b.has_file ? `PDF ${b.file_size ? `${(b.file_size / 1048576).toFixed(1)} MB` : ""}${b.page_count ? ` · ${b.page_count} pages` : ""}` : "no PDF yet"}
                          {admin && b.owner ? ` · added by ${b.mine ? "you" : b.owner.name}` : ""}
                          {b.status === "pending" && b.submitted_at ? ` · sent ${formatDateTime(b.submitted_at)}` : ""}
                        </p>
                      </div>
                      <StatusBadge status={b.status} />
                      <div className="flex flex-wrap gap-2">
                        {admin && b.status === "pending" ? (
                          <>
                            <Button size="sm" disabled={approveBook.isPending} onClick={() => window.confirm(`Publish "${b.title}"?`) && approveBook.mutate(b.id)}>
                              <Check className="h-4 w-4" /> Approve
                            </Button>
                            <Button size="sm" variant="outline" onClick={() => setReviewing(b)}>
                              <MessageSquareWarning className="h-4 w-4" /> Request changes
                            </Button>
                          </>
                        ) : null}
                        {canSubmit ? (
                          <Button
                            size="sm"
                            disabled={submit.isPending || !b.has_file}
                            title={b.has_file ? undefined : "Upload the PDF first"}
                            onClick={() => submit.mutate(b.id)}
                          >
                            <Send className="h-4 w-4" /> Send for review
                          </Button>
                        ) : null}
                        <Button asChild size="sm" variant="ghost" title="Preview">
                          <Link href={`/books/${encodeURIComponent(b.slug)}`} target="_blank">
                            <ExternalLink className="h-4 w-4" />
                          </Link>
                        </Button>
                        {canEdit ? (
                          <Button size="sm" variant="outline" onClick={() => setEditing(b)}>
                            <Pencil className="h-4 w-4" /> Edit
                          </Button>
                        ) : null}
                        {canDelete ? (
                          <Button
                            size="sm"
                            variant="outline"
                            className="text-destructive"
                            aria-label="Remove"
                            onClick={() => window.confirm(`Remove "${b.title}"?${b.status === "published" ? " Students who bought it lose access." : ""}`) && remove.mutate(b.id)}
                          >
                            <Trash2 className="h-4 w-4" />
                          </Button>
                        ) : null}
                      </div>
                    </div>
                    {b.status === "rejected" && b.review_note ? (
                      <p className="rounded-lg border border-destructive/30 bg-destructive/5 px-3 py-2 text-sm">
                        <span className="font-semibold text-destructive">What to change: </span>
                        {b.review_note}
                      </p>
                    ) : null}
                    {!admin && b.status === "pending" ? (
                      <p className="text-xs text-muted-foreground">An admin is checking this book. You get a notification when it is published.</p>
                    ) : null}
                  </div>
                );
              })}
            </div>
            <PaginationBar page={booksPage.page} pageSize={booksPage.size} total={booksPage.total} onPage={booksPage.setPage} noun="books" />
          </div>
        )
      ) : orders.isLoading ? (
        <Skeleton className="h-64 rounded-xl" />
      ) : !orders.data?.length ? (
        <Card className="border-dashed">
          <CardContent className="py-14 text-center text-sm text-muted-foreground">No book orders yet.</CardContent>
        </Card>
      ) : (
        <div className="space-y-4">
        <div className="divide-y rounded-xl border bg-card">
          {ordersPage.slice.map((o) => (
            <div key={o.id} className="flex flex-wrap items-center gap-3 px-4 py-3 text-sm">
              <div className="min-w-0 flex-1">
                <p className="truncate font-medium">{o.book_title}</p>
                <p className="text-xs text-muted-foreground">
                  {o.student_name} · {o.student_email} · {money(o.amount, o.currency)} · {o.provider === "wafi" ? "WaafiPay" : "Manual EVC"}
                  {o.payer_phone ? ` · from ${o.payer_phone}` : ""}
                  {o.transaction_id ? ` · Tx ${o.transaction_id}` : ""} · {formatDateTime(o.created_at)}
                </p>
                {o.note ? <p className="text-xs text-destructive">{o.note}</p> : null}
              </div>
              <Badge variant={o.status === "paid" ? "default" : o.status === "pending" ? "secondary" : "destructive"}>{o.status}</Badge>
              {o.status === "pending" ? (
                <>
                  <Button size="sm" disabled={approve.isPending} onClick={() => window.confirm("Money received? Approve this order.") && approve.mutate(o.id)}>
                    <Check className="h-4 w-4" /> Approve
                  </Button>
                  <Button size="sm" variant="outline" disabled={reject.isPending} onClick={() => window.confirm("Reject this order?") && reject.mutate(o.id)}>
                    <X className="h-4 w-4" /> Reject
                  </Button>
                </>
              ) : null}
            </div>
          ))}
        </div>
        <PaginationBar page={ordersPage.page} pageSize={ordersPage.size} total={ordersPage.total} onPage={ordersPage.setPage} noun="orders" />
        </div>
      )}

      {editing ? (
        <BookEditor book={editing === "new" ? null : editing} admin={admin} onClose={() => setEditing(null)} onSaved={refresh} />
      ) : null}
      {reviewing ? <RequestChanges book={reviewing} onClose={() => setReviewing(null)} onDone={refresh} /> : null}
    </div>
  );
}

export default function ManageBooksPage() {
  return (
    <Suspense fallback={<Skeleton className="h-64 rounded-xl" />}>
      <ManageBooksInner />
    </Suspense>
  );
}

/** A14: the admin sends an instructor's book back with what to change. */
function RequestChanges({ book, onClose, onDone }: { book: Book; onClose: () => void; onDone: () => void }) {
  const [note, setNote] = useState("");
  const send = useMutation({
    mutationFn: () => booksApi.review(book.id, false, note.trim()),
    onSuccess: () => {
      toast.success("Sent back to the instructor");
      onDone();
      onClose();
    },
    onError: (e) => toast.error(getApiErrorMessage(e, "Could not send")),
  });
  return (
    <Dialog open onOpenChange={(o) => !o && onClose()}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Request changes</DialogTitle>
          <DialogDescription>{book.title}</DialogDescription>
        </DialogHeader>
        <Textarea rows={4} value={note} onChange={(e) => setNote(e.target.value)} placeholder="What should the instructor change? (required)" />
        <DialogFooter>
          <Button variant="outline" onClick={onClose}>
            Cancel
          </Button>
          <Button onClick={() => send.mutate()} disabled={!note.trim() || send.isPending}>
            {send.isPending ? <Loader2 className="h-4 w-4 animate-spin" /> : null}
            Send back
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

function BookEditor({ book, admin, onClose, onSaved }: { book: Book | null; admin: boolean; onClose: () => void; onSaved: () => void }) {
  const [current, setCurrent] = useState<Book | null>(book);
  const [title, setTitle] = useState(book?.title ?? "");
  const [author, setAuthor] = useState(book?.author ?? "");
  const [description, setDescription] = useState(book?.description ?? "");
  const [coverUrl, setCoverUrl] = useState(book?.cover_url ?? "");
  const [isFree, setIsFree] = useState(book?.is_free ?? true);
  const [price, setPrice] = useState(book && !book.is_free ? String(book.price / 100) : "");
  const [published, setPublished] = useState(book?.status === "published");
  const [courseId, setCourseId] = useState(book?.course_id ?? "");
  const [uploading, setUploading] = useState<string | null>(null);
  // A12: "Practise what this book teaches" — admins: any course; instructors: one of their own courses
  const courses = useQuery({
    queryKey: ["book-related-courses", admin],
    queryFn: () => coursesApi.list(1, 200, !admin).then((r) => (r.data.data ?? []) as { id: string; title: string }[]),
    staleTime: 5 * 60_000,
  });
  const qc = useQueryClient();
  const sendForReview = useMutation({
    mutationFn: async () => {
      if (!current) throw new Error("Save the book first");
      return (await booksApi.submit(current.id)).data;
    },
    onSuccess: (b) => {
      setCurrent(b);
      onSaved();
      qc.invalidateQueries({ queryKey: ["staff-books"] });
      toast.success("Sent for review — an admin will check the book and publish it");
      onClose();
    },
    onError: (e) => toast.error(getApiErrorMessage(e, "Could not send the book for review")),
  });
  const pdfRef = useRef<HTMLInputElement>(null);
  const coverRef = useRef<HTMLInputElement>(null);

  const save = useMutation({
    mutationFn: async () => {
      const cents = Math.round(Number(price || 0) * 100);
      const data = {
        title,
        author: author || null,
        description: description || null,
        cover_url: coverUrl || null,
        is_free: isFree,
        price: isFree ? 0 : cents,
        // only admins publish here; an instructor's book is published through the review
        ...(admin ? { status: (published ? "published" : "draft") as "draft" | "published" } : {}),
        course_id: courseId || null,
      };
      if (current) return (await booksApi.update(current.id, data)).data;
      // a new book starts as a draft: the PDF is uploaded after it exists
      return (await booksApi.create({ ...data, status: "draft" })).data;
    },
    onSuccess: (b) => {
      const wasNew = !current;
      setCurrent(b);
      onSaved();
      toast.success(wasNew ? "Book created — now upload the PDF" : "Book saved");
      if (!wasNew) onClose();
    },
    onError: (e) => toast.error(getApiErrorMessage(e, "Could not save")),
  });

  const uploadPdf = async (file: File) => {
    if (!current) return;
    if (file.type && file.type !== "application/pdf") {
      toast.error("Choose a PDF file");
      return;
    }
    setUploading("Preparing…");
    try {
      const ticket = (await booksApi.uploadTicket(current.id)).data;
      if (file.size > ticket.max_bytes) throw new Error("The PDF is too large");
      let updated: Book;
      if (ticket.mode === "blob") {
        setUploading("Uploading…");
        const { put } = await import("@vercel/blob/client");
        const blob = await put(ticket.pathname, file, {
          access: "public",
          token: ticket.token,
          contentType: "application/pdf",
          multipart: file.size > 20 * 1024 * 1024,
          onUploadProgress: (p) => setUploading(`Uploading… ${Math.round(p.percentage)}%`),
        });
        updated = (await booksApi.attachBlob(current.id, blob.url, file.name, file.size)).data;
      } else {
        setUploading("Uploading…");
        updated = (await booksApi.uploadServer(current.id, file)).data;
      }
      // A12: count the pages here (pdf.js reads the local file) so the book page can show them
      try {
        setUploading("Counting pages…");
        const pdfjs = await import("pdfjs-dist/legacy/build/pdf.mjs");
        pdfjs.GlobalWorkerOptions.workerSrc = new URL("pdfjs-dist/legacy/build/pdf.worker.min.mjs", import.meta.url).toString();
        const doc = await pdfjs.getDocument({ data: new Uint8Array(await file.arrayBuffer()) }).promise;
        updated = (await booksApi.update(current.id, { page_count: doc.numPages })).data;
        void doc.destroy();
      } catch {
        /* the reader fills it in when the book is first opened */
      }
      setCurrent(updated);
      onSaved();
      toast.success(updated.page_count ? `PDF uploaded · ${updated.page_count} pages` : "PDF uploaded");
    } catch (e) {
      toast.error(getApiErrorMessage(e, e instanceof Error ? e.message : "Upload failed"));
    } finally {
      setUploading(null);
      if (pdfRef.current) pdfRef.current.value = "";
    }
  };

  const uploadCover = async (file: File) => {
    try {
      setUploading("Uploading cover…");
      const r = await uploadsApi.uploadMedia(await shrinkImage(file), "assets");
      setCoverUrl(r.url);
    } catch (e) {
      toast.error(getApiErrorMessage(e, "Could not upload the cover"));
    } finally {
      setUploading(null);
      if (coverRef.current) coverRef.current.value = "";
    }
  };

  return (
    <Dialog open onOpenChange={(o) => !o && onClose()}>
      <DialogContent className="max-h-[90dvh] max-w-xl overflow-y-auto">
        <DialogHeader>
          <DialogTitle>{current ? "Edit book" : "New book"}</DialogTitle>
        </DialogHeader>
        <div className="space-y-4">
          <div className="space-y-1.5">
            <Label htmlFor="bk-title">Title</Label>
            <Input id="bk-title" value={title} onChange={(e) => setTitle(e.target.value)} maxLength={255} />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="bk-author">Author</Label>
            <Input id="bk-author" value={author} onChange={(e) => setAuthor(e.target.value)} maxLength={255} />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="bk-desc">Description</Label>
            <Textarea id="bk-desc" value={description} onChange={(e) => setDescription(e.target.value)} rows={3} />
          </div>
          <div className="space-y-1.5">
            <Label>Cover image</Label>
            <div className="flex items-center gap-3">
              {coverUrl ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img src={coverUrl} alt="" className="h-20 w-16 rounded object-cover" />
              ) : null}
              <input ref={coverRef} type="file" accept="image/*" className="hidden" onChange={(e) => e.target.files?.[0] && uploadCover(e.target.files[0])} />
              <Button type="button" variant="outline" size="sm" onClick={() => coverRef.current?.click()} disabled={!!uploading}>
                Upload cover
              </Button>
            </div>
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="bk-course">Related course (optional)</Label>
            <select
              id="bk-course"
              value={courseId}
              onChange={(e) => setCourseId(e.target.value)}
              className="h-10 w-full rounded-md border bg-background px-3 text-sm"
            >
              <option value="">None</option>
              {(courses.data ?? []).map((c) => (
                <option key={c.id} value={c.id}>
                  {c.title}
                </option>
              ))}
            </select>
            <p className="text-xs text-muted-foreground">Shown on the book page as “Practise what this book teaches”.</p>
          </div>
          <div className="flex flex-wrap items-end gap-4">
            <label className="flex items-center gap-2 text-sm">
              <input type="checkbox" checked={isFree} onChange={(e) => setIsFree(e.target.checked)} />
              Free book
            </label>
            {!isFree ? (
              <div className="space-y-1.5">
                <Label htmlFor="bk-price">Price (USD)</Label>
                <Input id="bk-price" type="number" min="0.5" step="0.01" value={price} onChange={(e) => setPrice(e.target.value)} className="w-32" />
              </div>
            ) : null}
          </div>

          {current ? (
            <div className="space-y-2 rounded-lg border p-3">
              <p className="text-sm font-medium">PDF file</p>
              <p className="text-xs text-muted-foreground">
                {current.has_file
                  ? `${current.file_name ?? "book.pdf"}${current.file_size ? ` · ${(current.file_size / 1048576).toFixed(1)} MB` : ""}${current.page_count ? ` · ${current.page_count} pages` : ""}`
                  : "No PDF uploaded yet. Students never see the file address."}
              </p>
              <input ref={pdfRef} type="file" accept="application/pdf" className="hidden" onChange={(e) => e.target.files?.[0] && uploadPdf(e.target.files[0])} />
              <Button type="button" variant="outline" size="sm" onClick={() => pdfRef.current?.click()} disabled={!!uploading}>
                {uploading ? <Loader2 className="h-4 w-4 animate-spin" /> : <FileUp className="h-4 w-4" />}
                {uploading ?? (current.has_file ? "Replace PDF" : "Upload PDF")}
              </Button>
              {admin ? (
                <label className="flex items-center gap-2 pt-1 text-sm">
                  <input type="checkbox" checked={published} disabled={!current.has_file} onChange={(e) => setPublished(e.target.checked)} />
                  Published (visible to students)
                </label>
              ) : (
                <div className="flex flex-wrap items-center gap-2 pt-1 text-xs text-muted-foreground">
                  <StatusBadge status={current.status} />
                  {current.status === "pending"
                    ? "An admin is checking the book."
                    : current.status === "published"
                      ? "Students can find it in Books."
                      : "When the PDF is uploaded, send the book for review."}
                </div>
              )}
              {!admin && current.status === "rejected" && current.review_note ? (
                <p className="rounded-md border border-destructive/30 bg-destructive/5 px-2.5 py-1.5 text-xs">
                  <span className="font-semibold text-destructive">What to change: </span>
                  {current.review_note}
                </p>
              ) : null}
            </div>
          ) : (
            <p className="text-xs text-muted-foreground">{admin ? "Save first, then upload the PDF and publish." : "Save first, then upload the PDF and send the book for review."}</p>
          )}
        </div>
        <DialogFooter>
          <Button variant="outline" onClick={onClose}>
            Close
          </Button>
          <Button onClick={() => save.mutate()} disabled={!title.trim() || save.isPending || !!uploading || (!isFree && !(Number(price) > 0))}>
            {save.isPending ? <Loader2 className="h-4 w-4 animate-spin" /> : null}
            {current ? "Save" : "Create"}
          </Button>
          {!admin && current && (current.status === "draft" || current.status === "rejected") ? (
            <Button
              variant="secondary"
              onClick={() => sendForReview.mutate()}
              disabled={!current.has_file || sendForReview.isPending || !!uploading}
              title={current.has_file ? undefined : "Upload the PDF first"}
            >
              {sendForReview.isPending ? <Loader2 className="h-4 w-4 animate-spin" /> : <Send className="h-4 w-4" />}
              Send for review
            </Button>
          ) : null}
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
