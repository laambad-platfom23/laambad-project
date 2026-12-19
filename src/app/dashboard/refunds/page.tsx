"use client";

import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Loader2, Undo2, Wallet } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Skeleton } from "@/components/ui/skeleton";
import { money, walletApi } from "@/services/api/wallet";
import { useAuthStore } from "@/store/auth-store";
import { isAdminUser } from "@/lib/auth-routing";
import { getApiErrorMessage } from "@/lib/utils";
import { PageTitle } from "@/components/dashboard/page-header";

const fmt = (iso: string) => new Date(iso).toLocaleString("en-GB", { day: "numeric", month: "short", year: "numeric", hour: "2-digit", minute: "2-digit" });

/** A20 (admin): refunds students took to their balance, and who holds a balance (with a correction tool). */
export default function RefundsPage() {
  const user = useAuthStore((s) => s.user);
  const qc = useQueryClient();
  const q = useQuery({ queryKey: ["admin-wallet"], queryFn: () => walletApi.admin().then((r) => r.data), enabled: isAdminUser(user) });
  const [adjust, setAdjust] = useState<{ user_id: string; name: string } | null>(null);
  const [amount, setAmount] = useState("");
  const [reason, setReason] = useState("");
  // F7: refund requests over the automatic limit — approve (credit + close) or decline (the course stays open)
  const decide = useMutation({
    mutationFn: ({ paymentId, approve }: { paymentId: string; approve: boolean }) =>
      approve ? walletApi.approveRequest(paymentId) : walletApi.declineRequest(paymentId),
    onSuccess: (_r, v) => {
      toast.success(v.approve ? "Refund approved: the amount is on the student's balance" : "Request declined: the course stays open");
      qc.invalidateQueries({ queryKey: ["admin-wallet"] });
    },
    onError: (e) => toast.error(getApiErrorMessage(e, "Could not save")),
  });
  const save = useMutation({
    mutationFn: () => walletApi.adjust(adjust!.user_id, Math.round(parseFloat(amount) * 100), reason.trim()),
    onSuccess: () => {
      toast.success("Balance corrected");
      setAdjust(null);
      setAmount("");
      setReason("");
      qc.invalidateQueries({ queryKey: ["admin-wallet"] });
    },
    onError: (e) => toast.error(getApiErrorMessage(e, "Could not save")),
  });
  if (!isAdminUser(user)) return <p className="text-sm text-muted-foreground">Admins only.</p>;
  const d = q.data;
  return (
    <div className="space-y-6">
      <div>
        <PageTitle icon={Undo2}>Refunds & balances</PageTitle>
        <p className="mt-1 text-muted-foreground">
          {d
            ? `Students refund a course themselves within ${d.rules.days} days when they opened at most ${d.rules.maxVideosOpened}% of its videos, downloaded none of its files, did not take its final quiz and never refunded it before. One refund every ${d.rules.autoEveryDays} days is automatic; later requests wait for you below. The money becomes Laambad balance (no cash back); the course closes and the instructor earning is reversed.`
            : "Refunds to balance"}
        </p>
      </div>
      {q.isLoading || !d ? (
        <Skeleton className="h-40 rounded-xl" />
      ) : (
        <>
          <div className="grid gap-3 sm:grid-cols-2">
            <Card>
              <CardContent className="p-5">
                <p className="text-sm text-muted-foreground">Balance held by students</p>
                <p className="text-3xl font-bold">{money(d.total_balance)}</p>
              </CardContent>
            </Card>
            <Card>
              <CardContent className="p-5">
                <p className="text-sm text-muted-foreground">Refunds (last 200)</p>
                <p className="text-3xl font-bold">
                  {d.refunds.length} · {money(d.refunds.reduce((s, r) => s + r.amount, 0))}
                </p>
              </CardContent>
            </Card>
          </div>

          {d.requests.length ? (
            <section className="space-y-2">
              <h2 className="text-lg font-semibold">Waiting for you ({d.requests.length})</h2>
              <Card>
                <CardContent className="divide-y p-0">
                  {d.requests.map((r) => (
                    <div key={r.payment_id} className="flex flex-wrap items-center gap-3 px-4 py-3 text-sm">
                      <div className="min-w-0 flex-1">
                        <p className="font-medium">
                          {r.user_name} · {r.course_title} · {money(r.amount)}
                        </p>
                        <p className="text-xs text-muted-foreground">
                          {r.user_email}
                          {r.paid_at ? ` · paid ${fmt(r.paid_at)}` : ""}
                          {r.requested_at ? ` · asked ${fmt(r.requested_at)}` : ""}
                        </p>
                        {r.reason ? <p className="mt-1 text-xs text-muted-foreground">{r.reason}</p> : null}
                      </div>
                      <Button size="sm" disabled={decide.isPending} onClick={() => decide.mutate({ paymentId: r.payment_id, approve: true })}>
                        Approve
                      </Button>
                      <Button size="sm" variant="outline" disabled={decide.isPending} onClick={() => decide.mutate({ paymentId: r.payment_id, approve: false })}>
                        Decline
                      </Button>
                    </div>
                  ))}
                </CardContent>
              </Card>
            </section>
          ) : null}

          <section className="space-y-2">
            <h2 className="text-lg font-semibold">Refunds</h2>
            <Card>
              <CardContent className="overflow-x-auto p-0">
                <table className="w-full min-w-[640px] text-sm">
                  <thead className="bg-muted/50 text-left text-xs text-muted-foreground">
                    <tr>
                      <th className="px-4 py-2">Student</th>
                      <th className="px-4 py-2">Course</th>
                      <th className="px-4 py-2">Amount</th>
                      <th className="px-4 py-2">Watched</th>
                      <th className="px-4 py-2">Reason</th>
                      <th className="px-4 py-2">When</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y">
                    {d.refunds.length ? (
                      d.refunds.map((r) => (
                        <tr key={r.id}>
                          <td className="px-4 py-2">
                            <p className="font-medium">{r.user_name}</p>
                            <p className="text-xs text-muted-foreground">{r.user_email}</p>
                          </td>
                          <td className="px-4 py-2">{r.course_title}</td>
                          <td className="px-4 py-2 font-semibold">{money(r.amount)}</td>
                          <td className="px-4 py-2">{r.watched_percent ?? 0}%</td>
                          <td className="max-w-[260px] px-4 py-2 text-muted-foreground">{r.reason}</td>
                          <td className="whitespace-nowrap px-4 py-2 text-xs text-muted-foreground">{fmt(r.created_at)}</td>
                        </tr>
                      ))
                    ) : (
                      <tr>
                        <td colSpan={6} className="px-4 py-6 text-center text-muted-foreground">
                          No refunds yet.
                        </td>
                      </tr>
                    )}
                  </tbody>
                </table>
              </CardContent>
            </Card>
          </section>

          <section className="space-y-2">
            <h2 className="flex items-center gap-2 text-lg font-semibold">
              <Wallet className="h-5 w-5" /> Balances
            </h2>
            <Card>
              <CardContent className="divide-y p-0">
                {d.balances.length ? (
                  d.balances.map((b) => (
                    <div key={b.user_id} className="flex flex-wrap items-center gap-3 px-4 py-3 text-sm">
                      <div className="min-w-0 flex-1">
                        <p className="font-medium">{b.user_name}</p>
                        <p className="text-xs text-muted-foreground">{b.user_email}</p>
                      </div>
                      <span className="font-semibold tabular-nums">{money(b.balance)}</span>
                      <Button size="sm" variant="outline" onClick={() => setAdjust({ user_id: b.user_id, name: b.user_name })}>
                        Correct
                      </Button>
                    </div>
                  ))
                ) : (
                  <p className="px-4 py-6 text-center text-sm text-muted-foreground">Nobody holds a balance.</p>
                )}
              </CardContent>
            </Card>
          </section>
        </>
      )}

      <Dialog open={!!adjust} onOpenChange={(o) => !o && setAdjust(null)}>
        <DialogContent className="max-w-sm">
          <DialogHeader>
            <DialogTitle>Correct the balance</DialogTitle>
            <DialogDescription>{adjust?.name} — use a minus sign to take money off.</DialogDescription>
          </DialogHeader>
          <div className="space-y-3">
            <div className="space-y-1.5">
              <Label htmlFor="adj-amount">Amount (USD)</Label>
              <Input id="adj-amount" inputMode="decimal" value={amount} onChange={(e) => setAmount(e.target.value)} placeholder="e.g. -5 or 10" />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="adj-reason">Reason</Label>
              <Input id="adj-reason" value={reason} onChange={(e) => setReason(e.target.value)} />
            </div>
          </div>
          <div className="flex justify-end gap-2">
            <Button variant="outline" onClick={() => setAdjust(null)}>
              Cancel
            </Button>
            <Button onClick={() => save.mutate()} disabled={save.isPending || !amount.trim() || !reason.trim() || !Number.isFinite(parseFloat(amount))}>
              {save.isPending ? <Loader2 className="h-4 w-4 animate-spin" /> : null} Save
            </Button>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
}
