"use client";

import { useEffect, useState } from "react";
import { keepPreviousData, useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { CalendarClock, Loader2, Pencil, Plus, Search, ShieldCheck, TicketPercent, Trash2, X } from "lucide-react";
import { toast } from "sonner";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Skeleton } from "@/components/ui/skeleton";
import { Switch } from "@/components/ui/switch";
import { Textarea } from "@/components/ui/textarea";
import { PaginationBar } from "@/components/ui/pagination-bar";
import { couponsApi, type Coupon, type CouponInput, type CouponScope } from "@/services/api/orders";
import { coursesApi } from "@/services/api/courses";
import { useAuthStore } from "@/store/auth-store";
import { isAdminUser } from "@/lib/auth-routing";
import { cn, getApiErrorMessage } from "@/lib/utils";

const SCOPE_LABEL: Record<CouponScope, string> = { all: "Courses & books", courses: "Courses", books: "Books" };

const usd = (cents: number) => new Intl.NumberFormat("en-US", { style: "currency", currency: "USD" }).format(cents / 100);

function discountLabel(c: Coupon) {
  return c.discount_type === "fixed" ? usd(c.discount_amount ?? 0) : `${c.discount_percent ?? 0}%`;
}

function stateOf(c: Coupon): { label: string; cls: string } {
  if (!c.is_active) return { label: "Off", cls: "bg-muted text-muted-foreground" };
  if (c.expired) return { label: "Expired", cls: "bg-destructive/10 text-destructive" };
  if (c.used_up) return { label: "Used up", cls: "bg-warning-soft text-warning" };
  if (c.not_started) return { label: "Scheduled", cls: "bg-brand/10 text-brand" };
  return { label: "Active", cls: "bg-success-soft text-success" };
}

/** "For" column: the scope, narrowed by the course lists. */
function forLabel(c: Coupon) {
  if (c.applies_to === "books") return SCOPE_LABEL.books;
  const parts: string[] = [];
  if (c.included_courses.length) {
    parts.push(c.included_courses.length === 1 ? c.included_courses[0].title : `${c.included_courses.length} chosen courses`);
    if (c.applies_to === "all") parts.push("books");
  } else parts.push(SCOPE_LABEL[c.applies_to]);
  const main = parts.join(" & ");
  return c.excluded_courses.length ? `${main} · except ${c.excluded_courses.length}` : main;
}

/** The extra rules in a few words (shown under the code). */
function rulesLabel(c: Coupon) {
  const r: string[] = [];
  if (c.usage_limit_per_user != null) r.push(`${c.usage_limit_per_user}× per learner`);
  if (c.min_amount != null) r.push(`from ${usd(c.min_amount)}`);
  if (c.exclude_sale_items) r.push("not on sale courses");
  if (c.allowed_emails.length) r.push(c.allowed_emails.length === 1 ? "1 learner only" : `${c.allowed_emails.length} learners only`);
  if (c.not_started && c.starts_at) r.push(`starts ${new Date(c.starts_at).toLocaleDateString("en-GB")}`);
  return r.join(" · ");
}

