"use client";

import { useState } from "react";
import { keepPreviousData, useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { CheckCircle2, LogOut, ShieldCheck, XCircle } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Skeleton } from "@/components/ui/skeleton";
import { PaginationBar } from "@/components/ui/pagination-bar";
import { fmtWhen, systemApi } from "@/services/api/system";
import { useAuthStore } from "@/store/auth-store";
import { isAdminUser } from "@/lib/auth-routing";
import { cn, getApiErrorMessage } from "@/lib/utils";

type Tab = "activity" | "signins" | "sessions";

/** A21 (admin): Security & audit — what staff changed, sign-in history, devices still signed in. */
export default function SecurityPage() {
  const user = useAuthStore((s) => s.user);
  const [tab, setTab] = useState<Tab>("activity");
  if (!isAdminUser(user)) return <p className="text-sm text-muted-foreground">Admins only.</p>;
  return (
    <div className="space-y-5">
      <div>
        <h1 className="flex items-center gap-2 text-2xl font-bold tracking-tight">
          <ShieldCheck className="h-7 w-7 text-primary" /> Security & audit
        </h1>
        <p className="mt-1 text-muted-foreground">Every change made by admins and instructors, every sign-in (and failed attempt), and the devices still signed in.</p>
      </div>
      <div className="flex gap-1 overflow-x-auto rounded-xl border bg-muted/40 p-1">
        {(
          [
            ["activity", "Staff activity"],
            ["signins", "Sign-ins"],
            ["sessions", "Signed-in devices"],
          ] as [Tab, string][]
        ).map(([id, label]) => (
          <button key={id} type="button" onClick={() => setTab(id)} className={cn("shrink-0 rounded-lg px-3.5 py-1.5 text-sm font-medium", tab === id ? "bg-background shadow-sm" : "text-muted-foreground")}>
            {label}
          </button>
        ))}
      </div>
      {tab === "activity" ? <Activity /> : tab === "signins" ? <SignIns /> : <Sessions />}
    </div>
  );
}

function Filters({ q, setQ, from, setFrom, to, setTo, failed, setFailed, failedLabel, extra }: {
  q: string; setQ: (v: string) => void; from: string; setFrom: (v: string) => void; to: string; setTo: (v: string) => void;
  failed: boolean; setFailed: (v: boolean) => void; failedLabel: string; extra?: React.ReactNode;
}) {
  return (
    <div className="flex flex-wrap items-center gap-2">
      <Input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search a name, e-mail or page" className="h-9 w-64 max-w-full" />
      <Input type="date" value={from} onChange={(e) => setFrom(e.target.value)} className="h-9 w-40" aria-label="From" />
      <Input type="date" value={to} onChange={(e) => setTo(e.target.value)} className="h-9 w-40" aria-label="To" />
      {extra}
      <label className="flex items-center gap-1.5 text-sm">
        <input type="checkbox" checked={failed} onChange={(e) => setFailed(e.target.checked)} className="accent-[#E84A27]" /> {failedLabel}
      </label>
    </div>
  );
}

