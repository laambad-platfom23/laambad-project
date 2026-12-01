"use client";

import Link from "next/link";
import { useParams } from "next/navigation";
import { useQuery } from "@tanstack/react-query";
import { ArrowLeft, Printer } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { Logo } from "@/components/ui/logo";
import { growthApi } from "@/services/api/growth";
import { formatMoney } from "@/components/dashboard/orders-table";
import { paymentMethodLabel } from "@/lib/payment-labels";
import { getApiErrorMessage } from "@/lib/utils";
import { SODEMY_CONTACT } from "@/lib/sodemy-contact";

/** A25: printable invoice / receipt of one paid order (Print → Save as PDF). */
export default function InvoicePage() {
  const p = useParams();
  const kind = String(p.kind ?? "");
  const id = String(p.id ?? "");
  const q = useQuery({ queryKey: ["invoice", kind, id], queryFn: () => growthApi.invoice(kind, id).then((r) => r.data) });
  if (q.isLoading) return <Skeleton className="mx-auto h-[600px] max-w-3xl rounded-2xl" />;
  if (q.isError || !q.data) return <p className="text-sm text-destructive">{getApiErrorMessage(q.error, "Could not load the invoice")}</p>;
  const inv = q.data;
  const refunded = inv.status_group === "refunded";
  return (
    <div className="mx-auto max-w-3xl space-y-4">
      <div className="flex items-center justify-between gap-2 print:hidden">
        <Link href="/dashboard/payments" className="inline-flex items-center gap-1.5 text-sm font-semibold text-muted-foreground hover:text-foreground">
          <ArrowLeft className="h-4 w-4" /> My payments
        </Link>
        <Button onClick={() => window.print()} className="bg-[#0B1F3A] text-white hover:bg-[#13325c]">
          <Printer className="h-4 w-4" /> Print / Save as PDF
        </Button>
      </div>
      <article className="overflow-hidden rounded-2xl border bg-white text-[#0B1F3A] shadow-sm print:rounded-none print:border-0 print:shadow-none">
        <div className="h-2 bg-gradient-to-r from-[#0B1F3A] via-[#0B1F3A] to-[#E84A27]" />
        <div className="space-y-8 p-6 sm:p-10">
          <header className="flex flex-wrap items-start justify-between gap-6">
            <div>
              <Logo className="h-10 w-auto" />
              <p className="mt-3 text-sm text-[#0B1F3A]/70">Laambad E-learning Platform</p>
              <p className="text-sm text-[#0B1F3A]/70">{SODEMY_CONTACT.email}</p>
              <p className="text-sm text-[#0B1F3A]/70">laambad.online</p>
            </div>
            <div className="text-right">
              <h1 className="text-3xl font-extrabold tracking-tight">{refunded ? "Refunded receipt" : "Receipt"}</h1>
              <p className="mt-1 font-mono text-sm">{inv.number}</p>
              <p className="text-sm text-[#0B1F3A]/70">{new Date(inv.issued_at).toLocaleDateString("en-GB", { day: "numeric", month: "long", year: "numeric" })}</p>
              <span
                className={
                  refunded
                    ? "mt-2 inline-block rounded-full bg-amber-100 px-3 py-1 text-xs font-bold uppercase text-amber-800"
                    : "mt-2 inline-block rounded-full bg-emerald-100 px-3 py-1 text-xs font-bold uppercase text-emerald-800"
                }
              >
                {refunded ? "Refunded" : "Paid"}
              </span>
            </div>
          </header>
          <section>
            <p className="text-xs font-bold uppercase tracking-wider text-[#0B1F3A]/50">Billed to</p>
            <p className="mt-1 font-semibold">{inv.customer.name}</p>
            {inv.customer.email ? <p className="text-sm text-[#0B1F3A]/70">{inv.customer.email}</p> : null}
            {inv.customer.phone ? <p className="text-sm text-[#0B1F3A]/70">{inv.customer.phone}</p> : null}
          </section>
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b-2 border-[#0B1F3A] text-left text-xs uppercase tracking-wider">
                <th className="py-2">Item</th>
                <th className="py-2">Type</th>
                <th className="py-2 text-right">Amount</th>
              </tr>
            </thead>
            <tbody>
              <tr className="border-b border-[#0B1F3A]/10">
                <td className="py-3 pr-3 font-medium">{inv.item_title}</td>
                <td className="py-3 capitalize">{inv.kind}</td>
                <td className="py-3 text-right font-semibold tabular-nums">{formatMoney(inv.amount, inv.currency)}</td>
              </tr>
            </tbody>
          </table>
          <div className="flex justify-end">
            <dl className="w-full max-w-xs space-y-1.5 text-sm">
              {inv.coupon_code ? (
                <div className="flex justify-between">
                  <dt className="text-[#0B1F3A]/70">Coupon</dt>
                  <dd className="font-mono">{inv.coupon_code}</dd>
                </div>
              ) : null}
              <div className="flex justify-between border-t-2 border-[#0B1F3A] pt-2 text-base font-extrabold">
                <dt>Total paid</dt>
                <dd className="tabular-nums">{formatMoney(inv.amount, inv.currency)}</dd>
              </div>
            </dl>
          </div>
          <section className="grid gap-4 rounded-xl bg-[#0B1F3A]/[0.04] p-4 text-sm sm:grid-cols-2">
            <div>
              <p className="text-xs font-bold uppercase tracking-wider text-[#0B1F3A]/50">Payment method</p>
              <p className="mt-0.5 font-medium">{paymentMethodLabel(inv.provider)}</p>
            </div>
            {inv.transaction_id ? (
              <div>
                <p className="text-xs font-bold uppercase tracking-wider text-[#0B1F3A]/50">Transaction ID</p>
                <p className="mt-0.5 break-all font-mono">{inv.transaction_id}</p>
              </div>
            ) : null}
          </section>
          <footer className="border-t border-[#0B1F3A]/10 pt-4 text-center text-xs text-[#0B1F3A]/60">
            Thank you for learning with Laambad. Questions about this payment? Contact us on WhatsApp {SODEMY_CONTACT.phonePrimaryTel} — see our{" "}
            <a href="/refund-policy" className="underline">
              refund policy
            </a>
            .
          </footer>
        </div>
      </article>
    </div>
  );
}
