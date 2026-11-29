"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { keepPreviousData, useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Banknote, Check, Loader2, Search, X } from "lucide-react";
import { toast } from "sonner";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Skeleton } from "@/components/ui/skeleton";
import { Textarea } from "@/components/ui/textarea";
import { PaginationBar } from "@/components/ui/pagination-bar";
import { WithdrawalStatus } from "@/components/dashboard/withdrawal-status";
import { financeApi, usd, type AdminWithdrawal } from "@/services/api/finance";
import { useAuthStore } from "@/store/auth-store";
import { isAdminUser } from "@/lib/auth-routing";
import { cn, formatDate, getApiErrorMessage, getInitials } from "@/lib/utils";

const TABS = [
  { key: "pending", label: "Waiting" },
  { key: "approved", label: "Paid" },
  { key: "rejected", label: "Rejected" },
  { key: "cancelled", label: "Cancelled" },
  { key: "all", label: "All" },
];

/** A18: admins review instructors' payout requests — pay them (with the transfer reference) or reject (with a reason). */
export default function WithdrawalsPage() {
  const user = useAuthStore((s) => s.user);
  const qc = useQueryClient();
  const [status, setStatus] = useState("pending");
  const [text, setText] = useState("");
  const [q, setQ] = useState("");
  const [page, setPage] = useState(1);
  const [acting, setActing] = useState<{ w: AdminWithdrawal; action: "approve" | "reject" } | null>(null);
  useEffect(() => {
    const t = setTimeout(() => {
      setQ(text.trim());
      setPage(1);
    }, 300);
    return () => clearTimeout(t);
  }, [text]);
  const admin = isAdminUser(user);
  const { data, isLoading, isFetching } = useQuery({
    queryKey: ["admin-withdrawals", status, q, page],
    queryFn: () => financeApi.adminWithdrawals({ status, q, page }).then((r) => r.data),
    enabled: admin,
    placeholderData: keepPreviousData,
  });
  if (user && !admin) return <p className="py-16 text-center text-muted-foreground">Admins only.</p>;

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="flex items-center gap-2 text-2xl font-bold tracking-tight">
            <Banknote className="h-7 w-7 text-primary" /> Withdrawal requests
          </h1>
          <p className="mt-1 text-muted-foreground">Send the money first, then mark the request as paid with the transfer reference. The instructor is told by e-mail.</p>
        </div>
        <Link href="/dashboard/earnings" className="text-sm font-semibold text-brand hover:underline">
          Earnings &amp; commission →
        </Link>
      </div>

      <div className="flex flex-wrap items-center gap-2">
        <div className="inline-flex flex-wrap rounded-full border bg-card p-1">
          {TABS.map((t) => (
            <button
              key={t.key}
              type="button"
              onClick={() => {
                setStatus(t.key);
                setPage(1);
              }}
              className={cn("rounded-full px-3 py-1.5 text-sm font-semibold", status === t.key ? "bg-brand text-white" : "text-muted-foreground hover:text-foreground")}
            >
              {t.label}
              {data?.counts[t.key]?.count ? <span className="ml-1 opacity-80">({data.counts[t.key].count})</span> : null}
            </button>
          ))}
        </div>
        <div className="relative w-full sm:w-64">
          <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
          <Input value={text} onChange={(e) => setText(e.target.value)} placeholder="Search an instructor" className="pl-9" />
        </div>
        {isFetching && !isLoading ? <span className="text-xs text-muted-foreground">Loading…</span> : null}
      </div>

      {isLoading || !data ? (
        <Skeleton className="h-64 rounded-xl" />
      ) : !data.data.length ? (
        <Card className="border-dashed">
          <CardContent className="py-14 text-center text-sm text-muted-foreground">No requests here.</CardContent>
        </Card>
      ) : (
        <div className="space-y-4">
          <ul className="space-y-3">
            {data.data.map((w) => (
              <li key={w.id} className="rounded-xl border bg-card p-4">
                <div className="flex flex-wrap items-start gap-3">
                  <Avatar className="h-10 w-10">
                    {w.instructor?.avatar_url ? <AvatarImage src={w.instructor.avatar_url} alt="" className="object-cover" /> : null}
                    <AvatarFallback className="text-xs">{getInitials(w.instructor?.name ?? "?")}</AvatarFallback>
                  </Avatar>
                  <div className="min-w-0 flex-1">
                    <p className="flex flex-wrap items-center gap-2">
                      <span className="text-lg font-bold tabular-nums">{usd(w.amount)}</span>
                      <WithdrawalStatus status={w.status} />
                      {w.source === "old_site" ? <span className="rounded-full bg-muted px-1.5 text-[10px] font-semibold uppercase">old site</span> : null}
                    </p>
                    <p className="text-sm font-medium">{w.instructor?.name ?? "—"}</p>
                    <p className="text-xs text-muted-foreground">
                      {w.instructor?.email} · asked {w.created_at ? formatDate(w.created_at) : "—"}
                    </p>
                    <p className="mt-1.5 text-sm">
                      <b>{w.method ?? "—"}</b>
                      {w.details ? <span className="text-muted-foreground"> · {w.details}</span> : null}
                    </p>
                    {w.note ? <p className="text-xs text-muted-foreground">“{w.note}”</p> : null}
                    {w.reference ? <p className="text-xs text-success">Reference: {w.reference}</p> : null}
                    {w.admin_note ? <p className="text-xs text-destructive">Reason: {w.admin_note}</p> : null}
                    {w.status === "pending" && w.balance_after != null ? (
                      <p className={cn("mt-1 text-xs", w.balance_after < 0 ? "font-semibold text-destructive" : "text-muted-foreground")}>
                        Balance left after this payout: {usd(w.balance_after)}
                        {w.balance_after < 0 ? " — more than the instructor has (a refund came in)" : ""}
                      </p>
                    ) : null}
                  </div>
                  {w.status === "pending" ? (
                    <div className="flex shrink-0 gap-2">
                      <Button size="sm" onClick={() => setActing({ w, action: "approve" })}>
                        <Check className="h-4 w-4" /> Mark paid
                      </Button>
                      <Button size="sm" variant="outline" className="text-destructive hover:text-destructive" onClick={() => setActing({ w, action: "reject" })}>
                        <X className="h-4 w-4" /> Reject
                      </Button>
                    </div>
                  ) : w.processed_at ? (
                    <span className="text-xs text-muted-foreground">{formatDate(w.processed_at)}</span>
                  ) : null}
                </div>
              </li>
            ))}
          </ul>
          <PaginationBar page={data.page} pageSize={data.page_size} total={data.total} onPage={setPage} noun="requests" />
        </div>
      )}

      {acting ? (
        <ActDialog
          w={acting.w}
          action={acting.action}
          onClose={() => setActing(null)}
          onDone={() => {
            setActing(null);
            qc.invalidateQueries({ queryKey: ["admin-withdrawals"] });
            qc.invalidateQueries({ queryKey: ["admin-earnings"] });
          }}
        />
      ) : null}
    </div>
  );
}

