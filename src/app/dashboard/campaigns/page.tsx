"use client";

import { useEffect, useMemo, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { BadgePercent, CalendarRange, Loader2, Megaphone, Pencil, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Skeleton } from "@/components/ui/skeleton";
import { Switch } from "@/components/ui/switch";
import { Textarea } from "@/components/ui/textarea";
import { SiteImageUploadButton } from "@/components/dashboard/site-image-upload-button";
import { financeApi, type Campaign, type PopupStyle, type PublicCampaign, type SliderStyle } from "@/services/api/finance";
import { CampaignPopupBody, CampaignSlide } from "@/components/landing/campaign-banners";
import { coursesApi } from "@/services/api/courses";
import { useAuthStore } from "@/store/auth-store";
import { userCan } from "@/lib/auth-routing";
import { decodeHtmlEntities } from "@/lib/html-entities";
import { cn, getApiErrorMessage } from "@/lib/utils";
import { offBadge, offText } from "@/lib/campaign-label";
import { PageTitle, CreateButton } from "@/components/dashboard/page-header";

/** A20: designs for the home page slide and the pop-up */
const SLIDER_STYLES: { id: SliderStyle; label: string; hint: string }[] = [
  // the stored id stays "gradient" (saved campaigns use it); the banner itself is now solid navy
  { id: "gradient", label: "Navy", hint: "Solid navy banner" },
  { id: "light", label: "Light", hint: "Soft cream banner, orange button" },
  { id: "image", label: "Big image", hint: "Your image fills the banner (needs an image)" },
  { id: "strip", label: "Thin strip", hint: "One orange line at the top" },
];
const POPUP_STYLES: { id: PopupStyle; label: string; hint: string }[] = [
  { id: "classic", label: "Classic", hint: "Image on top, text below" },
  { id: "split", label: "Side by side", hint: "Image left, text right" },
  { id: "dark", label: "Dark", hint: "Navy card with a big %" },
  { id: "coupon", label: "Coupon", hint: "Looks like a cut-out coupon" },
];

function previewOf(c: Partial<Campaign>): PublicCampaign {
  const books = c.applies_to === "books";
  return {
    id: c.id ?? "preview",
    title: c.title || "Campaign",
    percent_off: c.percent_off ?? 0,
    discount_type: c.discount_type ?? "percent",
    discount_amount: c.discount_amount == null ? null : Number(c.discount_amount),
    applies_to: c.applies_to ?? "all",
    ends_at: c.ends_at ?? new Date(Date.now() + 3 * 86_400_000).toISOString(),
    show_slider: true,
    show_popup: true,
    headline: c.headline || c.title || "Your headline",
    message: c.message ?? null,
    image_url: c.image_url ?? null,
    cta_label: c.cta_label || (books ? "See the books" : "Browse courses"),
    cta_link: "#",
    slider_style: c.slider_style ?? "gradient",
    popup_style: c.popup_style ?? "classic",
  };
}

function StylePicker<T extends string>({ value, options, onChange }: { value: T; options: { id: T; label: string; hint: string }[]; onChange: (v: T) => void }) {
  return (
    <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
      {options.map((o) => (
        <button
          key={o.id}
          type="button"
          onClick={() => onChange(o.id)}
          className={cn(
            "rounded-lg border px-2.5 py-2 text-left transition",
            value === o.id ? "border-primary bg-primary/5 ring-1 ring-primary" : "hover:bg-muted"
          )}
        >
          <span className="block text-sm font-semibold">{o.label}</span>
          <span className="block text-[11px] leading-snug text-muted-foreground">{o.hint}</span>
        </button>
      ))}
    </div>
  );
}

const STATE: Record<Campaign["state"], { label: string; tone: string }> = {
  running: { label: "Running now", tone: "bg-success-soft text-success" },
  scheduled: { label: "Scheduled", tone: "bg-primary/10 text-primary" },
  ended: { label: "Ended", tone: "bg-muted text-muted-foreground" },
  off: { label: "Off", tone: "bg-muted text-muted-foreground" },
};

const fmt = (iso: string) =>
  new Date(iso).toLocaleString("en-GB", { timeZone: "Africa/Mogadishu", day: "numeric", month: "short", year: "numeric", hour: "2-digit", minute: "2-digit" });

/** A18: global discount campaigns — scheduled % off, plus the homepage slide and pop-up. */
export default function CampaignsPage() {
  const user = useAuthStore((s) => s.user);
  const admin = userCan(user, "discounts");
  const qc = useQueryClient();
  const [editing, setEditing] = useState<Partial<Campaign> | null>(null);
  const { data, isLoading } = useQuery({
    queryKey: ["admin-campaigns"],
    queryFn: () => financeApi.campaigns().then((r) => r.data.data),
    enabled: admin,
  });
  const del = useMutation({
    mutationFn: (id: string) => financeApi.deleteCampaign(id),
    onSuccess: () => {
      toast.success("Campaign deleted");
      qc.invalidateQueries({ queryKey: ["admin-campaigns"] });
    },
  });
  const toggle = useMutation({
    mutationFn: (c: Campaign) => financeApi.updateCampaign(c.id, { is_active: !c.is_active }),
    onSuccess: () => qc.invalidateQueries({ queryKey: ["admin-campaigns"] }),
    onError: (e) => toast.error(getApiErrorMessage(e, "Could not save")),
  });
  if (user && !admin) return <p className="py-16 text-center text-muted-foreground">Admins only.</p>;

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <PageTitle icon={BadgePercent}>Campaigns &amp; discounts</PageTitle>
          <p className="mt-1 max-w-3xl text-muted-foreground">
            A campaign lowers prices on its own between two dates (every course, some courses, or books) and can show a slide and a pop-up on the home page.
            Use 0 % for an announcement only. Coupons still work on top unless a coupon refuses sale items.
          </p>
        </div>
        <CreateButton
          onClick={() => {
            const start = new Date();
            const end = new Date(Date.now() + 7 * 86_400_000);
            setEditing({ title: "", percent_off: 20, applies_to: "all", course_ids: [], starts_at: start.toISOString(), ends_at: end.toISOString(), is_active: true, show_slider: true, show_popup: false });
          }}
        >New campaign</CreateButton>
      </div>

      {isLoading ? (
        <Skeleton className="h-48 rounded-xl" />
      ) : !data?.length ? (
        <Card className="border-dashed">
          <CardContent className="py-14 text-center text-sm text-muted-foreground">
            <Megaphone className="mx-auto mb-3 h-10 w-10 text-muted-foreground/40" />
            No campaign yet.
          </CardContent>
        </Card>
      ) : (
        <ul className="space-y-3">
          {data.map((c) => (
            <li key={c.id} className="flex flex-wrap items-center gap-4 rounded-xl border bg-card p-4">
              {c.image_url ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img src={c.image_url} alt="" className="h-16 w-28 shrink-0 rounded-lg object-cover" />
              ) : (
                <span className="flex h-16 w-28 shrink-0 items-center justify-center rounded-lg bg-brand-soft text-2xl font-black text-brand">
                  {offBadge(c) ?? <Megaphone className="h-6 w-6" />}
                </span>
              )}
              <div className="min-w-0 flex-1">
                <p className="flex flex-wrap items-center gap-2">
                  <span className="font-semibold">{c.title}</span>
                  <span className={cn("rounded-full px-2 py-0.5 text-[11px] font-semibold", STATE[c.state].tone)}>{STATE[c.state].label}</span>
                </p>
                <p className="text-sm text-muted-foreground">
                  {offText(c) ? `${offText(c)} · ` : "Announcement · "}
                  {c.applies_to === "books" ? "books" : c.applies_to === "courses" ? (c.course_ids.length ? `${c.course_ids.length} courses` : "every course") : c.course_ids.length ? `${c.course_ids.length} courses` : "courses and books"}
                  {c.show_slider ? " · home slide" : ""}
                  {c.show_popup ? " · pop-up" : ""}
                </p>
                <p className="flex items-center gap-1 text-xs text-muted-foreground">
                  <CalendarRange className="h-3.5 w-3.5" /> {fmt(c.starts_at)} → {fmt(c.ends_at)} (Mogadishu)
                </p>
              </div>
              <div className="flex items-center gap-2">
                <Switch checked={c.is_active} onCheckedChange={() => toggle.mutate(c)} aria-label="On / off" />
                <Button size="sm" variant="outline" onClick={() => setEditing(c)}>
                  <Pencil className="h-4 w-4" /> Edit
                </Button>
                <Button
                  size="sm"
                  variant="ghost"
                  className="text-destructive hover:text-destructive"
                  onClick={() => window.confirm(`Delete “${c.title}”?`) && del.mutate(c.id)}
                  aria-label="Delete"
                >
                  <Trash2 className="h-4 w-4" />
                </Button>
              </div>
            </li>
          ))}
        </ul>
      )}

      {editing ? (
        <CampaignDialog
          initial={editing}
          onClose={() => setEditing(null)}
          onSaved={() => {
            setEditing(null);
            qc.invalidateQueries({ queryKey: ["admin-campaigns"] });
          }}
        />
      ) : null}
    </div>
  );
}

