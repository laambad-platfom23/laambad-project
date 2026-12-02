"use client";

import Link from "next/link";
import { useParams, useSearchParams } from "next/navigation";
import { useQuery } from "@tanstack/react-query";
import { ArrowLeft, Printer } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { Logo } from "@/components/ui/logo";
import { growthApi } from "@/services/api/growth";
import { LAAMBAD_CONTACT } from "@/lib/laambad-contact";
import { cn, getApiErrorMessage } from "@/lib/utils";

const money = (n: number) => `$${n.toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
const day = (iso: string | null) => (iso ? new Date(iso).toLocaleDateString("en-GB", { day: "numeric", month: "long", year: "numeric" }) : "—");
const STATUS: Record<string, [string, string]> = {
  pending: ["Waiting for payment", "bg-warning-soft text-warning"],
  paid: ["Paid", "bg-success-soft text-success"],
  rejected: ["Not approved", "bg-destructive/10 text-destructive"],
  cancelled: ["Cancelled", "bg-muted text-muted-foreground"],
};

/** A38 — the invoice of an affiliate withdrawal: who, how much, where it was sent, the reference and the sales it pays. */
export default function AffiliateWithdrawalInvoicePage() {
  const { id } = useParams<{ id: string }>();
  const admin = useSearchParams().get("admin") === "1";
  const q = useQuery({ queryKey: ["affiliate-invoice", id, admin], queryFn: () => growthApi.affiliateInvoice(id, admin).then((r) => r.data) });
  if (q.isLoading) return <Skeleton className="mx-auto h-[600px] max-w-3xl rounded-2xl" />;
  if (q.isError || !q.data) return <p className="text-sm text-destructive">{getApiErrorMessage(q.error, "Could not load the invoice")}</p>;
  const w = q.data;
  const [label, cls] = STATUS[w.status] ?? [w.status, ""];
  return (
    <div className="mx-auto max-w-3xl space-y-4">
      <div className="flex items-center justify-between gap-2 print:hidden">
        <Link href={admin ? "/dashboard/affiliates" : "/dashboard/affiliate"} className="flex items-center gap-1.5 text-sm font-medium text-muted-foreground hover:text-foreground">
          <ArrowLeft className="h-4 w-4" /> Back
        </Link>
        <Button variant="outline" onClick={() => window.print()}>
          <Printer className="h-4 w-4" /> Print / save as PDF
        </Button>
      </div>
      <div className="overflow-hidden rounded-2xl border bg-white text-brand-navy shadow-sm print:border-0 print:shadow-none">
        <div className="h-2 bg-brand-orange" />
        <div className="flex flex-wrap items-start justify-between gap-4 p-6 sm:p-8">
          <div>
            <Logo size="sm" href="/" />
            <p className="mt-2 text-xs text-slate-500">{LAAMBAD_CONTACT.email} · {LAAMBAD_CONTACT.phonesDisplay}</p>
          </div>
          <div className="text-right">
            <p className="text-xs font-bold uppercase tracking-[0.2em] text-brand-orange">Affiliate payout</p>
            <p className="mt-1 font-mono text-lg font-bold">{w.invoice_no}</p>
            <span className={cn("mt-1 inline-block rounded-full px-2.5 py-0.5 text-xs font-semibold", cls)}>{label}</span>
          </div>
        </div>
        <div className="grid gap-6 border-t px-6 py-5 text-sm sm:grid-cols-3 sm:px-8">
          <div>
            <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">Paid to</p>
            <p className="mt-1 font-semibold">{w.affiliate.name}</p>
            <p className="text-slate-600">{w.affiliate.email}</p>
            {w.affiliate.phone ? <p className="text-slate-600">{w.affiliate.phone}</p> : null}
            <p className="mt-1 text-xs text-slate-500">Affiliate code: {w.affiliate.code}</p>
          </div>
          <div>
            <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">Sent to</p>
            <p className="mt-1 font-semibold">{w.method_label}</p>
            <p className="font-mono">{w.account}</p>
            {w.account_name ? <p className="text-slate-600">{w.account_name}</p> : null}
            {w.reference ? <p className="mt-1 text-xs">Reference: <span className="font-mono font-semibold">{w.reference}</span></p> : null}
          </div>
          <div>
            <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">Dates</p>
            <p className="mt-1">Requested: {day(w.created_at)}</p>
            <p>{w.status === "paid" ? "Paid" : "Handled"}: {day(w.processed_at)}</p>
          </div>
        </div>
        <div className="border-t px-6 py-5 sm:px-8">
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b text-left text-xs uppercase tracking-wide text-slate-500">
                <th className="py-2 pr-3">Sale date</th>
                <th className="py-2 pr-3">Item</th>
                <th className="py-2 pr-3 text-right">Sale</th>
                <th className="py-2 pr-3 text-right">Rate</th>
                <th className="py-2 text-right">Commission</th>
              </tr>
            </thead>
            <tbody>
              {w.items.map((c) => (
                <tr key={c.id} className="border-b last:border-0">
                  <td className="whitespace-nowrap py-2 pr-3">{day(c.created_at)}</td>
                  <td className="py-2 pr-3">{c.item}</td>
                  <td className="py-2 pr-3 text-right tabular-nums">{money(c.amount)}</td>
                  <td className="py-2 pr-3 text-right tabular-nums">{c.rate}%</td>
                  <td className="py-2 text-right font-semibold tabular-nums">{money(c.commission)}</td>
                </tr>
              ))}
            </tbody>
          </table>
          <div className="mt-4 flex justify-end">
            <div className="w-full max-w-xs space-y-1 text-sm">
              <div className="flex justify-between text-slate-600">
                <span>Sales</span>
                <span>{w.items.length}</span>
              </div>
              <div className="flex justify-between border-t pt-2 text-base font-bold">
                <span>Total {w.status === "paid" ? "paid" : "requested"}</span>
                <span>{money(w.amount)}</span>
              </div>
            </div>
          </div>
          {w.status === "rejected" && w.admin_note ? <p className="mt-4 rounded-lg bg-destructive/10 px-3 py-2 text-sm text-destructive">Not approved: {w.admin_note}</p> : null}
        </div>
        <p className="border-t px-6 py-3 text-center text-[11px] text-slate-500 sm:px-8">Laambad e-learning platform · affiliate commission payout</p>
      </div>
    </div>
  );
}