function Activity() {
  const [page, setPage] = useState(1);
  const [q, setQ] = useState("");
  const [from, setFrom] = useState("");
  const [to, setTo] = useState("");
  const [role, setRole] = useState("");
  const [failed, setFailed] = useState(false);
  const r = useQuery({
    queryKey: ["audit", page, q, from, to, role, failed],
    queryFn: () => systemApi.audit({ page, q, from, to, role, failed: failed ? 1 : undefined }).then((x) => x.data),
    placeholderData: keepPreviousData,
  });
  return (
    <div className="space-y-3">
      <Filters
        q={q} setQ={(v) => (setQ(v), setPage(1))} from={from} setFrom={(v) => (setFrom(v), setPage(1))} to={to} setTo={(v) => (setTo(v), setPage(1))}
        failed={failed} setFailed={(v) => (setFailed(v), setPage(1))} failedLabel="Refused only"
        extra={
          <select value={role} onChange={(e) => (setRole(e.target.value), setPage(1))} className="h-9 rounded-md border bg-background px-2 text-sm">
            <option value="">Admins and instructors</option>
            <option value="admin">Admins</option>
            <option value="instructor">Instructors</option>
          </select>
        }
      />
      {r.isLoading || !r.data ? (
        <Skeleton className="h-64 rounded-xl" />
      ) : (
        <Card>
          <CardContent className="overflow-x-auto p-0">
            <table className="w-full min-w-[820px] text-sm">
              <thead className="bg-muted/60 text-left text-xs text-muted-foreground">
                <tr>
                  <th className="px-3 py-2">When</th>
                  <th className="px-3 py-2">Who</th>
                  <th className="px-3 py-2">What</th>
                  <th className="px-3 py-2">Result</th>
                  <th className="px-3 py-2">Device</th>
                </tr>
              </thead>
              <tbody className="divide-y">
                {r.data.data.map((a) => (
                  <tr key={a.id}>
                    <td className="whitespace-nowrap px-3 py-2 text-xs text-muted-foreground">{fmtWhen(a.created_at)}</td>
                    <td className="px-3 py-2">
                      <p className="font-medium">{a.user_name}</p>
                      <p className="text-xs text-muted-foreground">{a.role} · {a.user_email}</p>
                    </td>
                    <td className="px-3 py-2">
                      <p>{a.action}</p>
                      <p className="max-w-[340px] truncate font-mono text-[11px] text-muted-foreground" title={a.path}>
                        {a.method} {a.path}
                      </p>
                    </td>
                    <td className="px-3 py-2">
                      <span className={cn("rounded-full px-2 py-0.5 text-xs font-semibold", a.status < 400 ? "bg-success-soft text-success" : "bg-destructive/10 text-destructive")}>
                        {a.status < 400 ? "Done" : `Refused (${a.status})`}
                      </span>
                    </td>
                    <td className="px-3 py-2 text-xs text-muted-foreground">
                      {a.device ?? "—"}
                      {a.ip ? <span className="block">{a.ip}</span> : null}
                    </td>
                  </tr>
                ))}
                {!r.data.data.length ? (
                  <tr>
                    <td colSpan={5} className="px-3 py-8 text-center text-muted-foreground">
                      Nothing yet for these filters.
                    </td>
                  </tr>
                ) : null}
              </tbody>
            </table>
          </CardContent>
        </Card>
      )}
      {r.data ? <PaginationBar page={page} pageSize={r.data.page_size} total={r.data.total} onPage={setPage} /> : null}
    </div>
  );
}

function SignIns() {
  const [page, setPage] = useState(1);
  const [q, setQ] = useState("");
  const [from, setFrom] = useState("");
  const [to, setTo] = useState("");
  const [failed, setFailed] = useState(false);
  const r = useQuery({
    queryKey: ["logins", page, q, from, to, failed],
    queryFn: () => systemApi.logins({ page, q, from, to, failed: failed ? 1 : undefined }).then((x) => x.data),
    placeholderData: keepPreviousData,
  });
  return (
    <div className="space-y-3">
      {r.data?.failed_last_24h ? (
        <p className={cn("rounded-lg px-3 py-2 text-sm", r.data.failed_last_24h > 50 ? "bg-destructive/10 text-destructive" : "bg-muted/60")}>
          {r.data.failed_last_24h} failed sign-in attempts in the last 24 hours.
        </p>
      ) : null}
      <Filters q={q} setQ={(v) => (setQ(v), setPage(1))} from={from} setFrom={(v) => (setFrom(v), setPage(1))} to={to} setTo={(v) => (setTo(v), setPage(1))} failed={failed} setFailed={(v) => (setFailed(v), setPage(1))} failedLabel="Failed only" />
      {r.isLoading || !r.data ? (
        <Skeleton className="h-64 rounded-xl" />
      ) : (
        <Card>
          <CardContent className="overflow-x-auto p-0">
            <table className="w-full min-w-[720px] text-sm">
              <thead className="bg-muted/60 text-left text-xs text-muted-foreground">
                <tr>
                  <th className="px-3 py-2">When</th>
                  <th className="px-3 py-2">Account</th>
                  <th className="px-3 py-2">How</th>
                  <th className="px-3 py-2">Result</th>
                  <th className="px-3 py-2">Device</th>
                </tr>
              </thead>
              <tbody className="divide-y">
                {r.data.data.map((l) => (
                  <tr key={l.id}>
                    <td className="whitespace-nowrap px-3 py-2 text-xs text-muted-foreground">{fmtWhen(l.created_at)}</td>
                    <td className="px-3 py-2">
                      <p className="font-medium">{l.user_name}</p>
                      <p className="text-xs text-muted-foreground">{l.email}</p>
                    </td>
                    <td className="px-3 py-2 capitalize">{l.method === "register" ? "sign-up" : l.method}</td>
                    <td className="px-3 py-2">
                      {l.success ? (
                        <span className="inline-flex items-center gap-1 text-success"><CheckCircle2 className="h-4 w-4" /> Signed in</span>
                      ) : (
                        <span className="inline-flex items-center gap-1 text-destructive"><XCircle className="h-4 w-4" /> Wrong password</span>
                      )}
                    </td>
                    <td className="px-3 py-2 text-xs text-muted-foreground">
                      {l.device ?? "—"}
                      {l.ip ? <span className="block">{l.ip}</span> : null}
                    </td>
                  </tr>
                ))}
                {!r.data.data.length ? (
                  <tr>
                    <td colSpan={5} className="px-3 py-8 text-center text-muted-foreground">
                      No sign-ins for these filters (recorded from 30 Nov 2026).
                    </td>
                  </tr>
                ) : null}
              </tbody>
            </table>
          </CardContent>
        </Card>
      )}
      {r.data ? <PaginationBar page={page} pageSize={r.data.page_size} total={r.data.total} onPage={setPage} /> : null}
    </div>
  );
}

