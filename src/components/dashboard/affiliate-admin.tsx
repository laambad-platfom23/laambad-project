"use client";

import Link from "next/link";
import { useState } from "react";
import { keepPreviousData, useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { BellRing, FileText, Loader2, Wallet } from "lucide-react";
import { toast } from "sonner";
import { Panel } from "@/components/dashboard/page-header";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Skeleton } from "@/components/ui/skeleton";
import { PaginationBar } from "@/components/ui/pagination-bar";
import { growthApi } from "@/services/api/growth";
import { cn, getApiErrorMessage } from "@/lib/utils";

const money = (n: number) => `$${n.toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
const day = (iso: string | null) => (iso ? new Date(iso).toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric" }) : "—");
const W_STATUS: Record<string, [string, string]> = {
  pending: ["Waiting", "bg-warning-soft text-warning"],
  paid: ["Paid", "bg-success-soft text-success"],
  rejected: ["Not approved", "bg-destructive/10 text-destructive"],
  cancelled: ["Cancelled", "bg-muted text-muted-foreground"],
};

/** A38: the affiliates' withdrawal requests — pay (with the reference) or reject (the money goes back) */
export function AffiliateWithdrawalsPanel() {
  const qc = useQueryClient();
  const [status, setStatus] = useState("pending");
  const [page, setPage] = useState(1);
  const q = useQuery({
    queryKey: ["admin-affiliate-withdrawals", status, page],
    queryFn: () => growthApi.adminAffiliateWithdrawals({ status: status || undefined, page }).then((r) => r.data),
    placeholderData: keepPreviousData,
  });
  const act = useMutation({
    mutationFn: (v: { id: string; action: "pay" | "reject"; reference?: string; note?: string }) => growthApi.processAffiliateWithdrawal(v.id, v),
    onSuccess: (_r, v) => {
      toast.success(v.action === "pay" ? "Marked as paid — the affiliate was told" : "Rejected — the money is back in their balance");
      void qc.invalidateQueries({ queryKey: ["admin-affiliate-withdrawals"] });
      void qc.invalidateQueries({ queryKey: ["admin-affiliates"] });
      void qc.invalidateQueries({ queryKey: ["admin-commissions"] });
    },
    onError: (e) => toast.error(getApiErrorMessage(e, "Could not update the request")),
  });
  return (
    <Panel
      title={`Withdrawal requests${q.data?.pending.count ? ` · ${q.data.pending.count} waiting (${money(q.data.pending.amount)})` : ""}`}
      icon={Wallet}
      action={
        <div className="flex gap-1 rounded-xl border p-1">
          {[
            ["pending", "Waiting"],
            ["paid", "Paid"],
            ["rejected", "Rejected"],
            ["", "All"],
          ].map(([s, label]) => (
            <button
              key={s || "all"}
              type="button"
              onClick={() => (setStatus(s), setPage(1))}
              className={cn("rounded-lg px-2.5 py-1 text-xs font-semibold", status === s ? "bg-brand-navy text-white" : "text-muted-foreground hover:bg-muted")}
            >
              {label}
            </button>
          ))}
        </div>
      }
    >
      {q.isLoading ? (
        <Skeleton className="m-4 h-32 rounded-xl" />
      ) : !q.data?.data.length ? (
        <p className="py-8 text-center text-sm text-muted-foreground">No withdrawal requests here.</p>
      ) : (
        <>
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b text-left text-xs uppercase tracking-wide text-muted-foreground">
                  <th className="px-4 py-2">Date</th>
                  <th className="py-2 pr-3">Affiliate</th>
                  <th className="py-2 pr-3">Send to</th>
                  <th className="py-2 pr-3 text-right">Amount</th>
                  <th className="py-2 pr-3">Status</th>
                  <th className="py-2 pr-4" />
                </tr>
              </thead>
              <tbody>
                {q.data.data.map((w) => {
                  const [label, cls] = W_STATUS[w.status] ?? [w.status, ""];
                  return (
                    <tr key={w.id} className="border-b last:border-0">
                      <td className="whitespace-nowrap px-4 py-2.5">{day(w.created_at)}</td>
                      <td className="py-2.5 pr-3">
                        <p className="font-medium">{w.person?.name}</p>
                        <p className="text-xs text-muted-foreground">
                          {w.person?.email}
                          {w.person?.phone ? ` · ${w.person.phone}` : ""}
                        </p>
                      </td>
                      <td className="py-2.5 pr-3">
                        <p className="font-semibold">{w.method_label}</p>
                        <p className="font-mono text-xs">{w.account}</p>
                        {w.account_name ? <p className="text-xs text-muted-foreground">{w.account_name}</p> : null}
                        {w.reference ? <p className="text-xs text-muted-foreground">Ref: {w.reference}</p> : null}
                      </td>
                      <td className="py-2.5 pr-3 text-right font-bold tabular-nums">{money(w.amount)}</td>
                      <td className="py-2.5 pr-3">
                        <span className={cn("rounded-full px-2 py-0.5 text-xs font-semibold", cls)}>{label}</span>
                      </td>
                      <td className="whitespace-nowrap py-2.5 pr-4 text-right">
                        {w.status === "pending" ? (
                          <>
                            <Button
                              size="sm"
                              className="bg-success text-success-foreground hover:bg-success/90"
                              disabled={act.isPending}
                              onClick={() => {
                                const ref = window.prompt(`Pay ${money(w.amount)} to ${w.method_label} ${w.account} — the transaction reference:`, "");
                                if (ref && ref.trim()) act.mutate({ id: w.id, action: "pay", reference: ref.trim() });
                              }}
                            >
                              Paid
                            </Button>
                            <Button
                              size="sm"
                              variant="ghost"
                              className="ml-1 text-destructive"
                              disabled={act.isPending}
                              onClick={() => {
                                const why = window.prompt("Reject — why? (the affiliate sees this)", "");
                                if (why !== null) act.mutate({ id: w.id, action: "reject", note: why });
                              }}
                            >
                              Reject
                            </Button>
                          </>
                        ) : null}
                        <Link href={`/dashboard/affiliate/withdrawals/${w.id}?admin=1`} className="ml-2 text-xs font-semibold text-brand-orange hover:underline">
                          Invoice
                        </Link>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
          <div className="px-4 pb-3">
            <PaginationBar page={q.data.page} pageSize={q.data.page_size} total={q.data.total} onPage={setPage} noun="requests" />
          </div>
        </>
      )}
    </Panel>
  );
}

/** A38: the reminder button ("all" = every affiliate whose balance reached the minimum) */
export function RemindButton({ id, label = "Send reminder", size = "sm" }: { id: string | "all"; label?: string; size?: "sm" | "default" }) {
  const r = useMutation({
    mutationFn: () => growthApi.remindAffiliate(id).then((x) => x.data),
    onSuccess: (d) => toast.success(d.sent ? `Reminder sent to ${d.sent} ${d.sent === 1 ? "affiliate" : "affiliates"} (bell, browser and e-mail)` : "Nobody has money to withdraw"),
    onError: (e) => toast.error(getApiErrorMessage(e, "Could not send the reminder")),
  });
  return (
    <Button size={size} variant="outline" disabled={r.isPending} onClick={() => r.mutate()}>
      {r.isPending ? <Loader2 className="h-4 w-4 animate-spin" /> : <BellRing className="h-4 w-4 text-brand-orange" />} {label}
    </Button>
  );
}

/** A38: everything about one affiliate */
export function AffiliateDetailDialog({ id, onClose }: { id: string; onClose: () => void }) {
  const q = useQuery({ queryKey: ["admin-affiliate", id], queryFn: () => growthApi.adminAffiliate(id).then((r) => r.data) });
  const d = q.data;
  return (
    <Dialog open onOpenChange={(o) => !o && onClose()}>
      <DialogContent className="max-h-[92vh] max-w-3xl overflow-y-auto">
        <DialogHeader>
          <DialogTitle>{d?.person?.name ?? "Affiliate"}</DialogTitle>
          <DialogDescription>
            {d ? (
              <>
                {d.person?.email}
                {d.person?.phone ? ` · ${d.person.phone}` : ""} · code <span className="font-mono">{d.code}</span> · joined {day(d.joined_at)}
              </>
            ) : (
              "Loading…"
            )}
          </DialogDescription>
        </DialogHeader>
        {!d ? (
          <Skeleton className="h-64 rounded-xl" />
        ) : (
          <div className="space-y-5">
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
              {[
                ["Balance (available)", money(d.available)],
                ["In a request", money(d.requested)],
                ["Waiting 14 days", money(d.pending)],
                ["Paid out", money(d.paid)],
                ["Link visits", d.clicks.toLocaleString()],
                ["Sign-ups", `${d.signups.toLocaleString()} (${d.conversion}%)`],
                ["Purchases", d.orders.toLocaleString()],
                ["Sales", money(d.sales)],
              ].map(([k, v]) => (
                <div key={k} className="rounded-xl border p-3">
                  <p className="text-[11px] font-medium text-muted-foreground">{k}</p>
                  <p className="mt-0.5 text-lg font-extrabold tabular-nums text-brand-navy dark:text-white">{v}</p>
                </div>
              ))}
            </div>
            <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl bg-muted/50 p-3 text-sm">
              <p>
                <span className="font-semibold">Commission:</span> {d.rate == null ? `default (${d.default_rate}%)` : `${d.rate}%`} ·{" "}
                <span className="font-semibold">Payout account:</span>{" "}
                {d.payout.method_label ? `${d.payout.method_label} ${d.payout.account ?? ""}${d.payout.account_name ? ` (${d.payout.account_name})` : ""}` : "not given yet"} ·{" "}
                <span className="font-semibold">Status:</span> {d.status}
              </p>
              <RemindButton id={d.id} />
            </div>
            <section>
              <p className="mb-2 flex items-center gap-1.5 text-sm font-semibold">
                <FileText className="h-4 w-4 text-brand-orange" /> Withdrawals
              </p>
              {!d.withdrawals.length ? (
                <p className="text-sm text-muted-foreground">No withdrawal yet.</p>
              ) : (
                <ul className="divide-y rounded-xl border text-sm">
                  {d.withdrawals.map((w) => (
                    <li key={w.id} className="flex flex-wrap items-center justify-between gap-2 px-3 py-2">
                      <span>
                        {day(w.created_at)} · <span className="font-semibold">{money(w.amount)}</span> → {w.method_label} {w.account}
                        {w.reference ? <span className="text-muted-foreground"> · ref {w.reference}</span> : null}
                      </span>
                      <span className="flex items-center gap-2">
                        <span className={cn("rounded-full px-2 py-0.5 text-xs font-semibold", (W_STATUS[w.status] ?? ["", ""])[1])}>{(W_STATUS[w.status] ?? [w.status])[0]}</span>
                        <Link href={`/dashboard/affiliate/withdrawals/${w.id}?admin=1`} className="text-xs font-semibold text-brand-orange hover:underline">
                          Invoice
                        </Link>
                      </span>
                    </li>
                  ))}
                </ul>
              )}
            </section>
            <section>
              <p className="mb-2 text-sm font-semibold">Latest commissions</p>
              {!d.commissions.length ? (
                <p className="text-sm text-muted-foreground">No sale yet.</p>
              ) : (
                <ul className="max-h-60 divide-y overflow-y-auto rounded-xl border text-sm">
                  {d.commissions.map((c) => (
                    <li key={c.id} className="flex items-center justify-between gap-2 px-3 py-2">
                      <span className="min-w-0 truncate">
                        {day(c.created_at)} · {c.buyer} · {c.item}
                      </span>
                      <span className="shrink-0 tabular-nums">
                        <span className="font-semibold">{money(c.commission)}</span> <span className="text-xs text-muted-foreground">{c.status}</span>
                      </span>
                    </li>
                  ))}
                </ul>
              )}
            </section>
            <section>
              <p className="mb-2 text-sm font-semibold">Latest sign-ups through the link</p>
              {!d.signups_recent.length ? (
                <p className="text-sm text-muted-foreground">Nobody yet.</p>
              ) : (
                <p className="text-sm text-muted-foreground">{d.signups_recent.map((s) => `${s.name} (${day(s.at)})`).join(" · ")}</p>
              )}
            </section>
          </div>
        )}
      </DialogContent>
    </Dialog>
  );
}
