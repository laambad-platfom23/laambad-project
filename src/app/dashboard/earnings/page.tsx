"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { keepPreviousData, useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { ArrowLeft, Banknote, Loader2, Percent, Search, Settings2, TrendingUp, Wallet, X } from "lucide-react";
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
import { financeApi, usd, type InstructorEarnings, type InstructorEarningsRow, type Withdrawal } from "@/services/api/finance";
import { useAuthStore } from "@/store/auth-store";
import { WithdrawalStatus } from "@/components/dashboard/withdrawal-status";
import { isAdminUser, isStaffUser } from "@/lib/auth-routing";
import { cn, formatDate, getApiErrorMessage, getInitials } from "@/lib/utils";

/** A18: admins — commission + earnings of every instructor; instructors — their own earnings and withdrawals. */
export default function EarningsPage() {
  const user = useAuthStore((s) => s.user);
  if (!user) return <Skeleton className="h-64 rounded-xl" />;
  if (isAdminUser(user)) return <AdminEarnings />;
  if (isStaffUser(user)) return <MyEarnings />;
  return <p className="py-16 text-center text-muted-foreground">Instructors only.</p>;
}

function Stat({ label, value, sub, icon: Icon, tone }: { label: string; value: string; sub?: string; icon: React.ComponentType<{ className?: string }>; tone: string }) {
  return (
    <Card className="border-none shadow-sm">
      <CardContent className="flex items-center gap-3 p-4">
        <span className={cn("flex h-11 w-11 shrink-0 items-center justify-center rounded-xl", tone)}>
          <Icon className="h-5 w-5" />
        </span>
        <div className="min-w-0">
          <p className="text-xs font-medium text-muted-foreground">{label}</p>
          <p className="text-2xl font-bold leading-tight tabular-nums">{value}</p>
          {sub ? <p className="truncate text-xs text-muted-foreground">{sub}</p> : null}
        </div>
      </CardContent>
    </Card>
  );
}

// ───────────────────────── admin ─────────────────────────

