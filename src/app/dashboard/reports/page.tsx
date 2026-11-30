"use client";

import { Suspense, useMemo, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { keepPreviousData, useQuery } from "@tanstack/react-query";
import { BarChart3, Download, Loader2 } from "lucide-react";
import { Bar, CartesianGrid, ComposedChart, Legend, Line, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Skeleton } from "@/components/ui/skeleton";
import { systemApi, type Report, type ReportFilters, type ReportName } from "@/services/api/system";
import { useAuthStore } from "@/store/auth-store";
import { isAdminUser } from "@/lib/auth-routing";
import { cn, getApiErrorMessage } from "@/lib/utils";

const TABS: { id: ReportName; label: string }[] = [
  { id: "sales", label: "Sales" },
  { id: "courses", label: "Courses" },
  { id: "learning", label: "Learning" },
  { id: "users", label: "Users" },
  { id: "traffic", label: "Traffic" },
  { id: "sessions", label: "Sessions" },
  { id: "instructors", label: "Instructors" },
];
const COLORS = ["#E84A27", "#0B1F3A", "#2E8B57", "#7C5CFF"];
const day = (d: Date) => new Date(d.getTime() + 3 * 3_600_000).toISOString().slice(0, 10);
const PRESETS = [
  { label: "7 days", days: 7 },
  { label: "30 days", days: 30 },
  { label: "90 days", days: 90 },
  { label: "12 months", days: 365 },
];

function fmtValue(v: unknown, format?: string) {
  const x = Number(v ?? 0);
  if (format === "money") return `$${x.toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
  if (format === "percent") return `${x.toLocaleString("en-US", { maximumFractionDigits: 1 })}%`;
  if (format === "duration") {
    const m = Math.floor(x / 60);
    return m >= 60 ? `${Math.floor(m / 60)} h ${m % 60} min` : `${m} min ${Math.round(x % 60)} s`;
  }
  return x.toLocaleString("en-US");
}

/** A21 (admin): reports and business analytics — one filter bar, seven reports, CSV / Excel download. */
export default function ReportsPage() {
  return (
    <Suspense fallback={<Skeleton className="h-96 rounded-xl" />}>
      <ReportsInner />
    </Suspense>
  );
}

function ReportsInner() {
  const user = useAuthStore((s) => s.user);
  const sp = useSearchParams();
  const router = useRouter();
  const tab = (TABS.find((t) => t.id === sp.get("tab"))?.id ?? "sales") as ReportName;
  const [f, setF] = useState<ReportFilters>({ from: day(new Date(Date.now() - 29 * 86_400_000)), to: day(new Date()) });
  const set = (p: Partial<ReportFilters>) => setF((cur) => ({ ...cur, ...p }));
  const opts = useQuery({ queryKey: ["report-options"], queryFn: () => systemApi.reportOptions().then((r) => r.data), staleTime: 10 * 60_000, enabled: isAdminUser(user) });
  const q = useQuery({
    queryKey: ["report", tab, f],
    queryFn: () => systemApi.report(tab, f).then((r) => r.data),
    placeholderData: keepPreviousData,
    enabled: isAdminUser(user),
  });
  const [downloading, setDownloading] = useState(false);
  const download = async () => {
    setDownloading(true);
    try {
      const r = await systemApi.reportCsv(tab, f);
      const url = URL.createObjectURL(r.data);
      const a = document.createElement("a");
      a.href = url;
      a.download = `laambad-${tab}-${f.from}-to-${f.to}.csv`;
      document.body.appendChild(a);
      a.click();
      a.remove();
      setTimeout(() => URL.revokeObjectURL(url), 5000);
    } catch (e) {
      toast.error(getApiErrorMessage(e, "Could not download"));
    } finally {
      setDownloading(false);
    }
  };
  if (!isAdminUser(user)) return <p className="text-sm text-muted-foreground">Admins only.</p>;
  const r = q.data;
  const noCourseFilter = tab === "users" || tab === "traffic" || tab === "sessions";

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="flex items-center gap-2 text-2xl font-bold tracking-tight">
            <BarChart3 className="h-7 w-7 text-primary" /> Reports
          </h1>
          <p className="mt-1 text-muted-foreground">Sales, courses, learning, users, traffic, sessions and instructors — filter and download.</p>
        </div>
        <Button variant="outline" onClick={download} disabled={downloading || !r}>
          {downloading ? <Loader2 className="mr-1.5 h-4 w-4 animate-spin" /> : <Download className="mr-1.5 h-4 w-4" />} Download CSV (Excel)
        </Button>
      </div>

      <div className="flex gap-1 overflow-x-auto rounded-xl border bg-muted/40 p-1">
        {TABS.map((t) => (
          <button
            key={t.id}
            type="button"
            onClick={() => router.replace(`/dashboard/reports?tab=${t.id}`)}
            className={cn("shrink-0 rounded-lg px-3.5 py-1.5 text-sm font-medium transition", tab === t.id ? "bg-background shadow-sm" : "text-muted-foreground hover:text-foreground")}
          >
            {t.label}
          </button>
        ))}
      </div>

      <Card>
        <CardContent className="grid gap-3 p-4 sm:grid-cols-2 lg:grid-cols-6">
          <div className="min-w-0 space-y-1">
            <Label className="text-xs">From</Label>
            <Input type="date" value={f.from ?? ""} max={f.to} onChange={(e) => e.target.value && set({ from: e.target.value })} />
          </div>
          <div className="min-w-0 space-y-1">
            <Label className="text-xs">To</Label>
            <Input type="date" value={f.to ?? ""} min={f.from} onChange={(e) => e.target.value && set({ to: e.target.value })} />
          </div>
          <FilterSelect label="Course" value={f.course_id} options={opts.data?.courses} disabled={noCourseFilter} onChange={(v) => set({ course_id: v })} />
          <FilterSelect label="Instructor" value={f.instructor_id} options={opts.data?.instructors} disabled={noCourseFilter} onChange={(v) => set({ instructor_id: v })} />
          <FilterSelect label="Category" value={f.category_id} options={opts.data?.categories} disabled={noCourseFilter} onChange={(v) => set({ category_id: v })} />
          <div className="flex min-w-0 flex-wrap items-end gap-1">
            {PRESETS.map((p) => (
              <Button key={p.days} size="sm" variant="ghost" className="h-8 px-2 text-xs" onClick={() => set({ from: day(new Date(Date.now() - (p.days - 1) * 86_400_000)), to: day(new Date()) })}>
                {p.label}
              </Button>
            ))}
          </div>
        </CardContent>
      </Card>

      {q.isLoading || !r ? (
        <Skeleton className="h-80 rounded-xl" />
      ) : (
        <ReportView r={r} fetching={q.isFetching} />
      )}
    </div>
  );
}

function FilterSelect({ label, value, options, onChange, disabled }: { label: string; value?: string; options?: { id: string; name: string }[]; onChange: (v: string | undefined) => void; disabled?: boolean }) {
  return (
    <div className="min-w-0 space-y-1">
      <Label className="text-xs">{label}</Label>
      <select
        value={disabled ? "" : value ?? ""}
        disabled={disabled}
        onChange={(e) => onChange(e.target.value || undefined)}
        className="h-10 w-full min-w-0 truncate rounded-md border bg-background px-2 text-sm disabled:opacity-50"
      >
        <option value="">All</option>
        {(options ?? []).map((o) => (
          <option key={o.id} value={o.id}>
            {o.name}
          </option>
        ))}
      </select>
    </div>
  );
}

function ReportView({ r, fetching }: { r: Report; fetching: boolean }) {
  const [shown, setShown] = useState(50);
  const rows = useMemo(() => r.table.rows.slice(0, shown), [r.table.rows, shown]);
  return (
    <div className={cn("space-y-5 transition-opacity", fetching && "opacity-60")}>
      {r.note ? <p className="rounded-lg bg-muted/60 px-3 py-2 text-xs text-muted-foreground">{r.note}</p> : null}
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-6">
        {r.summary.map((s) => (
          <Card key={s.label}>
            <CardContent className="p-4">
              <p className="text-xs text-muted-foreground">{s.label}</p>
              <p className="mt-1 text-2xl font-bold tabular-nums">{fmtValue(s.value, s.format)}</p>
              {s.hint ? <p className="mt-0.5 text-[11px] text-muted-foreground">{s.hint}</p> : null}
            </CardContent>
          </Card>
        ))}
      </div>

      {r.series && r.series.data.length > 1 ? (
        <Card>
          <CardContent className="p-4">
            <p className="mb-3 text-sm font-semibold">{r.series.title}</p>
            <div className="h-64 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <ComposedChart data={r.series.data} margin={{ left: 0, right: 8, top: 4, bottom: 0 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="hsl(var(--border))" />
                  <XAxis dataKey="date" tick={{ fontSize: 11 }} tickFormatter={(d: string) => (d.length === 7 ? d : d.slice(5))} minTickGap={16} />
                  <YAxis tick={{ fontSize: 11 }} width={48} />
                  <Tooltip formatter={(v: number, name: string) => {
                    const k = r.series!.keys.find((x) => x.label === name);
                    return [fmtValue(v, k?.format), name];
                  }} />
                  <Legend wrapperStyle={{ fontSize: 12 }} />
                  {r.series.keys.map((k, i) =>
                    i === 0 ? (
                      <Bar key={k.key} dataKey={k.key} name={k.label} fill={COLORS[0]} radius={[3, 3, 0, 0]} />
                    ) : (
                      <Line key={k.key} dataKey={k.key} name={k.label} stroke={COLORS[i % COLORS.length]} strokeWidth={2} dot={false} type="monotone" />
                    )
                  )}
                </ComposedChart>
              </ResponsiveContainer>
            </div>
          </CardContent>
        </Card>
      ) : null}

      {r.breakdowns?.length ? (
        <div className="grid gap-4 lg:grid-cols-2 xl:grid-cols-3">
          {r.breakdowns.map((b) => (
            <Card key={b.title}>
              <CardContent className="p-0">
                <p className="border-b px-4 py-2.5 text-sm font-semibold">{b.title}</p>
                <SimpleTable columns={b.columns} rows={b.rows} compact />
              </CardContent>
            </Card>
          ))}
        </div>
      ) : null}

      <Card>
        <CardContent className="p-0">
          <div className="flex items-center justify-between border-b px-4 py-2.5">
            <p className="text-sm font-semibold">{r.table.title}</p>
            <p className="text-xs text-muted-foreground">{r.table.total.toLocaleString()} rows</p>
          </div>
          <SimpleTable columns={r.table.columns} rows={rows} />
          {r.table.rows.length > shown ? (
            <div className="border-t p-2 text-center">
              <Button size="sm" variant="ghost" onClick={() => setShown((x) => x + 100)}>
                Show more ({r.table.rows.length - shown} left) — or download the CSV
              </Button>
            </div>
          ) : null}
        </CardContent>
      </Card>
    </div>
  );
}

const MONEY_KEYS = /revenue|sales$|earned|commission|withdrawn|pending_withdrawal|amount/;
function cell(key: string, v: unknown) {
  if (v == null || v === "") return "—";
  if (typeof v === "number") {
    if (MONEY_KEYS.test(key)) return fmtValue(v, "money");
    if (/rate$|_rate|progress|signup_rate/.test(key)) return `${v}%`;
    return v.toLocaleString("en-US");
  }
  return String(v);
}

function SimpleTable({ columns, rows, compact }: { columns: { key: string; label: string }[]; rows: Record<string, unknown>[]; compact?: boolean }) {
  if (!rows.length) return <p className="px-4 py-6 text-center text-sm text-muted-foreground">No data for these filters.</p>;
  return (
    <div className={cn("overflow-auto", compact ? "max-h-72" : "max-h-[560px]")}>
      <table className="w-full text-sm">
        <thead className="sticky top-0 bg-muted/80 text-left text-xs text-muted-foreground backdrop-blur">
          <tr>
            {columns.map((c) => (
              <th key={c.key} className="whitespace-nowrap px-3 py-2 font-medium">
                {c.label}
              </th>
            ))}
          </tr>
        </thead>
        <tbody className="divide-y">
          {rows.map((row, i) => (
            <tr key={String(row.id ?? i)} className="hover:bg-muted/40">
              {columns.map((c, k) => (
                <td key={c.key} className={cn("px-3 py-1.5", k === 0 ? "max-w-[280px] truncate font-medium" : "whitespace-nowrap tabular-nums")} title={k === 0 ? String(row[c.key] ?? "") : undefined}>
                  {cell(c.key, row[c.key])}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