/** A11 (Phase 2 test): admins create and manage coupons for courses and books. A16: WooCommerce-like rules. */
export default function CouponsPage() {
  const user = useAuthStore((s) => s.user);
  const qc = useQueryClient();
  const [search, setSearch] = useState("");
  const [q, setQ] = useState("");
  const [status, setStatus] = useState<"all" | "active" | "inactive">("all");
  const [page, setPage] = useState(1);
  const [editing, setEditing] = useState<Coupon | "new" | null>(null);

  useEffect(() => {
    const t = setTimeout(() => {
      setQ(search.trim());
      setPage(1);
    }, 300);
    return () => clearTimeout(t);
  }, [search]);

  const list = useQuery({
    queryKey: ["admin-coupons", q, status, page],
    queryFn: () => couponsApi.list({ q, status, page }).then((r) => r.data),
    placeholderData: keepPreviousData,
    enabled: !!user && isAdminUser(user),
  });
  const remove = useMutation({
    mutationFn: (c: Coupon) => couponsApi.remove(c.id),
    onSuccess: () => {
      toast.success("Coupon deleted");
      qc.invalidateQueries({ queryKey: ["admin-coupons"] });
    },
    onError: (e) => toast.error(getApiErrorMessage(e, "Could not delete the coupon")),
  });

  if (user && !isAdminUser(user)) return <p className="p-6 text-muted-foreground">Only administrators can manage coupons.</p>;
  const data = list.data;

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="flex items-center gap-2 text-2xl font-bold tracking-tight">
            <TicketPercent className="h-7 w-7 text-brand" /> Coupons
          </h1>
          <p className="mt-1 text-muted-foreground">Discount codes for courses and books. Students type them at checkout; you can also give one on an order.</p>
        </div>
        <Button onClick={() => setEditing("new")}>
          <Plus className="h-4 w-4" /> New coupon
        </Button>
      </div>

      <div className="overflow-hidden rounded-2xl border bg-card shadow-sm">
        <div className="flex flex-wrap items-center gap-2 border-b p-3 sm:p-4">
          <div className="relative min-w-[200px] flex-1">
            <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
            <Input value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Search a code…" className="h-10 rounded-xl pl-9" />
          </div>
          <Select
            value={status}
            onValueChange={(v) => {
              setStatus(v as typeof status);
              setPage(1);
            }}
          >
            <SelectTrigger className="h-10 w-[170px] rounded-xl">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">All coupons</SelectItem>
              <SelectItem value="active">Active</SelectItem>
              <SelectItem value="inactive">Off or expired</SelectItem>
            </SelectContent>
          </Select>
        </div>
        {list.isLoading ? (
          <div className="space-y-2 p-4">
            {[1, 2, 3, 4].map((i) => (
              <Skeleton key={i} className="h-12 rounded-xl" />
            ))}
          </div>
        ) : !data?.data.length ? (
          <p className="py-14 text-center text-sm text-muted-foreground">{q ? "No coupon matches." : "No coupons yet — create the first one."}</p>
        ) : (
          <>
            <div className="hidden grid-cols-[minmax(0,1.3fr)_90px_minmax(0,1fr)_100px_110px_90px_80px] gap-4 border-b bg-muted/50 px-5 py-2.5 text-[11px] font-bold uppercase tracking-[0.08em] text-muted-foreground md:grid">
              <span>Code</span>
              <span>Discount</span>
              <span>For</span>
              <span>Used</span>
              <span>Expires</span>
              <span>Status</span>
              <span className="sr-only">Actions</span>
            </div>
            <ul className={cn("divide-y", list.isFetching && "opacity-70")}>
              {data.data.map((c) => {
                const st = stateOf(c);
                const rules = rulesLabel(c);
                return (
                  <li
                    key={c.id}
                    className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-x-4 gap-y-1 px-4 py-3 sm:px-5 md:grid-cols-[minmax(0,1.3fr)_90px_minmax(0,1fr)_100px_110px_90px_80px]"
                  >
                    <div className="min-w-0">
                      <p className="truncate font-mono text-[14px] font-semibold" title={c.code}>
                        {c.code}
                      </p>
                      {rules ? (
                        <p className="truncate text-[11.5px] text-muted-foreground" title={rules}>
                          {rules}
                        </p>
                      ) : null}
                    </div>
                    <p className="text-right font-bold md:text-left">{discountLabel(c)}</p>
                    <p className="truncate text-[13px] text-muted-foreground" title={forLabel(c)}>
                      {forLabel(c)}
                    </p>
                    <p className="text-right text-[13px] tabular-nums md:text-left">
                      {c.usage_count.toLocaleString()}
                      {c.usage_limit != null ? <span className="text-muted-foreground"> / {c.usage_limit.toLocaleString()}</span> : null}
                    </p>
                    <p className="text-[13px] text-muted-foreground">{c.expires_at ? new Date(c.expires_at).toLocaleDateString("en-GB") : "Never"}</p>
                    <Badge className={cn("w-fit justify-self-end rounded-full border-0 md:justify-self-start", st.cls)}>{st.label}</Badge>
                    <div className="col-span-2 flex justify-end gap-1 md:col-span-1">
                      <Button size="icon" variant="ghost" className="h-8 w-8" aria-label={`Edit ${c.code}`} onClick={() => setEditing(c)}>
                        <Pencil className="h-4 w-4" />
                      </Button>
                      <Button
                        size="icon"
                        variant="ghost"
                        className="h-8 w-8 text-destructive hover:text-destructive"
                        aria-label={`Delete ${c.code}`}
                        disabled={remove.isPending}
                        onClick={() => window.confirm(`Delete the coupon ${c.code}? Orders that used it keep it.`) && remove.mutate(c)}
                      >
                        <Trash2 className="h-4 w-4" />
                      </Button>
                    </div>
                  </li>
                );
              })}
            </ul>
            <PaginationBar className="border-t p-3 sm:px-5" page={data.page} pageSize={12} total={data.total} onPage={setPage} noun="coupons" />
          </>
        )}
      </div>
      {editing ? <CouponDialog coupon={editing === "new" ? null : editing} onClose={() => setEditing(null)} /> : null}
    </div>
  );
}

