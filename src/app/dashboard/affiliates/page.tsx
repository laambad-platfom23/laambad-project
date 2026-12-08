"use client";

import { useEffect, useState } from "react";
import { keepPreviousData, useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Check, CircleDollarSign, Handshake, Loader2, Pause, Play, Search, Settings2, X } from "lucide-react";
import { toast } from "sonner";
import { PageHeader, Panel, StatTile } from "@/components/dashboard/page-header";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { PaginationBar } from "@/components/ui/pagination-bar";
import { growthApi, type AdminAffiliate } from "@/services/api/growth";
import { AffiliateDetailDialog, AffiliateWithdrawalsPanel, RemindButton } from "@/components/dashboard/affiliate-admin";
import { useAuthStore } from "@/store/auth-store";
import { isAdminUser } from "@/lib/auth-routing";
import { cn, getApiErrorMessage } from "@/lib/utils";

const money = (n: number) => `$${n.toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
const PILL: Record<string, string> = {
  pending: "bg-amber-100 text-amber-800",
  approved: "bg-brand-navy/10 text-brand-navy dark:bg-white/10 dark:text-white",
  paid: "bg-emerald-100 text-emerald-800",
  void: "bg-muted text-muted-foreground",
};

/** A25 — admin: affiliates, their performance, the commission rate, and paying commissions. */
export default function AffiliatesAdminPage() {
  const user = useAuthStore((s) => s.user);
  const admin = isAdminUser(user);
  const qc = useQueryClient();
  const [text, setText] = useState("");
  const [q, setQ] = useState("");
  const [page, setPage] = useState(1);
  // A68: affiliate requests ("pending") wait for an admin
  const [aStatus, setAStatus] = useState("");
  const [cStatus, setCStatus] = useState("pending");
  const [cPage, setCPage] = useState(1);
  // A38: the affiliate opened in the detail window
  const [detail, setDetail] = useState<string | null>(null);
  useEffect(() => {
    const t = setTimeout(() => {
      setQ(text.trim());
      setPage(1);
    }, 300);
    return () => clearTimeout(t);
  }, [text]);
  const list = useQuery({
    queryKey: ["admin-affiliates", q, page, aStatus],
    queryFn: () => growthApi.adminAffiliates({ q: q || undefined, page, status: aStatus || undefined }).then((r) => r.data),
    enabled: admin,
    placeholderData: keepPreviousData,
  });
  const comm = useQuery({
    queryKey: ["admin-commissions", cStatus, cPage],
    queryFn: () => growthApi.adminCommissions({ status: cStatus || undefined, page: cPage }).then((r) => r.data),
    enabled: admin,
    placeholderData: keepPreviousData,
  });
  const [rate, setRate] = useState("");
  const [days, setDays] = useState("");
  useEffect(() => {
    if (list.data) {
      setRate(String(list.data.settings.rate));
      setDays(String(list.data.settings.days));
    }
  }, [list.data?.settings.rate, list.data?.settings.days]); // eslint-disable-line react-hooks/exhaustive-deps
  const refresh = () => {
    void qc.invalidateQueries({ queryKey: ["admin-affiliates"] });
    void qc.invalidateQueries({ queryKey: ["admin-commissions"] });
    void qc.invalidateQueries({ queryKey: ["admin-affiliate-requests"] });
  };
  const saveSettings = useMutation({
    mutationFn: () => growthApi.saveAffiliateSettings({ rate: Number(rate), days: Number(days) }),
    onSuccess: () => {
      toast.success("Affiliate settings saved");
      refresh();
    },
    onError: (e) => toast.error(getApiErrorMessage(e, "Could not save")),
  });
  const act = useMutation({
    mutationFn: (v: { id: string; action: "approve" | "pay" | "void"; reference?: string }) => growthApi.commissionAction(v.id, v.action, v.reference),
    onSuccess: () => {
      toast.success("Commission updated");
      refresh();
    },
    onError: (e) => toast.error(getApiErrorMessage(e, "Could not update the commission")),
  });
  const upd = useMutation({
    mutationFn: (v: { id: string; rate?: number | null; status?: string }) => growthApi.updateAffiliate(v.id, v),
    onSuccess: () => {
      toast.success("Affiliate updated");
      refresh();
    },
    onError: (e) => toast.error(getApiErrorMessage(e, "Could not update")),
  });
  if (user && !admin) return <p className="text-sm text-muted-foreground">Admins only.</p>;
  const t = list.data?.totals ?? {};
  const setAffRate = (a: AdminAffiliate) => {
    const v = window.prompt(`Commission % for ${a.name} (empty = default ${list.data?.settings.rate}%)`, a.rate == null ? "" : String(a.rate));
    if (v === null) return;
    upd.mutate({ id: a.id, rate: v.trim() === "" ? null : Number(v) });
  };
  return (
    <div className="space-y-6">
      <PageHeader
        icon={Handshake}
        title="Affiliates"
        description="People who share Laambad links, what they brought in, their balances and withdrawals."
        actions={<RemindButton id="all" label="Remind everyone who can withdraw" size="default" />}
      />
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <StatTile icon={Handshake} label="Affiliates" value={list.data?.total ?? "…"} />
        <StatTile icon={CircleDollarSign} tone="amber" label="Waiting 14 days" value={money(t.pending?.amount ?? 0)} hint={`${t.pending?.count ?? 0} sales`} />
        <StatTile icon={CircleDollarSign} tone="navy" label="In balances / requests" value={money(t.approved?.amount ?? 0)} hint={`${t.approved?.count ?? 0} sales`} />
        <StatTile icon={CircleDollarSign} tone="green" label="Paid out" value={money(t.paid?.amount ?? 0)} hint={`${t.paid?.count ?? 0} sales`} />
      </div>
      <AffiliateWithdrawalsPanel />
      <Panel title="Program settings" icon={Settings2}>
        <form
          className="flex flex-wrap items-end gap-3"
          onSubmit={(e) => {
            e.preventDefault();
            saveSettings.mutate();
          }}
        >
          <label className="space-y-1 text-sm">
            <span className="font-medium">Default commission %</span>
            <Input type="number" min={0} max={90} step="0.5" value={rate} onChange={(e) => setRate(e.target.value)} className="h-10 w-32" />
          </label>
          <label className="space-y-1 text-sm">
            <span className="font-medium">Days a referral counts</span>
            <Input type="number" min={1} max={3650} value={days} onChange={(e) => setDays(e.target.value)} className="h-10 w-32" />
          </label>
          <Button type="submit" disabled={saveSettings.isPending}>
            {saveSettings.isPending ? <Loader2 className="h-4 w-4 animate-spin" /> : null} Save
          </Button>
          <p className="basis-full text-xs text-muted-foreground">Commissions are counted on paid course and book orders of people who signed up through a link, within these days. Refunded orders cancel the commission. A commission joins the affiliate&apos;s balance 14 days after the sale (or when you approve it); affiliates withdraw from the minimum set in Earnings (default 0).</p>
        </form>
      </Panel>
      <Panel title="Affiliates" icon={Handshake}>
        <div className="mb-3 flex flex-wrap items-center gap-3">
          <div className="relative w-full max-w-sm">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
            <Input value={text} onChange={(e) => setText(e.target.value)} placeholder="Search name, e-mail or code" className="h-10 pl-9" />
          </div>
          <div className="flex flex-wrap gap-1 rounded-xl border p-1">
            {[
              ["", "All"],
              ["pending", `Requests${list.data?.pending_requests ? ` (${list.data.pending_requests})` : ""}`],
              ["active", "Active"],
              ["paused", "Paused"],
              ["rejected", "Rejected"],
            ].map(([s, label]) => (
              <button
                key={s || "all"}
                type="button"
                onClick={() => {
                  setAStatus(s);
                  setPage(1);
                }}
                className={cn(
                  "rounded-lg px-2.5 py-1 text-xs font-semibold",
                  aStatus === s ? "bg-brand-navy text-white" : s === "pending" && list.data?.pending_requests ? "text-warning hover:bg-muted" : "text-muted-foreground hover:bg-muted",
                )}
              >
                {label}
              </button>
            ))}
          </div>
        </div>
        {list.isLoading ? (
          <Skeleton className="h-40 rounded-xl" />
        ) : !list.data?.data.length ? (
          <p className="py-8 text-center text-sm text-muted-foreground">No affiliates yet. Users join from “Affiliate program” in their dashboard.</p>
        ) : (
          <>
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead>
                  <tr className="border-b text-left text-xs uppercase tracking-wide text-muted-foreground">
                    <th className="py-2 pr-3">Affiliate</th>
                    <th className="py-2 pr-3">Code</th>
                    <th className="py-2 pr-3 text-right">Visits</th>
                    <th className="py-2 pr-3 text-right">Sign-ups</th>
                    <th className="py-2 pr-3 text-right">Sales</th>
                    <th className="py-2 pr-3 text-right">Earned</th>
                    <th className="py-2 pr-3">Rate</th>
                    <th className="py-2" />
                  </tr>
                </thead>
                <tbody>
                  {list.data.data.map((a) => (
                    <tr key={a.id} className={cn("border-b last:border-0", (a.status === "paused" || a.status === "rejected") && "opacity-60")}>
                      <td className="py-2.5 pr-3">
                        <button type="button" onClick={() => setDetail(a.id)} className="text-left font-medium hover:text-brand-orange hover:underline">
                          {a.name}
                        </button>
                        {a.status !== "active" ? (
                          <span
                            className={cn(
                              "ml-2 rounded-full px-2 py-0.5 text-[11px] font-semibold capitalize",
                              a.status === "pending" ? "bg-amber-100 text-amber-800" : "bg-muted text-muted-foreground",
                            )}
                          >
                            {a.status === "pending" ? "Request" : a.status}
                          </span>
                        ) : null}
                        <p className="text-xs text-muted-foreground">{a.email}</p>
                      </td>
                      <td className="py-2.5 pr-3 font-mono text-xs">{a.code}</td>
                      <td className="py-2.5 pr-3 text-right tabular-nums">{a.clicks}</td>
                      <td className="py-2.5 pr-3 text-right tabular-nums">{a.signups}</td>
                      <td className="py-2.5 pr-3 text-right tabular-nums">
                        {money(a.sales)} <span className="text-xs text-muted-foreground">({a.orders})</span>
                      </td>
                      <td className="py-2.5 pr-3 text-right tabular-nums">{money(a.pending + a.approved + a.paid)}</td>
                      <td className="py-2.5 pr-3">
                        <button type="button" className="text-sm font-semibold text-brand hover:underline" onClick={() => setAffRate(a)}>
                          {a.rate == null ? `default (${list.data.settings.rate}%)` : `${a.rate}%`}
                        </button>
                      </td>
                      <td className="whitespace-nowrap py-2.5 text-right">
                        {a.status === "pending" || a.status === "rejected" ? (
                          <span className="inline-flex gap-1.5">
                            <Button size="sm" className="h-8 gap-1" disabled={upd.isPending} onClick={() => upd.mutate({ id: a.id, status: "active" })}>
                              <Check className="h-3.5 w-3.5" /> Accept
                            </Button>
                            {a.status === "pending" ? (
                              <Button size="sm" variant="outline" className="h-8 gap-1" disabled={upd.isPending} onClick={() => upd.mutate({ id: a.id, status: "rejected" })}>
                                <X className="h-3.5 w-3.5" /> Reject
                              </Button>
                            ) : null}
                          </span>
                        ) : (
                        <Button
                          size="sm"
                          variant="ghost"
                          title={a.status === "active" ? "Pause" : "Resume"}
                          onClick={() => upd.mutate({ id: a.id, status: a.status === "active" ? "paused" : "active" })}
                        >
                          {a.status === "active" ? <Pause className="h-4 w-4" /> : <Play className="h-4 w-4" />}
                        </Button>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <PaginationBar page={list.data.page} pageSize={list.data.page_size} total={list.data.total} onPage={setPage} noun="affiliates" />
          </>
        )}
      </Panel>
      <Panel
        title="Commissions"
        icon={CircleDollarSign}
        action={
          <div className="flex gap-1 rounded-xl border p-1">
            {["pending", "approved", "paid", "void", ""].map((s) => (
              <button
                key={s || "all"}
                type="button"
                onClick={() => {
                  setCStatus(s);
                  setCPage(1);
                }}
                className={cn("rounded-lg px-2.5 py-1 text-xs font-semibold capitalize", cStatus === s ? "bg-brand-navy text-white" : "text-muted-foreground hover:bg-muted")}
              >
                {s || "all"}
              </button>
            ))}
          </div>
        }
      >
        {comm.isLoading ? (
          <Skeleton className="h-40 rounded-xl" />
        ) : !comm.data?.data.length ? (
          <p className="py-8 text-center text-sm text-muted-foreground">No commissions here.</p>
        ) : (
          <>
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead>
                  <tr className="border-b text-left text-xs uppercase tracking-wide text-muted-foreground">
                    <th className="py-2 pr-3">Date</th>
                    <th className="py-2 pr-3">Affiliate</th>
                    <th className="py-2 pr-3">Buyer · item</th>
                    <th className="py-2 pr-3 text-right">Sale</th>
                    <th className="py-2 pr-3 text-right">Commission</th>
                    <th className="py-2 pr-3">Status</th>
                    <th className="py-2" />
                  </tr>
                </thead>
                <tbody>
                  {comm.data.data.map((c) => (
                    <tr key={c.id} className="border-b last:border-0">
                      <td className="whitespace-nowrap py-2.5 pr-3">{new Date(c.created_at).toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric" })}</td>
                      <td className="py-2.5 pr-3">
                        {c.affiliate?.name} <span className="font-mono text-xs text-muted-foreground">{c.affiliate?.code}</span>
                      </td>
                      <td className="max-w-[260px] truncate py-2.5 pr-3">
                        {c.buyer} · {c.item}
                      </td>
                      <td className="py-2.5 pr-3 text-right tabular-nums">{money(c.amount)}</td>
                      <td className="py-2.5 pr-3 text-right font-semibold tabular-nums">
                        {money(c.commission)} <span className="text-xs font-normal text-muted-foreground">({c.rate}%)</span>
                      </td>
                      <td className="py-2.5 pr-3">
                        <span className={`rounded-full px-2 py-0.5 text-xs font-semibold capitalize ${PILL[c.status] ?? ""}`}>{c.status}</span>
                        {c.reference ? <p className="mt-0.5 text-xs text-muted-foreground">{c.reference}</p> : null}
                      </td>
                      <td className="whitespace-nowrap py-2.5 text-right">
                        {c.status === "pending" ? (
                          <Button size="sm" variant="outline" disabled={act.isPending} onClick={() => act.mutate({ id: c.id, action: "approve" })}>
                            Approve
                          </Button>
                        ) : null}
                        {c.status === "pending" || c.status === "approved" ? (
                          <>
                            <Button
                              size="sm"
                              className="ml-1 bg-emerald-600 text-white hover:bg-emerald-700"
                              disabled={act.isPending}
                              onClick={() => {
                                const ref = window.prompt("Mark as paid — payment reference (EVC / bank), optional:", "");
                                if (ref !== null) act.mutate({ id: c.id, action: "pay", reference: ref });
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
                                const why = window.prompt("Void this commission — why?", "");
                                if (why !== null) act.mutate({ id: c.id, action: "void", reference: why });
                              }}
                            >
                              Void
                            </Button>
                          </>
                        ) : null}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <PaginationBar page={comm.data.page} pageSize={comm.data.page_size} total={comm.data.total} onPage={setCPage} noun="commissions" />
          </>
        )}
      </Panel>
      {detail ? <AffiliateDetailDialog id={detail} onClose={() => setDetail(null)} /> : null}
    </div>
  );
}
