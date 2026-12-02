"use client";

import { useState } from "react";
import { keepPreviousData, useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { CircleDollarSign, Copy, Handshake, Loader2, MousePointerClick, ShoppingCart, UserPlus } from "lucide-react";
import { toast } from "sonner";
import { CreateButton, PageHeader, Panel, StatTile } from "@/components/dashboard/page-header";
import { Input } from "@/components/ui/input";
import { Skeleton } from "@/components/ui/skeleton";
import { PaginationBar } from "@/components/ui/pagination-bar";
import { growthApi } from "@/services/api/growth";
import { getApiErrorMessage } from "@/lib/utils";

const money = (n: number) => `$${n.toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
const STATUS: Record<string, string> = {
  pending: "bg-amber-100 text-amber-800",
  approved: "bg-brand-navy/10 text-brand-navy dark:bg-white/10 dark:text-white",
  paid: "bg-emerald-100 text-emerald-800",
  void: "bg-muted text-muted-foreground line-through",
};

/** A25 — Affiliate program: my referral link, clicks, sign-ups, sales and commissions. */
export default function AffiliatePage() {
  const qc = useQueryClient();
  const [page, setPage] = useState(1);
  const q = useQuery({ queryKey: ["my-affiliate", page], queryFn: () => growthApi.myAffiliate(page).then((r) => r.data), placeholderData: keepPreviousData });
  const join = useMutation({
    mutationFn: () => growthApi.joinAffiliate(),
    onSuccess: () => {
      toast.success("Welcome to the affiliate program!");
      void qc.invalidateQueries({ queryKey: ["my-affiliate"] });
    },
    onError: (e) => toast.error(getApiErrorMessage(e, "Could not join")),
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
            {join.isPending ? "Joining…" : "Join the affiliate program"}
          </CreateButton>
        </div>
      </div>
    );
  }

  const home = link("/");
  return (
    <div className="space-y-6">
      <PageHeader
        icon={Handshake}
        title="Affiliate program"
        description={`You earn ${a.rate}% on the purchases of people who sign up through your link (for ${a.days} days after they join).`}
      />
      {a.status !== "active" ? (
        <p className="rounded-xl bg-amber-100 px-4 py-3 text-sm text-amber-900">Your affiliate account is paused — contact us on WhatsApp.</p>
      ) : null}
      <Panel title="Your referral link" icon={Copy}>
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
      </Panel>
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <StatTile icon={MousePointerClick} label="Link visits" value={a.clicks.toLocaleString()} hint={`${a.conversion}% signed up`} />
        <StatTile icon={UserPlus} tone="violet" label="Sign-ups" value={a.signups.toLocaleString()} />
        <StatTile icon={ShoppingCart} tone="amber" label="Purchases" value={a.orders.toLocaleString()} hint={`${money(a.sales)} in sales`} />
        <StatTile icon={CircleDollarSign} tone="green" label="Paid to you" value={money(a.paid)} hint={`${money(a.pending + a.approved)} on the way`} />
      </div>
      <Panel title="Commissions" icon={CircleDollarSign}>
        {!a.commissions.data.length ? (
          <p className="py-8 text-center text-sm text-muted-foreground">No commissions yet — share your link to get started.</p>
        ) : (
          <>
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead>
                  <tr className="border-b text-left text-xs uppercase tracking-wide text-muted-foreground">
                    <th className="py-2 pr-3">Date</th>
                    <th className="py-2 pr-3">Bought</th>
                    <th className="py-2 pr-3">By</th>
                    <th className="py-2 pr-3 text-right">Sale</th>
                    <th className="py-2 pr-3 text-right">You earn</th>
                    <th className="py-2">Status</th>
                  </tr>
                </thead>
                <tbody>
                  {a.commissions.data.map((c) => (
                    <tr key={c.id} className="border-b last:border-0">
                      <td className="whitespace-nowrap py-2.5 pr-3">{new Date(c.created_at).toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric" })}</td>
                      <td className="max-w-[220px] truncate py-2.5 pr-3">{c.item}</td>
                      <td className="py-2.5 pr-3">{c.buyer_short}</td>
                      <td className="py-2.5 pr-3 text-right tabular-nums">{money(c.amount)}</td>
                      <td className="py-2.5 pr-3 text-right font-semibold tabular-nums">{money(c.commission)}</td>
                      <td className="py-2.5">
                        <span className={`rounded-full px-2 py-0.5 text-xs font-semibold capitalize ${STATUS[c.status] ?? ""}`}>{c.status}</span>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <PaginationBar page={a.commissions.page} pageSize={a.commissions.page_size} total={a.commissions.total} onPage={setPage} noun="commissions" />
          </>
        )}
        {q.isFetching ? <Loader2 className="mt-2 h-4 w-4 animate-spin text-muted-foreground" /> : null}
      </Panel>
    </div>
  );
}