/** "2026-12-01T09:00" in Mogadishu time ⇄ ISO */
function toLocal(iso: string) {
  const d = new Date(new Date(iso).getTime() + 3 * 3_600_000);
  return d.toISOString().slice(0, 16);
}
function fromLocal(v: string) {
  return new Date(`${v}:00+03:00`).toISOString();
}

function CampaignDialog({ initial, onClose, onSaved }: { initial: Partial<Campaign>; onClose: () => void; onSaved: () => void }) {
  const [c, setC] = useState<Partial<Campaign>>(initial);
  const [courseFilter, setCourseFilter] = useState("");
  const set = (p: Partial<Campaign>) => setC((cur) => ({ ...cur, ...p }));
  // A20: search the whole catalogue on the server (the list used to stop at the first 100 courses)
  const [q, setQ] = useState("");
  useEffect(() => {
    const t = setTimeout(() => setQ(courseFilter.trim()), 300);
    return () => clearTimeout(t);
  }, [courseFilter]);
  const { data: courses, isFetching: coursesLoading } = useQuery({
    queryKey: ["campaign-courses", q],
    queryFn: () => coursesApi.list(1, 100, false, { q }).then((r) => r.data.data),
    staleTime: 5 * 60_000,
  });
  const [titles, setTitles] = useState<Record<string, string>>({});
  useEffect(() => {
    if (courses?.length) setTitles((cur) => ({ ...cur, ...Object.fromEntries(courses.map((x) => [x.id, x.title])) }));
  }, [courses]);
  const list = useMemo(() => courses ?? [], [courses]);
  const save = useMutation({
    mutationFn: () => (c.id ? financeApi.updateCampaign(c.id, c) : financeApi.createCampaign(c)),
    onSuccess: () => {
      toast.success("Campaign saved");
      onSaved();
    },
    onError: (e) => toast.error(getApiErrorMessage(e, "Could not save")),
  });
  const ids = new Set(c.course_ids ?? []);
  return (
    <Dialog open onOpenChange={(o) => !o && onClose()}>
      <DialogContent className="max-h-[92vh] max-w-2xl overflow-y-auto">
        <DialogHeader>
          <DialogTitle>{c.id ? "Edit campaign" : "New campaign"}</DialogTitle>
          <DialogDescription>Prices change by themselves at the start and the end (Mogadishu time).</DialogDescription>
        </DialogHeader>
        <div className="grid gap-4 sm:grid-cols-2">
          <div className="space-y-1.5 sm:col-span-2">
            <Label>Name</Label>
            <Input value={c.title ?? ""} onChange={(e) => set({ title: e.target.value })} placeholder="e.g. Independence Day sale" />
          </div>
          <div className="space-y-1.5 sm:col-span-2">
            <Label>Discount</Label>
            <div className="grid grid-cols-3 gap-2">
              {(
                [
                  ["percent", "% off", "e.g. 20% off"],
                  ["amount_off", "$ off", "e.g. $5 off each"],
                  ["fixed_price", "Fixed price", "e.g. everything $10"],
                ] as const
              ).map(([v, label, hint]) => (
                <button
                  key={v}
                  type="button"
                  onClick={() => set({ discount_type: v })}
                  className={cn(
                    "rounded-lg border px-2.5 py-2 text-left transition",
                    (c.discount_type ?? "percent") === v ? "border-primary bg-primary/5 ring-1 ring-primary" : "hover:bg-muted"
                  )}
                >
                  <span className="block text-sm font-semibold">{label}</span>
                  <span className="block text-[11px] text-muted-foreground">{hint}</span>
                </button>
              ))}
            </div>
          </div>
          <div className="space-y-1.5">
            {(c.discount_type ?? "percent") === "percent" ? (
              <>
                <Label>Percent off (%)</Label>
                <Input inputMode="numeric" value={String(c.percent_off ?? 0)} onChange={(e) => set({ percent_off: Number(e.target.value.replace(/[^0-9]/g, "").slice(0, 2)) || 0 })} />
                <p className="text-xs text-muted-foreground">0 = announcement only (no price change). Max 90.</p>
              </>
            ) : (
              <>
                <Label>{c.discount_type === "fixed_price" ? "Price of every item (USD)" : "Dollars off each item (USD)"}</Label>
                <Input
                  inputMode="decimal"
                  value={c.discount_amount == null ? "" : String(c.discount_amount)}
                  onChange={(e) => {
                    const v = e.target.value.replace(/[^0-9.]/g, "");
                    set({ discount_amount: v === "" ? null : (v as unknown as number) });
                  }}
                  placeholder={c.discount_type === "fixed_price" ? "10" : "5"}
                />
                <p className="text-xs text-muted-foreground">
                  {c.discount_type === "fixed_price" ? "Items cheaper than this keep their own price." : "Never below $0. A course's own sale price wins when it is lower."}
                </p>
              </>
            )}
          </div>
          <div className="space-y-1.5">
            <Label>Applies to</Label>
            <select value={c.applies_to ?? "all"} onChange={(e) => set({ applies_to: e.target.value as Campaign["applies_to"] })} className="h-10 w-full rounded-md border bg-background px-3 text-sm">
              <option value="all">Courses and books</option>
              <option value="courses">Courses only</option>
              <option value="books">Books only</option>
            </select>
          </div>
          <div className="space-y-1.5">
            <Label>Starts</Label>
            <Input type="datetime-local" value={c.starts_at ? toLocal(c.starts_at) : ""} onChange={(e) => e.target.value && set({ starts_at: fromLocal(e.target.value) })} />
          </div>
          <div className="space-y-1.5">
            <Label>Ends</Label>
            <Input type="datetime-local" value={c.ends_at ? toLocal(c.ends_at) : ""} onChange={(e) => e.target.value && set({ ends_at: fromLocal(e.target.value) })} />
          </div>
          {c.applies_to !== "books" ? (
            <div className="space-y-1.5 sm:col-span-2">
              <Label>Only these courses (leave empty for every course)</Label>
              <Input value={courseFilter} onChange={(e) => setCourseFilter(e.target.value)} placeholder="Find a course" className="h-9" />
              {ids.size ? (
                <div className="flex flex-wrap gap-1.5">
                  {[...ids].map((id) => (
                    <button
                      key={id}
                      type="button"
                      onClick={() => set({ course_ids: [...ids].filter((x) => x !== id) })}
                      className="max-w-full truncate rounded-full border bg-muted px-2.5 py-0.5 text-xs hover:bg-muted/70"
                      title="Remove"
                    >
                      {titles[id] ? decodeHtmlEntities(titles[id]) : "Selected course"} ×
                    </button>
                  ))}
                </div>
              ) : null}
              <div className="max-h-48 overflow-y-auto rounded-md border p-1.5">
                {coursesLoading && !list.length ? <p className="px-2 py-1 text-xs text-muted-foreground">Searching…</p> : null}
                {!coursesLoading && !list.length ? <p className="px-2 py-1 text-xs text-muted-foreground">No course found</p> : null}
                {list.map((x) => (
                  <label key={x.id} className="flex cursor-pointer items-center gap-2 rounded px-2 py-1 text-sm hover:bg-muted">
                    <input
                      type="checkbox"
                      checked={ids.has(x.id)}
                      onChange={(e) => {
                        const next = new Set(ids);
                        if (e.target.checked) next.add(x.id);
                        else next.delete(x.id);
                        set({ course_ids: [...next] });
                      }}
                    />
                    <span className="truncate">{decodeHtmlEntities(x.title)}</span>
                  </label>
                ))}
              </div>
              <p className="text-xs text-muted-foreground">{ids.size ? `${ids.size} selected (books are not included then)` : "Every course"}</p>
            </div>
          ) : null}
          <div className="flex items-center justify-between rounded-lg border px-3 py-2 sm:col-span-2">
            <span className="text-sm">
              <b>Home page slide</b> — a banner at the top of the home page
            </span>
            <Switch checked={!!c.show_slider} onCheckedChange={(v) => set({ show_slider: v })} />
          </div>
          {c.show_slider ? (
            <div className="min-w-0 space-y-2 sm:col-span-2">
              <Label>Slide design</Label>
              <StylePicker value={c.slider_style ?? "gradient"} options={SLIDER_STYLES} onChange={(v) => set({ slider_style: v })} />
              <div className="pointer-events-none overflow-hidden rounded-lg border" aria-hidden>
                <CampaignSlide c={previewOf(c)} />
              </div>
            </div>
          ) : null}
          <div className="flex items-center justify-between rounded-lg border px-3 py-2 sm:col-span-2">
            <span className="text-sm">
              <b>Pop-up</b> — shown once to each visitor of the home page
            </span>
            <Switch checked={!!c.show_popup} onCheckedChange={(v) => set({ show_popup: v })} />
          </div>
          {c.show_popup ? (
            <div className="min-w-0 space-y-2 sm:col-span-2">
              <Label>Pop-up design</Label>
              <StylePicker value={c.popup_style ?? "classic"} options={POPUP_STYLES} onChange={(v) => set({ popup_style: v })} />
              <div className="pointer-events-none mx-auto max-w-md overflow-hidden rounded-xl border shadow-sm" aria-hidden>
                <CampaignPopupBody c={previewOf(c)} preview />
              </div>
            </div>
          ) : null}
          <div className="space-y-1.5 sm:col-span-2">
            <Label>Headline (slide / pop-up)</Label>
            <Input value={c.headline ?? ""} onChange={(e) => set({ headline: e.target.value })} placeholder="20% off every course this week" />
          </div>
          <div className="space-y-1.5 sm:col-span-2">
            <Label>Message</Label>
            <Textarea value={c.message ?? ""} onChange={(e) => set({ message: e.target.value })} rows={2} />
          </div>
          <div className="space-y-1.5">
            <Label>Button text</Label>
            <Input value={c.cta_label ?? ""} onChange={(e) => set({ cta_label: e.target.value })} placeholder="Browse courses" />
          </div>
          <div className="space-y-1.5">
            <Label>Button link</Label>
            <Input value={c.cta_link ?? ""} onChange={(e) => set({ cta_link: e.target.value })} placeholder="/courses" />
          </div>
          <div className="space-y-1.5 sm:col-span-2">
            <Label>Image (optional)</Label>
            <div className="flex items-center gap-3">
              {c.image_url ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img src={c.image_url} alt="" className="h-16 w-28 rounded-md object-cover" />
              ) : null}
              <SiteImageUploadButton settingKey="campaign_image" label={c.image_url ? "Change image" : "Upload image"} onUrl={(url) => set({ image_url: url })} />
              {c.image_url ? (
                <Button size="sm" variant="ghost" onClick={() => set({ image_url: null })}>
                  Remove
                </Button>
              ) : null}
            </div>
          </div>
        </div>
        <div className="mt-2 flex justify-end gap-2">
          <Button variant="outline" onClick={onClose}>
            Cancel
          </Button>
          <Button onClick={() => save.mutate()} disabled={save.isPending || !c.title?.trim()}>
            {save.isPending ? <Loader2 className="h-4 w-4 animate-spin" /> : null} Save
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}
