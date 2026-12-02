"use client";

import { Suspense, useMemo, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { keepPreviousData, useQuery } from "@tanstack/react-query";
import {
  Activity,
  BarChart3,
  BookOpen,
  CalendarRange,
  CircleDollarSign,
  Clock,
  Download,
  GraduationCap,
  Loader2,
  MonitorSmartphone,
  MousePointerClick,
  Percent,
  Presentation,
  ShoppingCart,
  TrendingUp,
  Undo2,
  Users,
  XCircle,
} from "lucide-react";
import { Area, CartesianGrid, ComposedChart, Legend, Line, Pie, PieChart, ResponsiveContainer, Tooltip, XAxis, YAxis, Cell } from "recharts";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Skeleton } from "@/components/ui/skeleton";
import { BRAND_CHART, PageHeader, Panel, StatTile, type Tone } from "@/components/dashboard/page-header";
import { systemApi, type Report, type ReportFilters, type ReportName } from "@/services/api/system";
import { useAuthStore } from "@/store/auth-store";
import { isAdminUser, isStaffUser } from "@/lib/auth-routing";
import { cn, getApiErrorMessage } from "@/lib/utils";

type Icon = React.ComponentType<{ className?: string }>;
const TABS: { id: ReportName; label: string; icon: Icon }[] = [
  { id: "sales", label: "Sales", icon: CircleDollarSign },
  { id: "courses", label: "Courses", icon: BookOpen },
  { id: "learning", label: "Learning", icon: GraduationCap },
  { id: "users", label: "Users", icon: Users },
  { id: "traffic", label: "Traffic", icon: MousePointerClick },
  { id: "sessions", label: "Sessions", icon: MonitorSmartphone },
  { id: "instructors", label: "Instructors", icon: Presentation },
];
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
const short = (x: number, money?: boolean) => {
  const s = Math.abs(x) >= 1e6 ? `${(x / 1e6).toFixed(1)}M` : Math.abs(x) >= 1e4 ? `${(x / 1e3).toFixed(1)}k` : x.toLocaleString("en-US", { maximumFractionDigits: 0 });
  return money ? `$${s}` : s;
};

/** the icon and colour of a KPI from its label */
function kpiLook(label: string, i: number): { icon: Icon; tone: Tone } {
  const l = label.toLowerCase();
  if (/revenue|sales|earned|money|average order/.test(l)) return { icon: CircleDollarSign, tone: "orange" };
  if (/refund|withdrawn/.test(l)) return { icon: Undo2, tone: "violet" };
  if (/failed|bounce|never/.test(l)) return { icon: XCircle, tone: "red" };
  if (/pending|waiting/.test(l)) return { icon: Clock, tone: "amber" };
  if (/rate|conversion|%/.test(l)) return { icon: Percent, tone: "green" };
  if (/student|learner|user|instructor|visitor|online|dau/.test(l)) return { icon: Users, tone: "navy" };
  if (/visit|session|average visit/.test(l)) return { icon: Activity, tone: "navy" };
  if (/order|enrol|course|lesson|certificate|quiz|page/.test(l)) return { icon: i % 2 ? ShoppingCart : TrendingUp, tone: i % 2 ? "navy" : "green" };
  return { icon: BarChart3, tone: (["navy", "orange", "green", "violet"] as Tone[])[i % 4] };
}

/** A21 (admin): reports and business analytics — one filter bar, seven reports, charts, CSV / Excel download. */
export default function ReportsPage() {
  return (
    <Suspense fallback={<Skeleton className="h-96 rounded-2xl" />}>
      <ReportsInner />
    </Suspense>
  );
}