function AdminEarnings() {
  const qc = useQueryClient();
  const [text, setText] = useState("");
  const [q, setQ] = useState("");
  const [page, setPage] = useState(1);
  const [editing, setEditing] = useState<{ id: string | null; name: string; rate: number; note: string } | null>(null);
  const [viewing, setViewing] = useState<string | null>(null);
  const [minOpen, setMinOpen] = useState(false);
  useEffect(() => {
    const t = setTimeout(() => {
      setQ(text.trim());
      setPage(1);
    }, 300);
    return () => clearTimeout(t);
  }, [text]);
  const { data, isLoading, isFetching } = useQuery({
    queryKey: ["admin-earnings", q, page],
    queryFn: () => financeApi.adminEarnings({ q, page }).then((r) => r.data),
    placeholderData: keepPreviousData,
  });

  if (viewing) return <InstructorDetail id={viewing} onBack={() => setViewing(null)} />;

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="flex items-center gap-2 text-2xl font-bold tracking-tight">
            <TrendingUp className="h-7 w-7 text-primary" /> Earnings &amp; commission
          </h1>
          <p className="mt-1 max-w-3xl text-muted-foreground">
            Each instructor gets their share of every sale (their contract rate). Refunded or cancelled orders leave their earnings automatically. Sales from
            the old site are included.
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Button variant="outline" onClick={() => data && setEditing({ id: null, name: "Platform default", rate: data.default_rate, note: "" })}>
            <Percent className="h-4 w-4" /> Default rate: {data ? `${data.default_rate}%` : "…"}
          </Button>
          <Button variant="outline" onClick={() => setMinOpen(true)}>
            <Settings2 className="h-4 w-4" /> Minimum withdrawal: {data ? usd(data.min_withdrawal) : "…"}
          </Button>
          <Link
            href="/dashboard/withdrawals"
            className="inline-flex items-center gap-1.5 rounded-md bg-brand px-4 py-2 text-sm font-semibold text-white hover:bg-brand-hover"
          >
            <Banknote className="h-4 w-4" /> Withdrawals
            {data?.pending_withdrawals ? <span className="rounded-full bg-white/25 px-1.5 text-xs">{data.pending_withdrawals}</span> : null}
          </Link>
        </div>
      </div>

      {data ? (
        <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
          <Stat label="Instructor sales" value={usd(data.totals.sales)} sub={`refunded earnings: ${usd(data.totals.refunded)}`} icon={TrendingUp} tone="bg-primary/10 text-primary" />
          <Stat label="Platform share" value={usd(data.totals.platform)} icon={Percent} tone="bg-brand-soft text-brand" />
          <Stat label="Instructors earned" value={usd(data.totals.instructors_earned)} sub={`paid out: ${usd(data.totals.withdrawn)}`} icon={Wallet} tone="bg-success-soft text-success" />
          <Stat
            label="Owed to instructors"
            value={usd(data.totals.balance_owed)}
            sub={data.totals.pending_withdrawal ? `${usd(data.totals.pending_withdrawal)} requested` : "no request waiting"}
            icon={Banknote}
            tone="bg-warning-soft text-warning"
          />
        </div>
      ) : null}

      <div className="flex items-center gap-2">
        <div className="relative w-full sm:w-72">
          <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
          <Input value={text} onChange={(e) => setText(e.target.value)} placeholder="Search an instructor" className="pl-9" />
        </div>
        {isFetching && !isLoading ? <span className="text-xs text-muted-foreground">Loading…</span> : null}
      </div>

      {isLoading || !data ? (
        <Skeleton className="h-64 rounded-xl" />
      ) : (
        <div className="space-y-4">
          <div className="overflow-hidden rounded-xl border bg-card">
            <div className="hidden grid-cols-[minmax(0,1.5fr)_6.5rem_7rem_7rem_7rem_7rem_6rem] gap-3 border-b bg-muted/40 px-4 py-2.5 text-xs font-semibold uppercase tracking-wide text-muted-foreground lg:grid">
              <span>Instructor</span>
              <span>Share</span>
              <span>Sales</span>
              <span>Earned</span>
              <span>Paid out</span>
              <span>Balance</span>
              <span />
            </div>
            <ul className="divide-y">
              {data.data.map((r) => (
                <AdminLine
                  key={r.instructor.id}
                  r={r}
                  onRate={() => setEditing({ id: r.instructor.id, name: r.instructor.name, rate: r.rate, note: r.contract_note ?? "" })}
                  onView={() => setViewing(r.instructor.id)}
                />
              ))}
            </ul>
          </div>
          <PaginationBar page={data.page} pageSize={data.page_size} total={data.total} onPage={setPage} noun="instructors" />
        </div>
      )}

      {editing ? (
        <RateDialog
          target={editing}
          onClose={() => setEditing(null)}
          onSaved={() => {
            setEditing(null);
            qc.invalidateQueries({ queryKey: ["admin-earnings"] });
          }}
        />
      ) : null}
      {minOpen && data ? (
        <MinDialog
          current={data.min_withdrawal}
          onClose={() => setMinOpen(false)}
          onSaved={() => {
            setMinOpen(false);
            qc.invalidateQueries({ queryKey: ["admin-earnings"] });
          }}
        />
      ) : null}
    </div>
  );
}

function AdminLine({ r, onRate, onView }: { r: InstructorEarningsRow; onRate: () => void; onView: () => void }) {
  return (
    <li className="grid grid-cols-2 gap-3 px-4 py-3 lg:grid-cols-[minmax(0,1.5fr)_6.5rem_7rem_7rem_7rem_7rem_6rem] lg:items-center">
      <div className="col-span-2 flex min-w-0 items-center gap-3 lg:col-span-1">
        <Avatar className="h-9 w-9">
          {r.instructor.avatar_url ? <AvatarImage src={r.instructor.avatar_url} alt="" className="object-cover" /> : null}
          <AvatarFallback className="text-xs">{getInitials(r.instructor.name)}</AvatarFallback>
        </Avatar>
        <div className="min-w-0">
          <p className="truncate text-sm font-semibold">{r.instructor.name}</p>
          <p className="truncate text-xs text-muted-foreground">
            {r.courses} {r.courses === 1 ? "course" : "courses"} · {r.sales_count.toLocaleString()} sales
          </p>
        </div>
      </div>
      <button type="button" onClick={onRate} className="text-left text-sm" title={r.contract_note ?? "Platform default"}>
        <span className="font-semibold tabular-nums">{r.rate}%</span>{" "}
        <span className={cn("rounded-full px-1.5 text-[10px] font-semibold", r.custom_rate ? "bg-brand-soft text-brand" : "bg-muted text-muted-foreground")}>
          {r.custom_rate ? "contract" : "default"}
        </span>
      </button>
      <span className="text-sm tabular-nums">
        <span className="text-xs text-muted-foreground lg:hidden">Sales </span>
        {usd(r.sales)}
      </span>
      <span className="text-sm tabular-nums">
        <span className="text-xs text-muted-foreground lg:hidden">Earned </span>
        {usd(r.earned)}
      </span>
      <span className="text-sm tabular-nums">
        <span className="text-xs text-muted-foreground lg:hidden">Paid out </span>
        {usd(r.withdrawn)}
        {r.pending_withdrawal ? <span className="block text-[11px] text-warning">{usd(r.pending_withdrawal)} requested</span> : null}
      </span>
      <span className={cn("text-sm font-semibold tabular-nums", r.balance < 0 && "text-destructive")}>
        <span className="text-xs font-normal text-muted-foreground lg:hidden">Balance </span>
        {usd(r.balance)}
      </span>
      <span className="flex gap-1.5">
        <Button size="sm" variant="outline" onClick={onRate}>
          Rate
        </Button>
        <Button size="sm" variant="ghost" onClick={onView}>
          View
        </Button>
      </span>
    </li>
  );
}