function ActDialog({ w, action, onClose, onDone }: { w: AdminWithdrawal; action: "approve" | "reject"; onClose: () => void; onDone: () => void }) {
  const [reference, setReference] = useState("");
  const [note, setNote] = useState("");
  const go = useMutation({
    mutationFn: () => financeApi.processWithdrawal(w.id, { action, reference: reference.trim() || undefined, note: note.trim() || undefined }),
    onSuccess: () => {
      toast.success(action === "approve" ? "Marked as paid — the instructor was told" : "Rejected — the amount is back in the instructor's balance");
      onDone();
    },
    onError: (e) => toast.error(getApiErrorMessage(e, "Could not save")),
  });
  return (
    <Dialog open onOpenChange={(o) => !o && onClose()}>
      <DialogContent className="max-w-md">
        <DialogHeader>
          <DialogTitle>
            {action === "approve" ? "Mark as paid" : "Reject request"} — {usd(w.amount)}
          </DialogTitle>
          <DialogDescription>
            {w.instructor?.name} · {w.method} {w.details ? `· ${w.details}` : ""}
          </DialogDescription>
        </DialogHeader>
        <div className="space-y-3">
          {action === "approve" ? (
            <div className="space-y-1.5">
              <Label>Transfer reference (recommended)</Label>
              <Input value={reference} onChange={(e) => setReference(e.target.value)} placeholder="e.g. EVC transaction ID" />
            </div>
          ) : null}
          <div className="space-y-1.5">
            <Label>{action === "approve" ? "Note (optional)" : "Reason (the instructor sees it)"}</Label>
            <Textarea value={note} onChange={(e) => setNote(e.target.value)} rows={3} />
          </div>
          <div className="flex justify-end gap-2">
            <Button variant="outline" onClick={onClose}>
              Cancel
            </Button>
            <Button
              onClick={() => go.mutate()}
              disabled={go.isPending || (action === "reject" && !note.trim())}
              variant={action === "reject" ? "destructive" : "default"}
            >
              {go.isPending ? <Loader2 className="h-4 w-4 animate-spin" /> : null}
              {action === "approve" ? "Mark paid" : "Reject"}
            </Button>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}