function ReportsInner() {
  const user = useAuthStore((s) => s.user);
  const sp = useSearchParams();
  const router = useRouter();
  // A25: an instructor sees Course analytics = the Courses + Learning reports of their own courses
  const admin = isAdminUser(user);
  const canSee = admin || isStaffUser(user);
  const tabs = admin ? TABS : TABS.filter((t) => t.id === "courses" || t.id === "learning");
  const tab = (tabs.find((t) => t.id === sp.get("tab"))?.id ?? tabs[0].id) as ReportName;
  const [f, setF] = useState<ReportFilters>({ from: day(new Date(Date.now() - 29 * 86_400_000)), to: day(new Date()) });
  const set = (p: Partial<ReportFilters>) => setF((cur) => ({ ...cur, ...p }));
  const opts = useQuery({ queryKey: ["report-options", admin], queryFn: () => systemApi.reportOptions().then((r) => r.data), staleTime: 10 * 60_000, enabled: canSee });
  const q = useQuery({
    queryKey: ["report", tab, f],
    queryFn: () => systemApi.report(tab, f).then((r) => r.data),
    placeholderData: keepPreviousData,
    enabled: canSee,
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
  if (!canSee) return <p className="text-sm text-muted-foreground">Staff only.</p>;
  const r = q.data;
  const noCourseFilter = tab === "users" || tab === "traffic" || tab === "sessions";
  const activePreset = PRESETS.find((p) => f.to === day(new Date()) && f.from === day(new Date(Date.now() - (p.days - 1) * 86_400_000)));

  return (
    <div className="space-y-5">
      <PageHeader
        icon={BarChart3}
        title={admin ? "Reports" : "Course analytics"}
        description={
          admin
            ? "Sales, courses, learning, users, traffic, sessions and instructors — filter, compare and download."
            : "Sales, completion and student performance of your courses — filter by dates and course, and download."
        }
        actions={
          <Button onClick={download} disabled={downloading || !r} className="h-11 rounded-xl bg-brand-navy px-4 font-semibold text-white hover:bg-[#13325c]">
            {downloading ? <Loader2 className="h-4 w-4 animate-spin" /> : <Download className="h-4 w-4" />} Download Excel (CSV)
          </Button>
        }
      />

      <div className="flex gap-1.5 overflow-x-auto rounded-2xl border bg-card p-1.5 shadow-sm [scrollbar-width:none]">
        {tabs.map((t) => (
          <button
            key={t.id}
            type="button"
            onClick={() => router.replace(`/dashboard/reports?tab=${t.id}`)}
            className={cn(
              "flex shrink-0 items-center gap-2 rounded-xl px-3.5 py-2 text-sm font-semibold transition",
              tab === t.id ? "bg-brand-navy text-white shadow-md dark:bg-brand-orange" : "text-muted-foreground hover:bg-muted hover:text-foreground"
            )}
          >
            <t.icon className={cn("h-4 w-4", tab === t.id ? "text-brand-orange-light dark:text-white" : "")} /> {t.label}
          </button>
        ))}
      </div>

      <div className="rounded-2xl border bg-card p-4 shadow-sm">
        <div className="mb-3 flex flex-wrap items-center gap-2">
          <CalendarRange className="h-4 w-4 text-brand-orange" />
          <span className="mr-1 text-sm font-semibold">Dates</span>
          {PRESETS.map((p) => (
            <button
              key={p.days}
              type="button"
              onClick={() => set({ from: day(new Date(Date.now() - (p.days - 1) * 86_400_000)), to: day(new Date()) })}
              className={cn(
                "rounded-full border px-3 py-1 text-xs font-medium transition",
                activePreset?.days === p.days ? "border-brand-orange bg-brand-orange text-white" : "hover:border-brand-orange/50 hover:text-brand-orange"
              )}
            >
              {p.label}
            </button>
          ))}
        </div>
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-5">
          <div className="min-w-0 space-y-1">
            <Label className="text-xs text-muted-foreground">From</Label>
            <Input type="date" value={f.from ?? ""} max={f.to} onChange={(e) => e.target.value && set({ from: e.target.value })} className="rounded-xl" />
          </div>
          <div className="min-w-0 space-y-1">
            <Label className="text-xs text-muted-foreground">To</Label>
            <Input type="date" value={f.to ?? ""} min={f.from} onChange={(e) => e.target.value && set({ to: e.target.value })} className="rounded-xl" />
          </div>
          <FilterSelect label="Course" value={f.course_id} options={opts.data?.courses} disabled={noCourseFilter} onChange={(v) => set({ course_id: v })} />
          {admin ? <FilterSelect label="Instructor" value={f.instructor_id} options={opts.data?.instructors} disabled={noCourseFilter} onChange={(v) => set({ instructor_id: v })} /> : null}
          <FilterSelect label="Category" value={f.category_id} options={opts.data?.categories} disabled={noCourseFilter} onChange={(v) => set({ category_id: v })} />
        </div>
      </div>

      {q.isLoading || !r ? (
        <div className="space-y-4">
          <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
            {Array.from({ length: 6 }).map((_, i) => (
              <Skeleton key={i} className="h-24 rounded-2xl" />
            ))}
          </div>
          <Skeleton className="h-72 rounded-2xl" />
        </div>
      ) : (
        <ReportView r={r} fetching={q.isFetching} />
      )}
    </div>
  );
}

function FilterSelect({ label, value, options, onChange, disabled }: { label: string; value?: string; options?: { id: string; name: string }[]; onChange: (v: string | undefined) => void; disabled?: boolean }) {
  return (
    <div className="min-w-0 space-y-1">
      <Label className="text-xs text-muted-foreground">{label}</Label>
      <select
        value={disabled ? "" : value ?? ""}
        disabled={disabled}
        onChange={(e) => onChange(e.target.value || undefined)}
        className="h-10 w-full min-w-0 truncate rounded-xl border bg-background px-3 text-sm disabled:opacity-40"
        title={disabled ? "Not used for this report" : undefined}
      >
        <option value="">All {label.toLowerCase()}s</option>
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
  return (
    <div className={cn("space-y-5 transition-opacity", fetching && "opacity-60")}>
      {r.note ? <p className="rounded-xl border border-brand-navy/10 bg-brand-navy/[0.03] px-3.5 py-2.5 text-xs text-muted-foreground">{r.note}</p> : null}
      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
        {r.summary.map((s, i) => {
          const look = kpiLook(s.label, i);
          return <StatTile key={s.label} icon={look.icon} tone={look.tone} label={s.label} value={fmtValue(s.value, s.format)} hint={s.hint} />;
        })}
      </div>

      {r.series && r.series.data.length > 1 ? <TrendChart series={r.series} /> : null}

      {r.pies?.length ? (
        <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
          {r.pies.map((p) => (
            <DonutCard key={p.title} title={p.title} data={p.data} money={p.format === "money"} />
          ))}
        </div>
      ) : null}

      {r.breakdowns?.length ? (
        <div className={cn("grid gap-4", r.breakdowns.length > 1 && "lg:grid-cols-2")}>
          {r.breakdowns.map((b) => (
            <BarList key={b.title} title={b.title} rows={b.rows} labelKey={b.columns[0].key} valueKey={b.columns[1].key} extraKey={b.columns[2]?.key} extraLabel={b.columns[2]?.label} />
          ))}
        </div>
      ) : null}

      <DataTable r={r} />
    </div>
  );
}

function TrendChart({ series }: { series: NonNullable<Report["series"]> }) {
  const [first, ...rest] = series.keys;
  const money = first.format === "money";
  return (
    <Panel title={series.title} icon={TrendingUp}>
      <div className="h-72 w-full px-2 pb-3 pt-4">
        <ResponsiveContainer width="100%" height="100%">
          <ComposedChart data={series.data} margin={{ left: 4, right: 12, top: 4, bottom: 0 }}>
            <defs>
              <linearGradient id="rp-area" x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor="#E84A27" stopOpacity={0.35} />
                <stop offset="100%" stopColor="#E84A27" stopOpacity={0.02} />
              </linearGradient>
            </defs>
            <CartesianGrid strokeDasharray="4 4" vertical={false} stroke="hsl(var(--border))" />
            <XAxis dataKey="date" tick={{ fontSize: 11, fill: "hsl(var(--muted-foreground))" }} tickLine={false} axisLine={false} tickFormatter={(d: string) => (d.length === 7 ? d : d.slice(5))} minTickGap={18} />
            <YAxis yAxisId="a" tick={{ fontSize: 11, fill: "hsl(var(--muted-foreground))" }} tickLine={false} axisLine={false} width={52} tickFormatter={(v: number) => short(v, money)} />
            {rest.length ? <YAxis yAxisId="b" orientation="right" tick={{ fontSize: 11, fill: "hsl(var(--muted-foreground))" }} tickLine={false} axisLine={false} width={40} tickFormatter={(v: number) => short(v)} /> : null}
            <Tooltip
              contentStyle={{ borderRadius: 12, border: "1px solid hsl(var(--border))", boxShadow: "0 10px 30px -12px rgba(11,31,58,.35)", fontSize: 12 }}
              formatter={(v: number, name: string) => {
                const k = series.keys.find((x) => x.label === name);
                return [fmtValue(v, k?.format), name];
              }}
            />
            <Legend iconType="circle" wrapperStyle={{ fontSize: 12, paddingTop: 6 }} />
            <Area yAxisId="a" dataKey={first.key} name={first.label} type="monotone" stroke="#E84A27" strokeWidth={2.5} fill="url(#rp-area)" dot={false} activeDot={{ r: 4 }} />
            {rest.map((k, i) => (
              <Line
                key={k.key}
                yAxisId={k.format === first.format ? "a" : "b"}
                dataKey={k.key}
                name={k.label}
                type="monotone"
                stroke={["#0B1F3A", "#2E5A8C", "#F6B26B"][i % 3]}
                strokeWidth={2}
                strokeDasharray={i ? "5 4" : undefined}
                dot={false}
              />
            ))}
          </ComposedChart>
        </ResponsiveContainer>
      </div>
    </Panel>
  );
}

function DonutCard({ title, data, money }: { title: string; data: { name: string; value: number }[]; money?: boolean }) {
  const total = data.reduce((t, d) => t + d.value, 0);
  return (
    <Panel title={title} icon={PieIcon}>
      {!total ? (
        <p className="px-4 py-10 text-center text-sm text-muted-foreground">No data for these filters.</p>
      ) : (
        <div className="flex flex-col items-center gap-4 p-4">
          <div className="relative h-44 w-44 shrink-0">
            <ResponsiveContainer width="100%" height="100%">
              <PieChart>
                <Pie data={data} dataKey="value" nameKey="name" innerRadius="62%" outerRadius="98%" paddingAngle={data.length > 1 ? 2 : 0} stroke="none" startAngle={90} endAngle={-270}>
                  {data.map((d, i) => (
                    <Cell key={d.name} fill={BRAND_CHART[i % BRAND_CHART.length]} />
                  ))}
                </Pie>
                <Tooltip
                  contentStyle={{ borderRadius: 12, fontSize: 12 }}
                  formatter={(v: number, name: string) => [`${fmtValue(v, money ? "money" : undefined)} · ${Math.round((100 * v) / total)}%`, name]}
                />
              </PieChart>
            </ResponsiveContainer>
            <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center">
              <span className="text-lg font-extrabold tabular-nums text-brand-navy dark:text-white">{short(total, money)}</span>
              <span className="text-[10px] uppercase tracking-wide text-muted-foreground">total</span>
            </div>
          </div>
          <ul className="w-full min-w-0 space-y-1.5">
            {data.map((d, i) => (
              <li key={d.name} className="flex items-center gap-2 text-sm">
                <span className="h-2.5 w-2.5 shrink-0 rounded-full" style={{ background: BRAND_CHART[i % BRAND_CHART.length] }} />
                <span className="min-w-0 flex-1 truncate" title={d.name}>
                  {d.name}
                </span>
                <span className="shrink-0 tabular-nums text-muted-foreground">{fmtValue(d.value, money ? "money" : undefined)}</span>
                <span className="w-10 shrink-0 text-right text-xs font-semibold tabular-nums text-brand-orange">{Math.round((100 * d.value) / total)}%</span>
              </li>
            ))}
          </ul>
        </div>
      )}
    </Panel>
  );
}

function PieIcon({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" className={className}>
      <path d="M21 12c.552 0 1.005-.449.95-.998a10 10 0 0 0-8.953-8.951c-.55-.055-.998.398-.998.95v8a1 1 0 0 0 1 1z" />
      <path d="M21.21 15.89A10 10 0 1 1 8 2.83" />
    </svg>
  );
}

function BarList({ title, rows, labelKey, valueKey, extraKey, extraLabel }: { title: string; rows: Record<string, unknown>[]; labelKey: string; valueKey: string; extraKey?: string; extraLabel?: string }) {
  const max = Math.max(1, ...rows.map((r) => Number(r[valueKey] ?? 0)));
  return (
    <Panel title={title} icon={BarChart3}>
      {!rows.length ? (
        <p className="px-4 py-8 text-center text-sm text-muted-foreground">No data for these filters.</p>
      ) : (
        <ul className="max-h-80 space-y-2 overflow-y-auto p-4">
          {rows.map((r, i) => {
            const v = Number(r[valueKey] ?? 0);
            return (
              <li key={i} className="space-y-1">
                <div className="flex items-center gap-2 text-sm">
                  <span className="min-w-0 flex-1 truncate font-medium" title={String(r[labelKey] ?? "")}>
                    {String(r[labelKey] ?? "—")}
                  </span>
                  <span className="shrink-0 tabular-nums">{v.toLocaleString("en-US")}</span>
                  {extraKey ? (
                    <span className="w-24 shrink-0 text-right text-xs text-muted-foreground">
                      {Number(r[extraKey] ?? 0).toLocaleString("en-US")} {extraLabel?.toLowerCase()}
                    </span>
                  ) : null}
                </div>
                <div className="h-1.5 overflow-hidden rounded-full bg-muted">
                  <div className="h-full rounded-full bg-brand-orange" style={{ width: `${(100 * v) / max}%` }} />
                </div>
              </li>
            );
          })}
        </ul>
      )}
    </Panel>
  );
}

const MONEY_KEYS = /revenue|^sales$|earned|commission|withdrawn|pending_withdrawal|amount/;
function cell(key: string, v: unknown) {
  if (v == null || v === "") return "—";
  if (typeof v === "number") {
    if (MONEY_KEYS.test(key)) return fmtValue(v, "money");
    if (/rate$|_rate|progress/.test(key)) return `${v}%`;
    return v.toLocaleString("en-US");
  }
  return String(v);
}
const STATUS_TONE: Record<string, string> = {
  paid: "bg-emerald-50 text-emerald-700 dark:bg-emerald-950/40 dark:text-emerald-300",
  completed: "bg-emerald-50 text-emerald-700 dark:bg-emerald-950/40 dark:text-emerald-300",
  published: "bg-emerald-50 text-emerald-700 dark:bg-emerald-950/40 dark:text-emerald-300",
  pending: "bg-amber-50 text-amber-700 dark:bg-amber-950/40 dark:text-amber-300",
  refunded: "bg-brand-navy/10 text-brand-navy dark:bg-white/10 dark:text-white",
  failed: "bg-rose-50 text-rose-700 dark:bg-rose-950/40 dark:text-rose-300",
  cancelled: "bg-rose-50 text-rose-700 dark:bg-rose-950/40 dark:text-rose-300",
  draft: "bg-muted text-muted-foreground",
};

/**
 * The report's main table WITHOUT a sideways scroll: the order id is left to the CSV, the e-mail goes under
 * the name, long names are cut, headers wrap. On a phone every row is a small card.
 */
function DataTable({ r }: { r: Report }) {
  const [shown, setShown] = useState(25);
  const cols = useMemo(() => {
    const hasEmail = r.table.columns.some((c) => c.key === "email");
    return r.table.columns.filter((c) => c.key !== "id" && !(hasEmail && c.key === "email"));
  }, [r.table.columns]);
  const personKey = cols.find((c) => c.key === "customer" || c.key === "name")?.key;
  const rows = r.table.rows.slice(0, shown);
  const render = (row: Record<string, unknown>, key: string) => {
    const v = row[key];
    if (key === "status" && typeof v === "string") {
      return <span className={cn("rounded-full px-2 py-0.5 text-[11px] font-semibold capitalize", STATUS_TONE[v.toLowerCase()] ?? "bg-muted")}>{v}</span>;
    }
    if (key === personKey) {
      return (
        <span className="block min-w-0">
          <span className="block truncate font-medium">{cell(key, v)}</span>
          {row.email ? <span className="block truncate text-[11px] text-muted-foreground">{String(row.email)}</span> : null}
        </span>
      );
    }
    return cell(key, v);
  };
  return (
    <Panel
      title={r.table.title}
      icon={BarChart3}
      action={<span className="rounded-full bg-muted px-2.5 py-0.5 text-xs font-medium text-muted-foreground">{r.table.total.toLocaleString()} rows</span>}
    >
      {!rows.length ? (
        <p className="px-4 py-10 text-center text-sm text-muted-foreground">No data for these filters.</p>
      ) : (
        <>
          {/* desktop */}
          <div className="hidden md:block">
            <table className="w-full table-auto text-[13px]">
              <thead className="bg-brand-navy/[0.04] text-left text-[11px] uppercase tracking-wide text-muted-foreground dark:bg-white/5">
                <tr>
                  {cols.map((c, k) => (
                    <th key={c.key} className={cn("px-3 py-2.5 align-bottom font-semibold", k === 0 && c.key !== "date" ? "w-[28%]" : "")}>
                      {c.label}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody className="divide-y">
                {rows.map((row, i) => (
                  <tr key={String(row.id ?? i)} className="transition hover:bg-brand-orange/[0.04]">
                    {cols.map((c, k) => (
                      <td key={c.key} className={cn("px-3 py-2.5", k === 0 && c.key !== "date" ? "max-w-0" : k === 0 ? "whitespace-nowrap tabular-nums" : "tabular-nums")}>
                        {k === 0 ? (
                          <span className="block truncate font-medium text-brand-navy dark:text-white" title={String(row[c.key] ?? "")}>
                            {render(row, c.key)}
                          </span>
                        ) : (
                          render(row, c.key)
                        )}
                      </td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          {/* phone */}
          <ul className="divide-y md:hidden">
            {rows.map((row, i) => (
              <li key={String(row.id ?? i)} className="space-y-1.5 px-4 py-3">
                <p className="truncate font-semibold text-brand-navy dark:text-white">{cell(cols[0].key, row[cols[0].key])}</p>
                <dl className="grid grid-cols-1 gap-y-1 text-xs">
                  {cols.slice(1).map((c) => (
                    <div key={c.key} className="flex min-w-0 justify-between gap-2">
                      <dt className="truncate text-muted-foreground">{c.label}</dt>
                      <dd className="min-w-0 truncate text-right font-medium">{render(row, c.key)}</dd>
                    </div>
                  ))}
                </dl>
              </li>
            ))}
          </ul>
          {r.table.rows.length > shown ? (
            <div className="border-t p-2.5 text-center">
              <Button size="sm" variant="ghost" className="text-brand-orange hover:text-brand-orange" onClick={() => setShown((x) => x + 50)}>
                Show more ({(r.table.rows.length - shown).toLocaleString()} left) — or download the Excel file
              </Button>
            </div>
          ) : null}
        </>
      )}
    </Panel>
  );
}