function RateDialog({ target, onClose, onSaved }: { target: { id: string | null; name: string; rate: number; note: string }; onClose: () => void; onSaved: () => void }) {
  const [rate, setRate] = useState(String(target.rate));
  const [note, setNote] = useState(target.note);
  const n = Number(rate);
  const valid = rate !== "" && Number.isFinite(n) && n >= 0 && n <= 100;
  const save = useMutation({
    mutationFn: () => financeApi.setRate({ user_id: target.id, rate: n, note: note.trim() || undefined }),
    onSuccess: () => {
      toast.success("Commission saved — it applies to new sales from now on");
      onSaved();
    },
    onError: (e) => toast.error(getApiErrorMessage(e, "Could not save")),
  });
  const reset = useMutation({
    mutationFn: () => financeApi.useDefaultRate(target.id!),
    onSuccess: () => {
      toast.success("Back to the platform default");
      onSaved();
    },
    onError: (e) => toast.error(getApiErrorMessage(e, "Could not save")),
  });
  return (
    <Dialog open onOpenChange={(o) => !o && onClose()}>
      <DialogContent className="max-w-md">
        <DialogHeader>
          <DialogTitle>{target.id ? `Commission — ${target.name}` : "Platform default commission"}</DialogTitle>
          <DialogDescription>
            {target.id
              ? "The instructor's share of each sale, from their contract. It applies to new sales from now on; earlier sales keep their rate."
              : "The share of instructors who have no contract rate. It applies to new sales from now on."}
          </DialogDescription>
        </DialogHeader>
        <div className="space-y-4">
          <div className="space-y-1.5">
            <Label htmlFor="rate">Instructor share (%)</Label>
            <div className="flex items-center gap-3">
              <Input id="rate" inputMode="decimal" value={rate} onChange={(e) => setRate(e.target.value.replace(/[^0-9.]/g, "").slice(0, 6))} className="w-28" />
              <span className="text-sm text-muted-foreground">{valid ? `Platform keeps ${Math.round((100 - n) * 100) / 100}%` : "0 – 100"}</span>
            </div>
            {valid ? <p className="text-xs text-muted-foreground">Example: a $20 sale → instructor {usd((20 * n) / 100)}, platform {usd(20 - (20 * n) / 100)}.</p> : null}
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="note">Contract note (optional)</Label>
            <Textarea id="note" value={note} onChange={(e) => setNote(e.target.value)} placeholder="e.g. Contract signed 1 Dec 2026, 2 years" rows={3} />
          </div>
          <div className="flex flex-wrap justify-between gap-2">
            {target.id ? (
              <Button variant="ghost" onClick={() => reset.mutate()} disabled={reset.isPending}>
                Use the default
              </Button>
            ) : (
              <span />
            )}
            <div className="flex gap-2">
              <Button variant="outline" onClick={onClose}>
                Cancel
              </Button>
              <Button onClick={() => save.mutate()} disabled={!valid || save.isPending}>
                {save.isPending ? <Loader2 className="h-4 w-4 animate-spin" /> : null} Save
              </Button>
            </div>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}

function MinDialog({ current, onClose, onSaved }: { current: number; onClose: () => void; onSaved: () => void }) {
  const [v, setV] = useState(String(current));
  const n = Number(v);
  const save = useMutation({
    mutationFn: () => financeApi.saveSettings({ min_withdrawal: n }),
    onSuccess: () => {
      toast.success("Saved");
      onSaved();
    },
    onError: (e) => toast.error(getApiErrorMessage(e, "Could not save")),
  });
  return (
    <Dialog open onOpenChange={(o) => !o && onClose()}>
      <DialogContent className="max-w-sm">
        <DialogHeader>
          <DialogTitle>Minimum withdrawal</DialogTitle>
          <DialogDescription>Instructors can ask for a payout once their balance reaches this amount.</DialogDescription>
        </DialogHeader>
        <div className="flex items-center gap-2">
          <span className="text-muted-foreground">$</span>
          <Input inputMode="decimal" value={v} onChange={(e) => setV(e.target.value.replace(/[^0-9.]/g, "").slice(0, 8))} className="w-32" />
          <Button onClick={() => save.mutate()} disabled={!Number.isFinite(n) || n < 0 || save.isPending} className="ml-auto">
            Save
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}

function InstructorDetail({ id, onBack }: { id: string; onBack: () => void }) {
  const [page, setPage] = useState(1);
  const { data, isLoading } = useQuery({
    queryKey: ["admin-earnings-instructor", id, page],
    queryFn: () => financeApi.adminInstructor(id, page).then((r) => r.data),
    placeholderData: keepPreviousData,
  });
  return (
    <div className="space-y-6">
      <Button variant="ghost" size="sm" onClick={onBack}>
        <ArrowLeft className="h-4 w-4" /> All instructors
      </Button>
      {isLoading || !data ? <Skeleton className="h-64 rounded-xl" /> : <EarningsBody data={data} onPage={setPage} admin />}
    </div>
  );
}

// ───────────────────────── instructor ─────────────────────────

function MyEarnings() {
  const [page, setPage] = useState(1);
  const [asking, setAsking] = useState(false);
  const qc = useQueryClient();
  const { data, isLoading } = useQuery({
    queryKey: ["my-earnings", page],
    queryFn: () => financeApi.myEarnings(page).then((r) => r.data),
    placeholderData: keepPreviousData,
  });
  const cancel = useMutation({
    mutationFn: (wid: string) => financeApi.cancelWithdrawal(wid),
    onSuccess: () => {
      toast.success("Request cancelled");
      qc.invalidateQueries({ queryKey: ["my-earnings"] });
    },
    onError: (e) => toast.error(getApiErrorMessage(e, "Could not cancel")),
  });
  if (isLoading || !data) return <Skeleton className="h-96 rounded-xl" />;
  const waiting = data.withdrawals.some((w) => w.status === "pending");
  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="flex items-center gap-2 text-2xl font-bold tracking-tight">
            <Wallet className="h-7 w-7 text-primary" /> My earnings
          </h1>
          <p className="mt-1 text-muted-foreground">
            You receive <b>{data.rate}%</b> of each sale of your courses and books. Refunded orders are taken off automatically.
          </p>
        </div>
        <Button onClick={() => setAsking(true)} disabled={waiting || data.balance < data.min_withdrawal} title={waiting ? "You already have a request waiting" : undefined}>
          <Banknote className="h-4 w-4" /> Request a withdrawal
        </Button>
      </div>
      {data.balance < data.min_withdrawal && !waiting ? (
        <p className="rounded-lg bg-muted/50 px-3 py-2 text-sm text-muted-foreground">You can ask for a payout once your balance reaches {usd(data.min_withdrawal)}.</p>
      ) : null}
      <EarningsBody data={data} onPage={setPage} onCancel={(wid) => cancel.mutate(wid)} />
      {asking ? (
        <WithdrawDialog
          balance={data.balance}
          min={data.min_withdrawal}
          onClose={() => setAsking(false)}
          onDone={() => {
            setAsking(false);
            qc.invalidateQueries({ queryKey: ["my-earnings"] });
          }}
        />
      ) : null}
    </div>
  );
}

function EarningsBody({ data, onPage, admin, onCancel }: { data: InstructorEarnings; onPage: (p: number) => void; admin?: boolean; onCancel?: (id: string) => void }) {
  return (
    <>
      {admin ? (
        <div className="flex items-center gap-3">
          <Avatar className="h-12 w-12">
            {data.instructor.avatar_url ? <AvatarImage src={data.instructor.avatar_url} alt="" className="object-cover" /> : null}
            <AvatarFallback>{getInitials(data.instructor.name)}</AvatarFallback>
          </Avatar>
          <div>
            <h1 className="text-xl font-bold">{data.instructor.name}</h1>
            <p className="text-sm text-muted-foreground">
              {data.instructor.email} · share {data.rate}%
            </p>
          </div>
        </div>
      ) : null}
      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        <Stat label="Available balance" value={usd(data.balance)} sub={data.pending_withdrawal ? `${usd(data.pending_withdrawal)} requested` : undefined} icon={Wallet} tone="bg-success-soft text-success" />
        <Stat label="Total earned" value={usd(data.earned)} sub={`${data.sales_count.toLocaleString()} sales · ${usd(data.sales)}`} icon={TrendingUp} tone="bg-primary/10 text-primary" />
        <Stat label="Paid out" value={usd(data.withdrawn)} icon={Banknote} tone="bg-brand-soft text-brand" />
        <Stat label="Refunded" value={usd(data.refunded)} sub="taken off your earnings" icon={X} tone="bg-destructive/10 text-destructive" />
      </div>

      <div className="grid gap-4 lg:grid-cols-[minmax(0,1.4fr)_minmax(0,1fr)]">
        <Card className="border-none shadow-sm">
          <CardContent className="p-0">
            <p className="border-b px-4 py-3 font-semibold">Sales</p>
            {!data.data.length ? (
              <p className="px-4 py-8 text-center text-sm text-muted-foreground">No sales yet.</p>
            ) : (
              <ul className="divide-y">
                {data.data.map((e) => (
                  <li key={e.id} className="flex items-center gap-3 px-4 py-2.5 text-sm">
                    <div className="min-w-0 flex-1">
                      <p className="truncate font-medium">{e.item}</p>
                      <p className="text-xs text-muted-foreground">
                        {e.date ? formatDate(e.date) : "—"} · sale {usd(e.sale)} · {e.rate}%{e.source === "old_site" ? " · old site" : ""}
                      </p>
                    </div>
                    <span className="text-right">
                      <span className={cn("block font-semibold tabular-nums", e.status !== "completed" && "text-muted-foreground line-through")}>{usd(e.earned)}</span>
                      {e.status !== "completed" ? <span className="text-[11px] font-semibold uppercase text-destructive">{e.status}</span> : null}
                    </span>
                  </li>
                ))}
              </ul>
            )}
            <div className="border-t px-4 py-2">
              <PaginationBar page={data.page} pageSize={data.page_size} total={data.total} onPage={onPage} noun="sales" />
            </div>
          </CardContent>
        </Card>

        <div className="space-y-4">
          <Card className="border-none shadow-sm">
            <CardContent className="p-0">
              <p className="border-b px-4 py-3 font-semibold">Withdrawals</p>
              {!data.withdrawals.length ? (
                <p className="px-4 py-6 text-center text-sm text-muted-foreground">No withdrawals yet.</p>
              ) : (
                <ul className="max-h-96 divide-y overflow-y-auto">
                  {data.withdrawals.map((w) => (
                    <WithdrawalLine key={w.id} w={w} onCancel={onCancel} />
                  ))}
                </ul>
              )}
            </CardContent>
          </Card>
          <Card className="border-none shadow-sm">
            <CardContent className="p-0">
              <p className="border-b px-4 py-3 font-semibold">By course / book</p>
              <ul className="max-h-72 divide-y overflow-y-auto">
                {data.per_item.map((p) => (
                  <li key={`${p.kind}-${p.title}`} className="flex items-center gap-3 px-4 py-2 text-sm">
                    <span className="min-w-0 flex-1 truncate">{p.title}</span>
                    <span className="text-xs text-muted-foreground">{p.count}×</span>
                    <span className="w-20 text-right font-semibold tabular-nums">{usd(p.earned)}</span>
                  </li>
                ))}
                {!data.per_item.length ? <li className="px-4 py-6 text-center text-sm text-muted-foreground">—</li> : null}
              </ul>
            </CardContent>
          </Card>
          {data.rate_history.length ? (
            <Card className="border-none shadow-sm">
              <CardContent className="p-4 text-sm">
                <p className="mb-2 font-semibold">Commission history</p>
                <ul className="space-y-1 text-muted-foreground">
                  {data.rate_history.map((h) => (
                    <li key={h.from + h.rate}>
                      <b className="text-foreground">{h.rate}%</b> from {h.from.startsWith("2000") ? "the old site" : formatDate(h.from)}
                      {h.note ? ` — ${h.note}` : ""}
                    </li>
                  ))}
                </ul>
              </CardContent>
            </Card>
          ) : null}
        </div>
      </div>
    </>
  );
}

function WithdrawalLine({ w, onCancel }: { w: Withdrawal; onCancel?: (id: string) => void }) {
  return (
    <li className="px-4 py-2.5 text-sm">
      <div className="flex items-center gap-2">
        <span className="font-semibold tabular-nums">{usd(w.amount)}</span>
        <WithdrawalStatus status={w.status} />
        <span className="ml-auto text-xs text-muted-foreground">{w.created_at ? formatDate(w.created_at) : ""}</span>
      </div>
      <p className="truncate text-xs text-muted-foreground">
        {[w.method, w.details].filter(Boolean).join(" · ")}
        {w.reference ? ` · ref ${w.reference}` : ""}
      </p>
      {w.admin_note ? <p className="text-xs text-destructive">{w.admin_note}</p> : null}
      {w.status === "pending" && onCancel ? (
        <button type="button" onClick={() => onCancel(w.id)} className="mt-1 text-xs font-semibold text-brand hover:underline">
          Cancel request
        </button>
      ) : null}
    </li>
  );
}

const METHODS = [
  { key: "evc", label: "EVC Plus" },
  { key: "zaad", label: "Zaad" },
  { key: "sahal", label: "Sahal" },
  { key: "edahab", label: "eDahab" },
  { key: "bank", label: "Bank transfer" },
];

function WithdrawDialog({ balance, min, onClose, onDone }: { balance: number; min: number; onClose: () => void; onDone: () => void }) {
  const [amount, setAmount] = useState(balance.toFixed(2));
  const [method, setMethod] = useState("evc");
  const [account, setAccount] = useState("");
  const [name, setName] = useState("");
  const [note, setNote] = useState("");
  const n = Number(amount);
  const ok = Number.isFinite(n) && n >= min && n <= balance && account.trim() && name.trim();
  const send = useMutation({
    mutationFn: () => financeApi.requestWithdrawal({ amount: n, method, account: account.trim(), account_name: name.trim(), note: note.trim() || undefined }),
    onSuccess: () => {
      toast.success("Request sent — the admin will pay it and let you know");
      onDone();
    },
    onError: (e) => toast.error(getApiErrorMessage(e, "Could not send the request")),
  });
  return (
    <Dialog open onOpenChange={(o) => !o && onClose()}>
      <DialogContent className="max-w-md">
        <DialogHeader>
          <DialogTitle>Request a withdrawal</DialogTitle>
          <DialogDescription>
            Available: {usd(balance)} · minimum {usd(min)}
          </DialogDescription>
        </DialogHeader>
        <div className="space-y-3">
          <div className="space-y-1.5">
            <Label>Amount ($)</Label>
            <Input inputMode="decimal" value={amount} onChange={(e) => setAmount(e.target.value.replace(/[^0-9.]/g, "").slice(0, 10))} />
          </div>
          <div className="space-y-1.5">
            <Label>Pay me with</Label>
            <div className="flex flex-wrap gap-1.5">
              {METHODS.map((m) => (
                <button
                  key={m.key}
                  type="button"
                  onClick={() => setMethod(m.key)}
                  className={cn("rounded-full border px-3 py-1.5 text-sm font-medium", method === m.key ? "border-brand bg-brand-soft text-brand" : "hover:bg-muted")}
                >
                  {m.label}
                </button>
              ))}
            </div>
          </div>
          <div className="space-y-1.5">
            <Label>{method === "bank" ? "Bank and account number" : "Phone number"}</Label>
            <Input value={account} onChange={(e) => setAccount(e.target.value)} placeholder={method === "bank" ? "Salaam Bank 35517225" : "061 xxx xxxx"} />
          </div>
          <div className="space-y-1.5">
            <Label>Account holder&apos;s name</Label>
            <Input value={name} onChange={(e) => setName(e.target.value)} />
          </div>
          <div className="space-y-1.5">
            <Label>Note (optional)</Label>
            <Textarea value={note} onChange={(e) => setNote(e.target.value)} rows={2} />
          </div>
          <div className="flex justify-end gap-2">
            <Button variant="outline" onClick={onClose}>
              Cancel
            </Button>
            <Button onClick={() => send.mutate()} disabled={!ok || send.isPending}>
              {send.isPending ? <Loader2 className="h-4 w-4 animate-spin" /> : null} Send request
            </Button>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}