function Sessions() {
  const qc = useQueryClient();
  const [page, setPage] = useState(1);
  const r = useQuery({ queryKey: ["admin-sessions", page], queryFn: () => systemApi.sessions({ page }).then((x) => x.data), placeholderData: keepPreviousData });
  const end = useMutation({
    mutationFn: (id: string) => systemApi.endSession(id),
    onSuccess: () => {
      toast.success("The device is signed out (within 15 minutes at most)");
      qc.invalidateQueries({ queryKey: ["admin-sessions"] });
    },
    onError: (e) => toast.error(getApiErrorMessage(e, "Could not sign out")),
  });
  return (
    <div className="space-y-3">
      {r.data ? (
        <div className="grid gap-3 sm:grid-cols-3">
          <Stat label="Online now (5 min)" value={r.data.online_now} />
          <Stat label="Signed-in devices" value={r.data.total} />
          <Stat label="Users signed in" value={r.data.users_signed_in} />
        </div>
      ) : null}
      {r.isLoading || !r.data ? (
        <Skeleton className="h-64 rounded-xl" />
      ) : (
        <Card>
          <CardContent className="overflow-x-auto p-0">
            <table className="w-full min-w-[720px] text-sm">
              <thead className="bg-muted/60 text-left text-xs text-muted-foreground">
                <tr>
                  <th className="px-3 py-2">Account</th>
                  <th className="px-3 py-2">Device</th>
                  <th className="px-3 py-2">Last active</th>
                  <th className="px-3 py-2">Expires</th>
                  <th className="px-3 py-2" />
                </tr>
              </thead>
              <tbody className="divide-y">
                {r.data.data.map((s) => (
                  <tr key={s.id}>
                    <td className="px-3 py-2">
                      <p className="font-medium">{s.user_name}</p>
                      <p className="text-xs text-muted-foreground">{s.email}</p>
                    </td>
                    <td className="px-3 py-2 text-xs text-muted-foreground">
                      {s.device ?? "—"}
                      {s.ip ? <span className="block">{s.ip}</span> : null}
                    </td>
                    <td className="whitespace-nowrap px-3 py-2 text-xs">{fmtWhen(s.last_active_at)}</td>
                    <td className="whitespace-nowrap px-3 py-2 text-xs text-muted-foreground">{fmtWhen(s.expires_at)}</td>
                    <td className="px-3 py-2 text-right">
                      <Button size="sm" variant="ghost" disabled={end.isPending} onClick={() => window.confirm(`Sign ${s.user_name} out on this device?`) && end.mutate(s.id)}>
                        <LogOut className="mr-1 h-4 w-4" /> Sign out
                      </Button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </CardContent>
        </Card>
      )}
      {r.data ? <PaginationBar page={page} pageSize={r.data.page_size} total={r.data.total} onPage={setPage} /> : null}
    </div>
  );
}

function Stat({ label, value }: { label: string; value: number }) {
  return (
    <Card>
      <CardContent className="p-4">
        <p className="text-xs text-muted-foreground">{label}</p>
        <p className="text-2xl font-bold tabular-nums">{value.toLocaleString()}</p>
      </CardContent>
    </Card>
  );
}
