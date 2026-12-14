"use client";

import { useState } from "react";
import Link from "next/link";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { CheckCircle2, Copy, Hourglass, Loader2, RefreshCw, XCircle } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Skeleton } from "@/components/ui/skeleton";
import { PageTitle } from "@/components/dashboard/page-header";
import { formatMoney } from "@/components/dashboard/orders-table";
import { unconfirmedPaymentsApi, type UnconfirmedPayment } from "@/services/api/orders";
import { useAuthStore } from "@/store/auth-store";
import { isAdminUser } from "@/lib/auth-routing";
import { getApiErrorMessage } from "@/lib/utils";

const KIND_LABEL: Record<UnconfirmedPayment["rows"][number]["kind"], string> = {
  course: "Course",
  book: "Book",
  bundle: "Diploma",
  exam_prep: "Exam prep",
};

/**
 * F5: WaafiPay payments with no clear answer 10 minutes after the checkout. Search the reference in the
 * WaafiPay merchant portal, then approve (the money arrived: the student gets access) or mark failed.
 */
export default function UnconfirmedPaymentsPage() {
  const user = useAuthStore((s) => s.user);
  const admin = !!user && isAdminUser(user);
  const q = useQuery({
    queryKey: ["unconfirmed-payments"],
    queryFn: () => unconfirmedPaymentsApi.list().then((r) => r.data),
    enabled: admin,
    refetchInterval: 60_000,
  });
  if (user && !admin) return <p className="p-6 text-muted-foreground">Only administrators can see payments.</p>;
  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <PageTitle icon={Hourglass}>Unconfirmed WaafiPay payments</PageTitle>
          <p className="mt-1 max-w-3xl text-muted-foreground">
            WaafiPay gave no clear answer for these payments, and they are still pending {q.data?.unconfirmed_after_minutes ?? 10} minutes later. Search
            each reference in the WaafiPay merchant portal. If the money arrived, approve it; if it did not, mark it failed. A cart is one charge, so all
            its items are approved or failed together.
          </p>
        </div>
        <Button variant="outline" size="sm" onClick={() => q.refetch()} disabled={q.isFetching}>
          <RefreshCw className={q.isFetching ? "h-4 w-4 animate-spin" : "h-4 w-4"} /> Refresh
        </Button>
      </div>
      {q.isLoading ? (
        <div className="space-y-2">
          {[1, 2].map((i) => (
            <Skeleton key={i} className="h-32 rounded-xl" />
          ))}
        </div>
      ) : q.isError ? (
        <p className="text-sm text-destructive">{getApiErrorMessage(q.error, "Could not load the payments")}</p>
      ) : !q.data?.data.length ? (
        <Card className="border-dashed">
          <CardContent className="py-14 text-center text-sm text-muted-foreground">
            <CheckCircle2 className="mx-auto mb-3 h-10 w-10 text-muted-foreground/40" />
            No unconfirmed WaafiPay payments.
          </CardContent>
        </Card>
      ) : (
        <div className="space-y-3">
          {q.data.data.map((p) => (
            <PaymentCard key={p.reference} p={p} />
          ))}
        </div>
      )}
      <p className="text-sm text-muted-foreground">
        Older payments without a reference are on the{" "}
        <Link href="/dashboard/orders" className="font-medium text-brand hover:underline">
          Orders &amp; payments
        </Link>{" "}
        page.
      </p>
    </div>
  );
}

