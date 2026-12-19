"use client";

import { useState } from "react";
import Link from "next/link";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { CheckCircle2, Clock, Loader2, Undo2, Wallet, XCircle } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Label } from "@/components/ui/label";
import { Skeleton } from "@/components/ui/skeleton";
import { Textarea } from "@/components/ui/textarea";
import { money, walletApi, type RefundableOrder } from "@/services/api/wallet";
import { cn, getApiErrorMessage } from "@/lib/utils";
import { PageTitle } from "@/components/dashboard/page-header";

const fmtDate = (iso: string | null) =>
  iso ? new Date(iso).toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric" }) : "—";

/**
 * A20: the student's Laambad balance. A course bought in the last days can be refunded here when the rules
 * are met: the course closes and the money becomes balance for other courses and exam preps.
 */
export default function WalletPage() {
  const qc = useQueryClient();
  const q = useQuery({ queryKey: ["my-wallet"], queryFn: () => walletApi.mine().then((r) => r.data), refetchOnMount: "always" });
  const [refund, setRefund] = useState<RefundableOrder | null>(null);
  const [reason, setReason] = useState("");
  const ask = useMutation({
    mutationFn: () => walletApi.requestRefund(refund!.payment_id, reason.trim()),
    onSuccess: (r) => {
      // F7: over the automatic limit the request waits for an admin
      if ("queued" in r.data) toast.info(r.data.message);
      else toast.success(`${money(r.data.credited)} was added to your balance`);
      setRefund(null);
      setReason("");
      qc.invalidateQueries({ queryKey: ["my-wallet"] });
      qc.invalidateQueries({ queryKey: ["my-orders"] });
      qc.invalidateQueries({ queryKey: ["dashboard-overview"] });
    },
    onError: (e) => toast.error(getApiErrorMessage(e, "The refund could not be made")),
  });
  const d = q.data;
  return (
    <div className="space-y-6">
      <div>
        <PageTitle icon={Wallet}>Balance & refunds</PageTitle>
        <p className="mt-1 text-muted-foreground">Refunds become Laambad balance that you can spend on other courses and exam preps.</p>
      </div>

      {q.isLoading || !d ? (
        <Skeleton className="h-32 rounded-xl" />
      ) : (
        <>
          <Card className="overflow-hidden border-0 bg-brand-navy text-white">
            <CardContent className="flex flex-wrap items-center justify-between gap-4 p-6">
              <div>
                <p className="text-sm text-white/70">Your balance</p>
                <p className="text-4xl font-black tracking-tight">{money(d.balance)}</p>
              </div>
              <Button asChild className="bg-brand-orange text-white hover:bg-brand-orange-hover">
                <Link href="/courses">Spend it on a course</Link>
              </Button>
            </CardContent>
          </Card>

          <section className="space-y-3">
            <div>
              <h2 className="flex items-center gap-2 text-lg font-semibold">
                <Undo2 className="h-5 w-5 text-primary" /> Ask for a refund
              </h2>
              <p className="text-sm text-muted-foreground">
                Possible within {d.rules.days} days of the payment, when you opened no more than {d.rules.maxVideosOpened}% of the course&apos;s
                videos, downloaded none of its files, did not take its final quiz, and it was never refunded before. The course closes and the
                amount goes to your balance right away (no cash is paid back). One refund every {d.rules.autoEveryDays} days is automatic; an
                admin reviews any other request.{" "}
                <Link href="/refund-policy" className="font-medium text-brand hover:underline">
                  Refund Policy
                </Link>
              </p>
            </div>
            {!d.refundable.length ? (
              <Card>
                <CardContent className="p-5 text-sm text-muted-foreground">You have no course payment from the last {d.rules.days} days.</CardContent>
              </Card>
            ) : (
              <div className="grid gap-3">
                {d.refundable.map((o) => (
                  <Card key={o.payment_id}>
                    <CardContent className="flex flex-wrap items-center gap-4 p-4">
                      <div className="min-w-0 flex-1">
                        <p className="truncate font-semibold">{o.course_title}</p>
                        <p className="text-xs text-muted-foreground">
                          {money(o.amount)} · paid {fmtDate(o.paid_at)} · videos opened {o.videos_opened}% · watched {o.watched}%
                          {o.deadline ? ` · refund until ${fmtDate(o.deadline)}` : ""}
                        </p>
                        {!o.eligible ? (
                          <p className="mt-1 flex items-start gap-1 text-xs text-destructive">
                            <XCircle className="mt-0.5 h-3.5 w-3.5 shrink-0" /> {o.reasons.join(" · ")}
                          </p>
                        ) : (
                          <p className="mt-1 flex items-center gap-1 text-xs text-success">
                            <CheckCircle2 className="h-3.5 w-3.5" /> Can be refunded to your balance
                          </p>
                        )}
                      </div>
                      <Button variant="outline" disabled={!o.eligible} onClick={() => setRefund(o)}>
                        Refund to balance
                      </Button>
                    </CardContent>
                  </Card>
                ))}
              </div>
            )}
          </section>

          <section className="space-y-3">
            <h2 className="flex items-center gap-2 text-lg font-semibold">
              <Clock className="h-5 w-5 text-primary" /> History
            </h2>
            {!d.history.length ? (
              <p className="text-sm text-muted-foreground">Nothing yet.</p>
            ) : (
              <Card>
                <CardContent className="divide-y p-0">
                  {d.history.map((h) => (
                    <div key={h.id} className="flex items-center gap-3 px-4 py-3 text-sm">
                      <div className="min-w-0 flex-1">
                        <p className="truncate font-medium">
                          {h.kind === "refund" ? `Refund: ${h.course_title ?? "course"}` : h.kind === "purchase" ? h.reason ?? "Purchase" : `Correction: ${h.reason ?? ""}`}
                        </p>
                        <p className="text-xs text-muted-foreground">{fmtDate(h.created_at)}</p>
                      </div>
                      <span className={cn("font-semibold tabular-nums", h.amount >= 0 ? "text-success" : "text-foreground")}>
                        {h.amount >= 0 ? "+" : "−"}
                        {money(Math.abs(h.amount))}
                      </span>
                    </div>
                  ))}
                </CardContent>
              </Card>
            )}
          </section>
        </>
      )}

      <Dialog open={!!refund} onOpenChange={(o) => !o && setRefund(null)}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle>Refund to your balance</DialogTitle>
            <DialogDescription>
              {refund ? `${refund.course_title} — ${money(refund.amount)} goes to your Laambad balance and the course closes.` : ""}
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-1.5">
            <Label htmlFor="refund-reason">Why do you want a refund?</Label>
            <Textarea id="refund-reason" rows={3} value={reason} onChange={(e) => setReason(e.target.value)} placeholder="e.g. the course is not what I expected" />
          </div>
          <div className="flex justify-end gap-2">
            <Button variant="outline" onClick={() => setRefund(null)}>
              Cancel
            </Button>
            <Button onClick={() => ask.mutate()} disabled={ask.isPending || reason.trim().length < 5}>
              {ask.isPending ? <Loader2 className="h-4 w-4 animate-spin" /> : null} Refund to balance
            </Button>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
}
