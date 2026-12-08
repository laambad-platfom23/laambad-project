"use client";

import Link from "next/link";
import { useState } from "react";
import { keepPreviousData, useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { CircleDollarSign, Copy, FileText, Filter, Handshake, Loader2, MousePointerClick, ShoppingCart, UserPlus, Wallet, X } from "lucide-react";
import { toast } from "sonner";
import { CreateButton, PageHeader, Panel, StatTile } from "@/components/dashboard/page-header";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Skeleton } from "@/components/ui/skeleton";
import { PaginationBar } from "@/components/ui/pagination-bar";
import { growthApi, type MyAffiliate } from "@/services/api/growth";
import { cn, getApiErrorMessage } from "@/lib/utils";

const money = (n: number) => `$${n.toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
const day = (iso: string) => new Date(iso).toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric" });

/** A38: the state of a commission as the affiliate sees it */
function stateOf(c: { status: string }, inRequest: boolean) {
  if (c.status === "approved") return inRequest ? ["In a withdrawal", "bg-brand-navy/10 text-brand-navy dark:bg-white/10 dark:text-white"] : ["Available", "bg-success-soft text-success"];
  if (c.status === "pending") return ["Waiting 14 days", "bg-warning-soft text-warning"];
  if (c.status === "paid") return ["Paid", "bg-success-soft text-success"];
  return ["Cancelled", "bg-muted text-muted-foreground line-through"];
}
const W_STATUS: Record<string, [string, string]> = {
  pending: ["Waiting", "bg-warning-soft text-warning"],
  paid: ["Paid", "bg-success-soft text-success"],
  rejected: ["Not approved", "bg-destructive/10 text-destructive"],
  cancelled: ["Cancelled", "bg-muted text-muted-foreground"],
};

/** A25 — Affiliate program. A38: balance, withdrawals with invoices, activity filters. */
export default function AffiliatePage() {
  const qc = useQueryClient();
  const [page, setPage] = useState(1);
  const [filter, setFilter] = useState<{ status?: string; kind?: string; from?: string; to?: string }>({});
  const [withdrawOpen, setWithdrawOpen] = useState(false);
  const q = useQuery({
    queryKey: ["my-affiliate", page, filter],
    queryFn: () => growthApi.myAffiliate(page, filter).then((r) => r.data),
    placeholderData: keepPreviousData,
  });
  const join = useMutation({
    mutationFn: () => growthApi.joinAffiliate(),
    onSuccess: () => {
      toast.success("Request sent — an admin will review it soon");
      void qc.invalidateQueries({ queryKey: ["my-affiliate"] });
    },
    onError: (e) => toast.error(getApiErrorMessage(e, "Could not join")),
  });
  const cancel = useMutation({
    mutationFn: (id: string) => growthApi.cancelAffiliateWithdrawal(id),
    onSuccess: () => {
      toast.success("Request cancelled — the money is back in your balance");
      void qc.invalidateQueries({ queryKey: ["my-affiliate"] });
    },
    onError: (e) => toast.error(getApiErrorMessage(e, "Could not cancel")),
  });
  const [path, setPath] = useState("");
  const a = q.data;
  const origin = typeof window !== "undefined" ? window.location.origin : "https://laambad.online";
  const link = (p: string) => {
    let clean = p.trim();
    try {
      if (/^https?:\/\//i.test(clean)) clean = new URL(clean).pathname;
    } catch {
      clean = "";
    }
    if (!clean.startsWith("/")) clean = `/${clean}`;
    return `${origin}${clean === "/" ? "/" : clean}?ref=${a && a.joined ? a.code : ""}`;
  };
  const copy = (t: string) => {
    void navigator.clipboard?.writeText(t);
    toast.success("Link copied");
  };
  const setF = (patch: Partial<typeof filter>) => {
    setPage(1);
    setFilter((f) => ({ ...f, ...patch }));
  };

  if (q.isLoading) return <Skeleton className="h-96 rounded-2xl" />;
  if (q.isError || !a) return <p className="text-sm text-destructive">{getApiErrorMessage(q.error, "Could not load the affiliate program")}</p>;

  if (!a.joined) {
    return (
      <div className="space-y-6">
        <PageHeader icon={Handshake} title="Affiliate program" description="Share Laambad and earn a commission on what your friends buy." />
        <div className="overflow-hidden rounded-3xl bg-brand-navy p-8 text-white shadow-xl sm:p-10">
          <p className="text-sm font-bold uppercase tracking-[0.2em] text-brand-orange-light">Earn with Laambad</p>
          <h2 className="mt-2 max-w-xl text-3xl font-extrabold leading-tight">Get {a.default_rate}% of every course and book your referrals buy</h2>
          <ol className="mt-6 grid gap-4 sm:grid-cols-3">
            {[
              ["Share your link", "On WhatsApp, Facebook, TikTok — anywhere."],
              ["They sign up", "People who join through your link are yours."],
              [`You earn ${a.default_rate}%`, `On their purchases in the next ${a.days} days.`],
            ].map(([t, d], i) => (
              <li key={t} className="rounded-2xl bg-white/10 p-4 ring-1 ring-white/15">
                <span className="flex h-8 w-8 items-center justify-center rounded-full bg-brand-orange font-bold">{i + 1}</span>
                <p className="mt-3 font-semibold">{t}</p>
                <p className="mt-1 text-sm text-white/70">{d}</p>
              </li>
            ))}
          </ol>
          <CreateButton className="mt-8" icon={Handshake} onClick={() => join.mutate()} disabled={join.isPending}>
            {join.isPending ? "Sending…" : "Request to join"}
          </CreateButton>
        </div>
      </div>
    );
  }

  // A68: a request waits for an admin; until then there is no link to share
  if (a.status === "pending" || a.status === "rejected") {
    const waiting = a.status === "pending";
    return (
      <div className="space-y-6">
        <PageHeader icon={Handshake} title="Affiliate program" description="Share Laambad and earn a commission on what your friends buy." />
        <div className="flex flex-col items-start gap-3 rounded-3xl border bg-card p-6 shadow-sm sm:p-8">
          <span className={cn("rounded-full px-3 py-1 text-xs font-bold uppercase tracking-wide", waiting ? "bg-warning-soft text-warning" : "bg-destructive/10 text-destructive")}>
            {waiting ? "Pending" : "Not accepted"}
          </span>
          <h2 className="text-2xl font-extrabold tracking-tight">{waiting ? "Your request is waiting for approval" : "Your request was not accepted"}</h2>
          <p className="max-w-xl text-sm text-muted-foreground">
            {waiting
              ? "Thank you! An admin reviews every affiliate request. You will get a notification as soon as it is accepted — then your personal link and balance appear here."
              : "An admin did not accept this request. Contact us on WhatsApp if you have questions."}
          </p>
        </div>
      </div>
    );
  }

  const home = link("/");
  const canWithdraw = a.status === "active" && a.available >= a.min_withdrawal;
  const filtered = !!(filter.status || filter.kind || filter.from || filter.to);
  return (
    <div className="space-y-6">
      <PageHeader
        icon={Handshake}
        title="Affiliate program"
        description={`You earn ${a.rate}% on the purchases of people who sign up through your link (for ${a.days} days after they join).`}
      />
      {a.status !== "active" ? (
        <p className="rounded-xl bg-warning-soft px-4 py-3 text-sm text-foreground">Your affiliate account is paused — contact us on WhatsApp.</p>
      ) : null}

      {/* A38: the balance */}
      <div className="grid gap-4 lg:grid-cols-[1.4fr_1fr]">
        <div className="rounded-3xl bg-brand-navy p-6 text-white shadow-xl sm:p-7">
          <p className="flex items-center gap-2 text-sm font-semibold text-white/70">
            <Wallet className="h-4 w-4 text-brand-orange-light" /> Your balance
          </p>
          <p className="mt-2 text-4xl font-extrabold tabular-nums tracking-tight">{money(a.available)}</p>
          <p className="mt-1 text-sm text-white/70">
            {canWithdraw ? "Ready to withdraw — whenever you want." : `You can withdraw from ${money(a.min_withdrawal)}. ${money(Math.max(0, a.min_withdrawal - a.available))} to go.`}
          </p>
          <div className="mt-5 flex flex-wrap items-center gap-3">
            <Button
              className="h-11 rounded-xl bg-brand-orange px-6 text-base font-bold text-white hover:bg-brand-orange-hover disabled:opacity-60"
              disabled={!canWithdraw}
              onClick={() => setWithdrawOpen(true)}
            >
              <Wallet className="h-4 w-4" /> Withdraw {money(a.available)}
            </Button>
            {a.requested > 0 ? <span className="rounded-full bg-white/10 px-3 py-1 text-xs font-semibold">{money(a.requested)} in a withdrawal request</span> : null}
          </div>
        </div>
        <div className="grid grid-cols-2 gap-3">
          <MiniStat label="Waiting 14 days" value={money(a.pending)} hint="After the refund window it joins your balance" />
          <MiniStat label="Paid to you" value={money(a.paid)} hint="All time" />
          <MiniStat label="Sales you brought" value={money(a.sales)} hint={`${a.orders.toLocaleString()} purchases`} />
          <MiniStat label="Your commission" value={`${a.rate}%`} hint={`For ${a.days} days after sign-up`} />
        </div>
      </div>

      <Panel title="Your referral link" icon={Copy}>
        <div className="p-4">
          <div className="flex flex-wrap gap-2">
            <Input readOnly value={home} className="h-11 min-w-[240px] flex-1 font-mono text-sm" onFocus={(e) => e.currentTarget.select()} />
            <CreateButton icon={Copy} onClick={() => copy(home)}>
              Copy link
            </CreateButton>
          </div>
          <div className="mt-4 space-y-1.5">
            <p className="text-sm font-medium">Link to a course or page</p>
            <div className="flex flex-wrap gap-2">
              <Input value={path} onChange={(e) => setPath(e.target.value)} placeholder="Paste a Laambad link, e.g. https://laambad.online/courses/…" className="h-10 min-w-[240px] flex-1" />
              <button type="button" disabled={!path.trim()} onClick={() => copy(link(path))} className="h-10 rounded-xl border px-4 text-sm font-semibold hover:border-brand-orange/50 disabled:opacity-50">
                Copy
              </button>
            </div>
            <p className="text-xs text-muted-foreground">
              Your code: <span className="font-mono font-semibold">{a.code}</span>
            </p>
          </div>
        </div>
      </Panel>

      <div className="grid gap-4 sm:grid-cols-3">
        <StatTile icon={MousePointerClick} label="Link visits" value={a.clicks.toLocaleString()} hint={`${a.conversion}% signed up`} />
        <StatTile icon={UserPlus} tone="navy" label="Sign-ups" value={a.signups.toLocaleString()} />
        <StatTile icon={ShoppingCart} tone="orange" label="Purchases" value={a.orders.toLocaleString()} hint={`${money(a.sales)} in sales`} />
      </div>

      {a.withdrawals.length ? (
        <Panel title="Withdrawals" icon={FileText}>
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b text-left text-xs uppercase tracking-wide text-muted-foreground">
                  <th className="px-4 py-2">Date</th>
                  <th className="py-2 pr-3">Invoice</th>
                  <th className="py-2 pr-3">Sent to</th>
                  <th className="py-2 pr-3 text-right">Amount</th>
                  <th className="py-2 pr-3">Status</th>
                  <th className="py-2 pr-4" />
                </tr>
              </thead>
              <tbody>
                {a.withdrawals.map((w) => {
                  const [label, cls] = W_STATUS[w.status] ?? [w.status, ""];
                  return (
                    <tr key={w.id} className="border-b last:border-0">
                      <td className="whitespace-nowrap px-4 py-2.5">{day(w.created_at)}</td>
                      <td className="py-2.5 pr-3 font-mono text-xs">{w.invoice_no}</td>
                      <td className="py-2.5 pr-3">
                        {w.method_label} · <span className="font-mono">{w.account}</span>
                        {w.reference ? <span className="block text-xs text-muted-foreground">Ref: {w.reference}</span> : null}
                        {w.status === "rejected" && w.admin_note ? <span className="block text-xs text-destructive">{w.admin_note}</span> : null}
                      </td>
                      <td className="py-2.5 pr-3 text-right font-semibold tabular-nums">{money(w.amount)}</td>
                      <td className="py-2.5 pr-3">
                        <span className={cn("rounded-full px-2 py-0.5 text-xs font-semibold", cls)}>{label}</span>
                      </td>
                      <td className="whitespace-nowrap py-2.5 pr-4 text-right">
                        <Link href={`/dashboard/affiliate/withdrawals/${w.id}`} className="text-xs font-semibold text-brand-orange hover:underline">
                          Invoice
                        </Link>
                        {w.status === "pending" ? (
                          <button
                            type="button"
                            className="ml-3 text-xs font-semibold text-muted-foreground hover:text-destructive"
                            disabled={cancel.isPending}
                            onClick={() => window.confirm("Cancel this withdrawal request?") && cancel.mutate(w.id)}
                          >
                            Cancel
                          </button>
                        ) : null}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </Panel>
      ) : null}

      <Panel
        title="Activity"
        icon={CircleDollarSign}
        action={filtered ? (
          <button type="button" onClick={() => (setPage(1), setFilter({}))} className="flex items-center gap-1 text-xs font-semibold text-muted-foreground hover:text-foreground">
            <X className="h-3.5 w-3.5" /> Clear filters
          </button>
        ) : undefined}
      >
        <div className="flex flex-wrap items-end gap-2 border-b px-4 py-3">
          <Filter className="mb-2.5 h-4 w-4 text-muted-foreground" />
          <select value={filter.status ?? ""} onChange={(e) => setF({ status: e.target.value || undefined })} className="h-9 rounded-md border bg-background px-2 text-sm" aria-label="State">
            <option value="">Every state</option>
            <option value="pending">Waiting 14 days</option>
            <option value="available">Available</option>
            <option value="requested">In a withdrawal</option>
            <option value="paid">Paid</option>
            <option value="void">Cancelled (refunded)</option>
          </select>
          <select value={filter.kind ?? ""} onChange={(e) => setF({ kind: e.target.value || undefined })} className="h-9 rounded-md border bg-background px-2 text-sm" aria-label="Kind">
            <option value="">Courses and books</option>
            <option value="course">Courses</option>
            <option value="book">E-Books</option>
          </select>
          <label className="text-xs text-muted-foreground">
            From
            <Input type="date" value={filter.from ?? ""} onChange={(e) => setF({ from: e.target.value || undefined })} className="mt-0.5 h-9 w-[150px]" />
          </label>
          <label className="text-xs text-muted-foreground">
            To
            <Input type="date" value={filter.to ?? ""} onChange={(e) => setF({ to: e.target.value || undefined })} className="mt-0.5 h-9 w-[150px]" />
          </label>
        </div>
        {!a.commissions.data.length ? (
          <p className="py-8 text-center text-sm text-muted-foreground">{filtered ? "Nothing matches these filters." : "No commissions yet — share your link to get started."}</p>
        ) : (
          <>
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead>
                  <tr className="border-b text-left text-xs uppercase tracking-wide text-muted-foreground">
                    <th className="px-4 py-2">Date</th>
                    <th className="py-2 pr-3">Bought</th>
                    <th className="py-2 pr-3">By</th>
                    <th className="py-2 pr-3 text-right">Sale</th>
                    <th className="py-2 pr-3 text-right">You earn</th>
                    <th className="py-2 pr-4">State</th>
                  </tr>
                </thead>
                <tbody>
                  {a.commissions.data.map((c) => {
                    const [label, cls] = stateOf(c, !!c.withdrawal_id);
                    return (
                      <tr key={c.id} className="border-b last:border-0">
                        <td className="whitespace-nowrap px-4 py-2.5">{day(c.created_at)}</td>
                        <td className="max-w-[220px] truncate py-2.5 pr-3">
                          <span className="mr-1.5 rounded bg-muted px-1.5 py-0.5 text-[10px] font-semibold uppercase">{c.kind}</span>
                          {c.item}
                        </td>
                        <td className="py-2.5 pr-3">{c.buyer_short}</td>
                        <td className="py-2.5 pr-3 text-right tabular-nums">{money(c.amount)}</td>
                        <td className="py-2.5 pr-3 text-right font-semibold tabular-nums">{money(c.commission)}</td>
                        <td className="py-2.5 pr-4">
                          <span className={cn("whitespace-nowrap rounded-full px-2 py-0.5 text-xs font-semibold", cls)}>{label}</span>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
            <div className="px-4 pb-3">
              <PaginationBar page={a.commissions.page} pageSize={a.commissions.page_size} total={a.commissions.total} onPage={setPage} noun="commissions" />
            </div>
          </>
        )}
        {q.isFetching ? <Loader2 className="m-3 h-4 w-4 animate-spin text-muted-foreground" /> : null}
      </Panel>

      {withdrawOpen ? <WithdrawDialog a={a} onClose={() => setWithdrawOpen(false)} /> : null}
    </div>
  );
}

function MiniStat({ label, value, hint }: { label: string; value: string; hint: string }) {
  return (
    <div className="rounded-2xl border bg-card p-4 shadow-sm">
      <p className="text-xs font-medium text-muted-foreground">{label}</p>
      <p className="mt-1 text-xl font-extrabold tabular-nums text-brand-navy dark:text-white">{value}</p>
      <p className="mt-0.5 text-[11px] leading-snug text-muted-foreground">{hint}</p>
    </div>
  );
}

/** A38: ask for the whole balance — to EVC / Zaad / Sahal / eDahab / bank (the last account is filled in) */
function WithdrawDialog({ a, onClose }: { a: Extract<MyAffiliate, { joined: true }>; onClose: () => void }) {
  const qc = useQueryClient();
  const [method, setMethod] = useState(a.payout.method ?? "evc");
  const [account, setAccount] = useState(a.payout.account ?? "");
  const [name, setName] = useState(a.payout.account_name ?? "");
  const [note, setNote] = useState("");
  const send = useMutation({
    mutationFn: () => growthApi.requestAffiliateWithdrawal({ method, account: account.trim(), account_name: name.trim() || undefined, note: note.trim() || undefined }),
    onSuccess: (r) => {
      toast.success(`Request sent: ${money(r.data.amount)}. You will get a message when it is paid.`);
      void qc.invalidateQueries({ queryKey: ["my-affiliate"] });
      onClose();
    },
    onError: (e) => toast.error(getApiErrorMessage(e, "Could not send the request")),
  });
  return (
    <Dialog open onOpenChange={(o) => !o && onClose()}>
      <DialogContent className="max-w-md">
        <DialogHeader>
          <DialogTitle>Withdraw {money(a.available)}</DialogTitle>
          <DialogDescription>Your whole balance is sent to the account below. An admin pays it and you get the reference and an invoice.</DialogDescription>
        </DialogHeader>
        <div className="space-y-3">
          <div className="space-y-1.5">
            <Label>Pay me with</Label>
            <div className="grid grid-cols-3 gap-2">
              {Object.entries(a.methods).map(([k, label]) => (
                <button
                  key={k}
                  type="button"
                  onClick={() => setMethod(k)}
                  className={cn("rounded-lg border px-2 py-2 text-sm font-semibold transition", method === k ? "border-brand-orange bg-brand-orange/10 text-brand-navy dark:text-white" : "hover:bg-muted")}
                >
                  {label}
                </button>
              ))}
            </div>
          </div>
          <div className="space-y-1.5">
            <Label>{method === "bank" ? "Bank account number" : "Phone number"}</Label>
            <Input value={account} onChange={(e) => setAccount(e.target.value)} placeholder={method === "bank" ? "e.g. Salaam Bank 123456789" : "e.g. 61 234 5678"} />
          </div>
          <div className="space-y-1.5">
            <Label>Name on the account</Label>
            <Input value={name} onChange={(e) => setName(e.target.value)} placeholder="As registered" />
          </div>
          <div className="space-y-1.5">
            <Label>Note (optional)</Label>
            <Input value={note} onChange={(e) => setNote(e.target.value)} maxLength={300} />
          </div>
        </div>
        <div className="flex justify-end gap-2">
          <Button variant="outline" onClick={onClose}>
            Cancel
          </Button>
          <Button className="bg-brand-orange text-white hover:bg-brand-orange-hover" disabled={!account.trim() || send.isPending} onClick={() => send.mutate()}>
            {send.isPending ? <Loader2 className="h-4 w-4 animate-spin" /> : <Wallet className="h-4 w-4" />} Send request
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}