function PaymentCard({ p }: { p: UnconfirmedPayment }) {
  const qc = useQueryClient();
  const [confirm, setConfirm] = useState<"approve" | "fail" | null>(null);
  const [reference, setReference] = useState(p.transaction_id ?? "");
  const [note, setNote] = useState("");
  const row = p.rows[0];
  const done = () => {
    setConfirm(null);
    qc.invalidateQueries({ queryKey: ["unconfirmed-payments"] });
    qc.invalidateQueries({ queryKey: ["admin-orders"] });
  };
  const approve = useMutation({
    mutationFn: () => unconfirmedPaymentsApi.approve(row, reference.trim() || undefined).then((r) => r.data),
    onSuccess: (r) => {
      toast.success(r.already ? "This payment was already confirmed." : "Approved: the student has access now.");
      done();
    },
    onError: (e) => toast.error(getApiErrorMessage(e, "Could not approve")),
  });
  const fail = useMutation({
    mutationFn: () => unconfirmedPaymentsApi.fail(row, note.trim() || undefined).then((r) => r.data),
    onSuccess: () => {
      toast.success("Marked failed: no access was given.");
      done();
    },
    onError: (e) => {
      toast.error(getApiErrorMessage(e, "Could not mark it failed"));
      qc.invalidateQueries({ queryKey: ["unconfirmed-payments"] });
    },
  });
  const busy = approve.isPending || fail.isPending;
  const copy = () =>
    navigator.clipboard.writeText(p.reference).then(
      () => toast.success("Reference copied"),
      () => toast.error("Could not copy")
    );

  return (
    <Card>
      <CardContent className="space-y-3 p-4">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="min-w-0 space-y-1">
            <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">Reference to search in WaafiPay</p>
            <button type="button" onClick={copy} className="inline-flex max-w-full items-center gap-1.5 break-all text-left font-mono text-sm hover:text-brand" title="Copy">
              {p.reference} <Copy className="h-3.5 w-3.5 shrink-0" />
            </button>
            <p className="text-xs text-muted-foreground">
              {new Date(p.created_at).toLocaleString("en-GB", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" })}
              {p.payer_phone ? <span className="ml-2">payer {p.payer_phone}</span> : null}
              {p.transaction_id ? <span className="ml-2">WaafiPay transaction {p.transaction_id}</span> : null}
            </p>
          </div>
          <p className="whitespace-nowrap text-lg font-bold tabular-nums">{formatMoney(p.amount, p.currency)}</p>
        </div>
        <div className="text-sm">
          <p className="font-medium">{p.student_name ?? "Unknown student"}</p>
          <p className="text-xs text-muted-foreground">{[p.student_email, p.student_phone].filter(Boolean).join(" · ")}</p>
        </div>
        <ul className="space-y-0.5 text-sm">
          {p.rows.map((r) => (
            <li key={`${r.kind}:${r.id}`} className="flex justify-between gap-3">
              <span className="min-w-0 truncate">
                <span className="mr-2 text-xs font-semibold uppercase text-muted-foreground">{KIND_LABEL[r.kind]}</span>
                {r.item_title}
              </span>
              {p.rows.length > 1 ? <span className="tabular-nums text-muted-foreground">{formatMoney(r.amount, p.currency)}</span> : null}
            </li>
          ))}
        </ul>
        {confirm === "approve" ? (
          <div className="flex flex-wrap items-center gap-2 rounded-lg bg-muted/50 p-3">
            <Input
              value={reference}
              onChange={(e) => setReference(e.target.value)}
              placeholder="WaafiPay transaction id (optional)"
              aria-label="WaafiPay transaction id"
              className="h-9 max-w-xs"
            />
            <Button size="sm" onClick={() => approve.mutate()} disabled={busy}>
              {approve.isPending ? <Loader2 className="h-4 w-4 animate-spin" /> : <CheckCircle2 className="h-4 w-4" />} Yes, the money arrived
            </Button>
            <Button size="sm" variant="ghost" onClick={() => setConfirm(null)} disabled={busy}>
              Cancel
            </Button>
          </div>
        ) : confirm === "fail" ? (
          <div className="flex flex-wrap items-center gap-2 rounded-lg bg-muted/50 p-3">
            <Input value={note} onChange={(e) => setNote(e.target.value)} placeholder="Note (optional)" aria-label="Note" className="h-9 max-w-xs" />
            <Button size="sm" variant="destructive" onClick={() => fail.mutate()} disabled={busy}>
              {fail.isPending ? <Loader2 className="h-4 w-4 animate-spin" /> : <XCircle className="h-4 w-4" />} Yes, not in WaafiPay
            </Button>
            <Button size="sm" variant="ghost" onClick={() => setConfirm(null)} disabled={busy}>
              Cancel
            </Button>
          </div>
        ) : (
          <div className="flex flex-wrap gap-2">
            <Button size="sm" onClick={() => setConfirm("approve")}>
              <CheckCircle2 className="h-4 w-4" /> Approve
            </Button>
            <Button size="sm" variant="outline" onClick={() => setConfirm("fail")}>
              <XCircle className="h-4 w-4" /> Mark failed
            </Button>
          </div>
        )}
      </CardContent>
    </Card>
  );
}