type PickedCourse = { id: string; title: string };

/** Chosen courses as chips + a search to add published courses. */
function CoursePicker({
  id,
  label,
  hint,
  value,
  onChange,
  taken,
}: {
  id: string;
  label: string;
  hint: string;
  value: PickedCourse[];
  onChange: (v: PickedCourse[]) => void;
  /** courses already in the other list (cannot be in both) */
  taken: PickedCourse[];
}) {
  const [q, setQ] = useState("");
  const [term, setTerm] = useState("");
  useEffect(() => {
    const t = setTimeout(() => setTerm(q.trim()), 250);
    return () => clearTimeout(t);
  }, [q]);
  const search = useQuery({
    queryKey: ["coupon-course-search", term],
    queryFn: () => coursesApi.list(1, 20, false, { q: term, status: "published" }).then((r) => r.data.data ?? []),
    enabled: term.length >= 2,
  });
  return (
    <div className="space-y-1.5">
      <Label htmlFor={id}>{label}</Label>
      {value.length ? (
        <ul className="flex flex-wrap gap-1.5">
          {value.map((c) => (
            <li key={c.id} className="inline-flex max-w-full items-center gap-1 rounded-full border bg-muted/60 py-0.5 pl-2.5 pr-1 text-[12.5px]">
              <span className="truncate">{c.title}</span>
              <button
                type="button"
                className="rounded-full p-0.5 text-muted-foreground hover:bg-background hover:text-foreground"
                aria-label={`Remove ${c.title}`}
                onClick={() => onChange(value.filter((x) => x.id !== c.id))}
              >
                <X className="h-3.5 w-3.5" />
              </button>
            </li>
          ))}
        </ul>
      ) : null}
      <div className="relative">
        <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
        <Input id={id} className="h-9 pl-9" value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search a course to add…" />
      </div>
      {term.length >= 2 ? (
        <div className="max-h-40 overflow-y-auto rounded-lg border">
          {search.isLoading ? (
            <p className="px-3 py-2 text-xs text-muted-foreground">Searching…</p>
          ) : !(search.data ?? []).length ? (
            <p className="px-3 py-2 text-xs text-muted-foreground">No published course matches.</p>
          ) : (
            (search.data ?? []).map((c) => {
              const added = value.some((x) => x.id === c.id);
              const other = taken.some((x) => x.id === c.id);
              return (
                <button
                  key={c.id}
                  type="button"
                  disabled={added || other}
                  onClick={() => {
                    onChange([...value, { id: c.id, title: c.title }]);
                    setQ("");
                  }}
                  className="flex w-full items-center justify-between gap-2 border-b px-3 py-2 text-left text-sm last:border-0 hover:bg-muted/60 disabled:opacity-50"
                >
                  <span className="min-w-0 truncate">{c.title}</span>
                  <span className="shrink-0 text-xs text-muted-foreground">{added ? "Added" : other ? "In the other list" : "Add"}</span>
                </button>
              );
            })
          )}
        </div>
      ) : null}
      <p className="text-xs text-muted-foreground">{hint}</p>
    </div>
  );
}

function Section({ icon: Icon, title, children }: { icon: typeof Search; title: string; children: React.ReactNode }) {
  return (
    <fieldset className="space-y-3 rounded-xl border p-3.5">
      <legend className="flex items-center gap-1.5 px-1 text-[13px] font-semibold">
        <Icon className="h-4 w-4 text-brand" /> {title}
      </legend>
      {children}
    </fieldset>
  );
}

