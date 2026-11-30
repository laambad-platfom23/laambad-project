"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { FileQuestion, Loader2, Plus } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Skeleton } from "@/components/ui/skeleton";
import { ExamCover } from "@/components/exam-prep/exam-cover";
import { examPrepApi, examPrice } from "@/services/api/exam-prep";
import { useAuthStore } from "@/store/auth-store";
import { isAdminUser } from "@/lib/auth-routing";
import { cn, getApiErrorMessage } from "@/lib/utils";
import { STATUS_LOOK } from "@/components/exam-prep/status";

/** A20 (staff): exam preps — instructors build theirs and send them for review; admins publish. */
export default function StaffExamPrepsPage() {
  const user = useAuthStore((s) => s.user);
  const admin = isAdminUser(user);
  const router = useRouter();
  const qc = useQueryClient();
  const q = useQuery({ queryKey: ["staff-exam-preps"], queryFn: () => examPrepApi.staffList().then((r) => r.data) });
  const [open, setOpen] = useState(false);
  const [title, setTitle] = useState("");
  const create = useMutation({
    mutationFn: () => examPrepApi.create({ title: title.trim(), is_free: true, pass_percent: 50 }).then((r) => r.data),
    onSuccess: (e) => {
      qc.invalidateQueries({ queryKey: ["staff-exam-preps"] });
      router.push(`/dashboard/exam-preps/${e.id}`);
    },
    onError: (e) => toast.error(getApiErrorMessage(e, "Could not create")),
  });
  const pay = useQuery({ queryKey: ["exam-prep-payments"], queryFn: () => examPrepApi.pendingPayments().then((r) => r.data.data), enabled: admin && !!q.data?.pending_payments });
  const settle = useMutation({
    mutationFn: (v: { id: string; action: "paid" | "failed" }) => examPrepApi.settlePayment(v.id, v.action),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["exam-prep-payments"] });
      qc.invalidateQueries({ queryKey: ["staff-exam-preps"] });
    },
    onError: (e) => toast.error(getApiErrorMessage(e, "Could not save")),
  });
  const rows = q.data?.data ?? [];
  const pending = rows.filter((r) => r.status === "pending");
  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="flex items-center gap-2 text-2xl font-bold tracking-tight">
            <FileQuestion className="h-7 w-7 text-primary" /> Exam prep
          </h1>
          <p className="mt-1 max-w-2xl text-muted-foreground">
            Practice exams sold like courses and books: multiple choice, true / false, fill in the blank and matching questions.
            {admin ? " Instructors send theirs for review; you publish them." : " Send yours for review when it is ready; the team publishes it."}
          </p>
        </div>
        <Button onClick={() => setOpen(true)}>
          <Plus className="mr-1.5 h-4 w-4" /> New exam prep
        </Button>
      </div>

      {admin && pending.length ? (
        <Card className="border-amber-300">
          <CardContent className="p-4 text-sm">
            <b>{pending.length}</b> exam prep{pending.length === 1 ? "" : "s"} waiting for your review: {pending.map((p) => p.title).join(", ")}
          </CardContent>
        </Card>
      ) : null}

      {admin && pay.data?.length ? (
        <Card>
          <CardContent className="space-y-2 p-4">
            <p className="text-sm font-semibold">WaafiPay payments to check ({pay.data.length})</p>
            {pay.data.map((p) => (
              <div key={p.id} className="flex flex-wrap items-center gap-2 border-t pt-2 text-sm">
                <span className="min-w-0 flex-1">
                  {p.user_name} · {p.exam_title} · {examPrice(p.amount)} · {p.phone ?? ""}
                </span>
                <Button size="sm" variant="outline" disabled={settle.isPending} onClick={() => settle.mutate({ id: p.id, action: "paid" })}>
                  Money received
                </Button>
                <Button size="sm" variant="ghost" disabled={settle.isPending} onClick={() => settle.mutate({ id: p.id, action: "failed" })}>
                  Not paid
                </Button>
              </div>
            ))}
          </CardContent>
        </Card>
      ) : null}

      {q.isLoading ? (
        <Skeleton className="h-48 rounded-xl" />
      ) : !rows.length ? (
        <Card>
          <CardContent className="p-10 text-center text-sm text-muted-foreground">No exam prep yet. Create the first one.</CardContent>
        </Card>
      ) : (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {rows.map((e) => (
            <Link key={e.id} href={`/dashboard/exam-preps/${e.id}`} className="overflow-hidden rounded-xl border bg-card transition hover:shadow-md">
              <ExamCover url={e.cover_url} title={e.title} className="h-28 w-full object-cover" />
              <div className="space-y-1.5 p-4">
                <span className={cn("inline-block rounded-full px-2 py-0.5 text-[11px] font-semibold", STATUS_LOOK[e.status]?.tone)}>{STATUS_LOOK[e.status]?.label ?? e.status}</span>
                <p className="line-clamp-2 font-semibold">{e.title}</p>
                <p className="text-xs text-muted-foreground">
                  {e.question_count} questions · {examPrice(e.effective_price)} · {e.sales} sold
                  {admin && e.instructor_name ? ` · ${e.instructor_name}` : ""}
                </p>
              </div>
            </Link>
          ))}
        </div>
      )}

      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle>New exam prep</DialogTitle>
            <DialogDescription>Give it a name; you add the price, the settings and the questions next.</DialogDescription>
          </DialogHeader>
          <div className="space-y-1.5">
            <Label htmlFor="ep-title">Title</Label>
            <Input id="ep-title" value={title} onChange={(e) => setTitle(e.target.value)} placeholder="e.g. Grade 12 Biology — practice exam" />
          </div>
          <div className="flex justify-end gap-2">
            <Button variant="outline" onClick={() => setOpen(false)}>
              Cancel
            </Button>
            <Button onClick={() => create.mutate()} disabled={create.isPending || !title.trim()}>
              {create.isPending ? <Loader2 className="h-4 w-4 animate-spin" /> : null} Create
            </Button>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
}
