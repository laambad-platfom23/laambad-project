"use client";

import { useState } from "react";
import Link from "next/link";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { ExternalLink, HelpCircle, Loader2, Pencil, Plus, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Skeleton } from "@/components/ui/skeleton";
import { Switch } from "@/components/ui/switch";
import { Textarea } from "@/components/ui/textarea";
import { systemApi, type Faq } from "@/services/api/system";
import { useAuthStore } from "@/store/auth-store";
import { isAdminUser } from "@/lib/auth-routing";
import { getApiErrorMessage } from "@/lib/utils";

/** A21 (admin): the questions and answers shown on /faq (Help Center). */
export default function AdminFaqsPage() {
  const user = useAuthStore((s) => s.user);
  const qc = useQueryClient();
  const q = useQuery({ queryKey: ["admin-faqs"], queryFn: () => systemApi.faqs().then((r) => r.data.data), enabled: isAdminUser(user) });
  const [edit, setEdit] = useState<Partial<Faq> | null>(null);
  const save = useMutation({
    mutationFn: () => (edit?.id ? systemApi.updateFaq(edit.id, edit) : systemApi.createFaq(edit ?? {})),
    onSuccess: () => {
      toast.success("Saved");
      setEdit(null);
      qc.invalidateQueries({ queryKey: ["admin-faqs"] });
    },
    onError: (e) => toast.error(getApiErrorMessage(e, "Could not save")),
  });
  const del = useMutation({
    mutationFn: (id: string) => systemApi.deleteFaq(id),
    onSuccess: () => qc.invalidateQueries({ queryKey: ["admin-faqs"] }),
  });
  if (!isAdminUser(user)) return <p className="text-sm text-muted-foreground">Admins only.</p>;
  const groups = new Map<string, Faq[]>();
  for (const f of q.data ?? []) groups.set(f.category, [...(groups.get(f.category) ?? []), f]);
  const cats = [...groups.keys()];
  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="flex items-center gap-2 text-2xl font-bold tracking-tight">
            <HelpCircle className="h-7 w-7 text-primary" /> FAQ
          </h1>
          <p className="mt-1 text-muted-foreground">Questions and answers on the Help Center page (linked in the footer).</p>
        </div>
        <div className="flex gap-2">
          <Button asChild variant="outline">
            <Link href="/faq" target="_blank">
              <ExternalLink className="mr-1.5 h-4 w-4" /> View page
            </Link>
          </Button>
          <Button onClick={() => setEdit({ category: cats[0] ?? "General", is_published: true, sort_order: (q.data?.length ?? 0) + 1 })}>
            <Plus className="mr-1.5 h-4 w-4" /> Add question
          </Button>
        </div>
      </div>
      {q.isLoading ? (
        <Skeleton className="h-48 rounded-xl" />
      ) : !q.data?.length ? (
        <Card>
          <CardContent className="p-8 text-center text-sm text-muted-foreground">No question yet. Add the first one (e.g. “How do I pay with EVC Plus?”).</CardContent>
        </Card>
      ) : (
        cats.map((c) => (
          <section key={c} className="space-y-2">
            <h2 className="text-sm font-semibold uppercase tracking-wide text-muted-foreground">{c}</h2>
            {groups.get(c)!.map((f) => (
              <Card key={f.id}>
                <CardContent className="flex items-start gap-3 p-4">
                  <div className="min-w-0 flex-1">
                    <p className="font-semibold">
                      {f.question} {!f.is_published ? <span className="ml-1 rounded bg-muted px-1.5 py-0.5 text-[10px] font-normal">hidden</span> : null}
                    </p>
                    <p className="mt-1 line-clamp-2 whitespace-pre-line text-sm text-muted-foreground">{f.answer}</p>
                  </div>
                  <Button size="icon" variant="ghost" onClick={() => setEdit(f)} aria-label="Edit">
                    <Pencil className="h-4 w-4" />
                  </Button>
                  <Button size="icon" variant="ghost" className="text-destructive" onClick={() => window.confirm("Delete this question?") && del.mutate(f.id)} aria-label="Delete">
                    <Trash2 className="h-4 w-4" />
                  </Button>
                </CardContent>
              </Card>
            ))}
          </section>
        ))
      )}
      <Dialog open={!!edit} onOpenChange={(o) => !o && setEdit(null)}>
        <DialogContent className="max-w-xl">
          <DialogHeader>
            <DialogTitle>{edit?.id ? "Edit question" : "New question"}</DialogTitle>
            <DialogDescription>Shown on the public Help Center page.</DialogDescription>
          </DialogHeader>
          <div className="space-y-3">
            <div className="space-y-1.5">
              <Label htmlFor="fq-q">Question</Label>
              <Input id="fq-q" value={edit?.question ?? ""} onChange={(e) => setEdit((x) => ({ ...x, question: e.target.value }))} />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="fq-a">Answer</Label>
              <Textarea id="fq-a" rows={6} value={edit?.answer ?? ""} onChange={(e) => setEdit((x) => ({ ...x, answer: e.target.value }))} />
            </div>
            <div className="grid gap-3 sm:grid-cols-[1fr_110px]">
              <div className="space-y-1.5">
                <Label htmlFor="fq-c">Category</Label>
                <Input id="fq-c" list="faq-cats" value={edit?.category ?? ""} onChange={(e) => setEdit((x) => ({ ...x, category: e.target.value }))} placeholder="e.g. Payments" />
                <datalist id="faq-cats">
                  {["General", "Account", "Payments", "Courses", "Certificates", ...cats].filter((v, i, a) => a.indexOf(v) === i).map((c) => (
                    <option key={c} value={c} />
                  ))}
                </datalist>
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="fq-o">Order</Label>
                <Input id="fq-o" inputMode="numeric" value={String(edit?.sort_order ?? 0)} onChange={(e) => setEdit((x) => ({ ...x, sort_order: Number(e.target.value.replace(/[^0-9]/g, "")) || 0 }))} />
              </div>
            </div>
            <div className="flex items-center justify-between rounded-lg border px-3 py-2">
              <span className="text-sm">Show on the website</span>
              <Switch checked={edit?.is_published !== false} onCheckedChange={(v) => setEdit((x) => ({ ...x, is_published: v }))} />
            </div>
          </div>
          <div className="flex justify-end gap-2">
            <Button variant="outline" onClick={() => setEdit(null)}>
              Cancel
            </Button>
            <Button onClick={() => save.mutate()} disabled={save.isPending || !edit?.question?.trim() || !edit?.answer?.trim()}>
              {save.isPending ? <Loader2 className="mr-1.5 h-4 w-4 animate-spin" /> : null} Save
            </Button>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
}