function CouponDialog({ coupon, onClose }: { coupon: Coupon | null; onClose: () => void }) {
  const qc = useQueryClient();
  const [code, setCode] = useState(coupon?.code ?? "");
  const [type, setType] = useState<"percent" | "fixed">(coupon?.discount_type ?? "percent");
  const [value, setValue] = useState(
    coupon ? (coupon.discount_type === "fixed" ? String((coupon.discount_amount ?? 0) / 100) : String(coupon.discount_percent ?? "")) : ""
  );
  const [scope, setScope] = useState<CouponScope>(coupon?.applies_to ?? "all");
  const [starts, setStarts] = useState(coupon?.starts_at ? coupon.starts_at.slice(0, 10) : "");
  const [expires, setExpires] = useState(coupon?.expires_at ? coupon.expires_at.slice(0, 10) : "");
  const [limit, setLimit] = useState(coupon?.usage_limit != null ? String(coupon.usage_limit) : "");
  const [perUser, setPerUser] = useState(coupon?.usage_limit_per_user != null ? String(coupon.usage_limit_per_user) : "");
  const [active, setActive] = useState(coupon?.is_active ?? true);
  const [included, setIncluded] = useState<PickedCourse[]>(coupon?.included_courses ?? []);
  const [excluded, setExcluded] = useState<PickedCourse[]>(coupon?.excluded_courses ?? []);
  const [excludeSale, setExcludeSale] = useState(coupon?.exclude_sale_items ?? false);
  const [minAmount, setMinAmount] = useState(coupon?.min_amount != null ? String(coupon.min_amount / 100) : "");
  const [emails, setEmails] = useState((coupon?.allowed_emails ?? []).join("\n"));
  const forCourses = scope !== "books";
  const datesWrong = !!(starts && expires && starts > expires);

  const save = useMutation({
    mutationFn: () => {
      const num = Number(value);
      const data: CouponInput = {
        code: code.trim(),
        discount_type: type,
        value: type === "fixed" ? Math.round(num * 100) : num,
        applies_to: scope,
        expires_at: expires || null,
        usage_limit: limit.trim() ? Number(limit) : null,
        is_active: active,
        included_course_ids: forCourses ? included.map((c) => c.id) : [],
        excluded_course_ids: forCourses ? excluded.map((c) => c.id) : [],
        usage_limit_per_user: perUser.trim() ? Number(perUser) : null,
        starts_at: starts || null,
        min_amount: minAmount.trim() && Number(minAmount) > 0 ? Math.round(Number(minAmount) * 100) : null,
        exclude_sale_items: forCourses ? excludeSale : false,
        allowed_emails: emails
          .split(/[\s,;]+/)
          .map((e) => e.trim())
          .filter(Boolean),
      };
      return coupon ? couponsApi.update(coupon.id, data) : couponsApi.create(data);
    },
    onSuccess: () => {
      toast.success(coupon ? "Coupon saved" : "Coupon created");
      qc.invalidateQueries({ queryKey: ["admin-coupons"] });
      onClose();
    },
    onError: (e) => toast.error(getApiErrorMessage(e, "Could not save the coupon")),
  });

  return (
    <Dialog open onOpenChange={(v) => !v && !save.isPending && onClose()}>
      <DialogContent className="max-h-[92dvh] max-w-lg overflow-y-auto">
        <DialogHeader>
          <DialogTitle>{coupon ? `Edit ${coupon.code}` : "New coupon"}</DialogTitle>
          <DialogDescription>
            {coupon ? `Used ${coupon.usage_count} time${coupon.usage_count === 1 ? "" : "s"}.` : "Students type the code at checkout."} Every rule
            below is optional.
          </DialogDescription>
        </DialogHeader>
        <form
          className="space-y-4"
          onSubmit={(e) => {
            e.preventDefault();
            if (!save.isPending && !datesWrong) save.mutate();
          }}
        >
          <div className="space-y-1.5">
            <Label htmlFor="cp-code">Code</Label>
            <Input id="cp-code" value={code} onChange={(e) => setCode(e.target.value.replace(/\s+/g, ""))} placeholder="e.g. RAMADAN50" maxLength={60} className="font-mono" />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-1.5">
              <Label>Discount</Label>
              <Select value={type} onValueChange={(v) => setType(v as "percent" | "fixed")}>
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="percent">Percentage (%)</SelectItem>
                  <SelectItem value="fixed">Amount ($)</SelectItem>
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="cp-value">{type === "percent" ? "Percent off" : "Dollars off"}</Label>
              <Input
                id="cp-value"
                type="number"
                inputMode="decimal"
                min={type === "percent" ? 1 : 0.01}
                max={type === "percent" ? 100 : undefined}
                step={type === "percent" ? 1 : 0.01}
                value={value}
                onChange={(e) => setValue(e.target.value)}
                placeholder={type === "percent" ? "100 = free" : "5.00"}
              />
            </div>
          </div>

          <Section icon={TicketPercent} title="Where it works">
            <div className="space-y-1.5">
              <Label>Works for</Label>
              <Select value={scope} onValueChange={(v) => setScope(v as CouponScope)}>
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">Courses and books</SelectItem>
                  <SelectItem value="courses">Courses only</SelectItem>
                  <SelectItem value="books">Books only</SelectItem>
                </SelectContent>
              </Select>
            </div>
            {forCourses ? (
              <>
                <CoursePicker
                  id="cp-include"
                  label="Only these courses"
                  hint="Empty = every course. When you choose courses, the coupon works only on them."
                  value={included}
                  onChange={setIncluded}
                  taken={excluded}
                />
                <CoursePicker
                  id="cp-exclude"
                  label="Never on these courses"
                  hint="The coupon is refused on these courses."
                  value={excluded}
                  onChange={setExcluded}
                  taken={included}
                />
                <label className="flex items-center justify-between gap-3 rounded-lg border px-3 py-2.5 text-sm">
                  <span>
                    <span className="font-medium">Not on courses already on sale</span>
                    <span className="block text-xs text-muted-foreground">Refused when the course has a sale price.</span>
                  </span>
                  <Switch checked={excludeSale} onCheckedChange={setExcludeSale} />
                </label>
              </>
            ) : null}
            <div className="space-y-1.5">
              <Label htmlFor="cp-min">Minimum price (optional)</Label>
              <Input id="cp-min" type="number" min={0} step={0.01} inputMode="decimal" value={minAmount} onChange={(e) => setMinAmount(e.target.value)} placeholder="Any price" />
              <p className="text-xs text-muted-foreground">The course or book must cost at least this much (USD).</p>
            </div>
          </Section>

          <Section icon={CalendarClock} title="Dates and limits">
            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1.5">
                <Label htmlFor="cp-start">Starts (optional)</Label>
                <Input id="cp-start" type="date" value={starts} onChange={(e) => setStarts(e.target.value)} />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="cp-exp">Expires (optional)</Label>
                <Input id="cp-exp" type="date" value={expires} onChange={(e) => setExpires(e.target.value)} />
              </div>
            </div>
            {datesWrong ? <p className="text-xs text-destructive">The start date must be before the expiry date.</p> : null}
            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1.5">
                <Label htmlFor="cp-limit">Max uses in total</Label>
                <Input id="cp-limit" type="number" min={1} value={limit} onChange={(e) => setLimit(e.target.value)} placeholder="No limit" />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="cp-per-user">Uses per learner</Label>
                <Input id="cp-per-user" type="number" min={1} max={1000} value={perUser} onChange={(e) => setPerUser(e.target.value)} placeholder="No limit" />
              </div>
            </div>
            <p className="text-xs text-muted-foreground">
              A use counts when the order is paid. An order still waiting for payment for another item also counts, so the same learner cannot
              stack it.
            </p>
          </Section>

          <Section icon={ShieldCheck} title="Who can use it">
            <div className="space-y-1.5">
              <Label htmlFor="cp-emails">Only these learners (e-mails, optional)</Label>
              <Textarea
                id="cp-emails"
                rows={3}
                value={emails}
                onChange={(e) => setEmails(e.target.value)}
                placeholder={"one e-mail per line, e.g.\nlearner@example.com"}
                className="font-mono text-xs"
              />
              <p className="text-xs text-muted-foreground">Empty = every signed-in learner. Use it for a scholarship or a personal discount.</p>
            </div>
          </Section>

          <label className="flex items-center justify-between gap-3 rounded-lg border px-3 py-2.5 text-sm">
            <span>
              <span className="font-medium">Active</span>
              <span className="block text-xs text-muted-foreground">Off = students cannot use it.</span>
            </span>
            <Switch checked={active} onCheckedChange={setActive} />
          </label>
          <div className="flex justify-end gap-2">
            <Button type="button" variant="ghost" onClick={onClose} disabled={save.isPending}>
              Cancel
            </Button>
            <Button type="submit" disabled={!code.trim() || !value || datesWrong || save.isPending}>
              {save.isPending ? <Loader2 className="h-4 w-4 animate-spin" /> : null}
              {coupon ? "Save" : "Create coupon"}
            </Button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  );
}
