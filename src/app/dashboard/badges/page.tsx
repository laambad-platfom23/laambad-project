"use client";

import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Award, Gift, Loader2, Pencil, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { CreateButton, PageHeader } from "@/components/dashboard/page-header";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Skeleton } from "@/components/ui/skeleton";
import { Textarea } from "@/components/ui/textarea";
import { BADGE_ICON, BadgeMedal } from "@/components/learning/badges";
import { growthApi, type BadgeInput, type StreakBadge } from "@/services/api/growth";
import { coursesApi } from "@/services/api/courses";
import { useAuthStore } from "@/store/auth-store";
import { isAdminUser } from "@/lib/auth-routing";
import { decodeHtmlEntities } from "@/lib/html-entities";
import { cn, getApiErrorMessage } from "@/lib/utils";

/**
 * A38 — admin: the streak badge levels. Each level has a name (e.g. "7-Day Warrior"), the number of days in a row
 * that earns it, an icon and an optional gift (a personal % off coupon, a free course, or a message).
 */
export default function BadgesAdminPage() {
  const user = useAuthStore((s) => s.user);
  const admin = isAdminUser(user);
  const qc = useQueryClient();
  const [edit, setEdit] = useState<(BadgeInput & { id?: string }) | null>(null);
  const q = useQuery({ queryKey: ["admin-badges"], queryFn: () => growthApi.adminBadges().then((r) => r.data), enabled: admin });
  const del = useMutation({
    mutationFn: (id: string) => growthApi.deleteBadge(id),
    onSuccess: () => {
      toast.success("Badge removed (learners who earned it keep it)");
      void qc.invalidateQueries({ queryKey: ["admin-badges"] });
    },
    onError: (e) => toast.error(getApiErrorMessage(e, "Could not remove")),
  });
  if (user && !admin) return <p className="text-sm text-muted-foreground">Admins only.</p>;
  const list = q.data?.data ?? [];
  return (
    <div className="space-y-6">
      <PageHeader
        icon={Award}
        title="Badges & gifts"
        description="Name the streak levels learners can reach and what they get. A badge is earned when someone learns on that many days in a row."
        actions={
          <CreateButton onClick={() => setEdit({ title: "", days: (list.at(-1)?.days ?? 0) + 30, icon: "star", gift_type: "none", is_active: true })}>New badge</CreateButton>
        }
      />
      {q.isLoading ? (
        <Skeleton className="h-72 rounded-2xl" />
      ) : !list.length ? (
        <p className="rounded-2xl border border-dashed p-10 text-center text-sm text-muted-foreground">No badges yet — add the first level.</p>
      ) : (
        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
          {list.map((b) => (
            <div key={b.id} className={cn("flex gap-4 rounded-2xl border bg-card p-4 shadow-sm", !b.is_active && "opacity-60")}>
              <BadgeMedal icon={b.icon} earned={b.is_active} />
              <div className="min-w-0 flex-1">
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <p className="truncate font-extrabold text-brand-navy dark:text-white">{b.title}</p>
                    <p className="text-xs font-semibold text-brand-orange">{b.days} days in a row</p>
                  </div>
                  <div className="flex shrink-0">
                    <Button size="icon" variant="ghost" aria-label="Edit" onClick={() => setEdit({ ...b })}>
                      <Pencil className="h-4 w-4" />
                    </Button>
                    <Button
                      size="icon"
                      variant="ghost"
                      className="text-destructive"
                      aria-label="Remove"
                      disabled={del.isPending}
                      onClick={() => window.confirm(`Remove "${b.title}"?${b.holders ? " Learners who earned it keep it." : ""}`) && del.mutate(b.id)}
                    >
                      <Trash2 className="h-4 w-4" />
                    </Button>
                  </div>
                </div>
                {b.description ? <p className="mt-1 line-clamp-2 text-xs text-muted-foreground">{b.description}</p> : null}
                <div className="mt-2 flex flex-wrap gap-1.5 text-[11px] font-semibold">
                  <span className="rounded-full bg-muted px-2 py-0.5">{(b.holders ?? 0).toLocaleString()} earned</span>
                  {b.gift_label ? (
                    <span className="flex items-center gap-1 rounded-full bg-brand-orange/10 px-2 py-0.5 text-brand-orange">
                      <Gift className="h-3 w-3" /> {b.gift_label}
                    </span>
                  ) : (
                    <span className="rounded-full bg-muted px-2 py-0.5 text-muted-foreground">No gift</span>
                  )}
                  {!b.is_active ? <span className="rounded-full bg-muted px-2 py-0.5">Switched off</span> : null}
                </div>
              </div>
            </div>
          ))}
        </div>
      )}
      {edit ? <BadgeEditor value={edit} icons={q.data?.icons ?? Object.keys(BADGE_ICON)} onClose={() => setEdit(null)} /> : null}
    </div>
  );
}

function BadgeEditor({ value, icons, onClose }: { value: BadgeInput & { id?: string }; icons: string[]; onClose: () => void }) {
  const qc = useQueryClient();
  const [b, setB] = useState(value);
  const set = (p: Partial<BadgeInput>) => setB((x) => ({ ...x, ...p }));
  const courses = useQuery({
    queryKey: ["badge-gift-courses"],
    queryFn: () => coursesApi.publicList(1, 100).then((r) => r.data.data),
    enabled: b.gift_type === "course",
    staleTime: 5 * 60_000,
  });
  const save = useMutation({
    mutationFn: () => {
      const body: BadgeInput = {
        title: b.title,
        days: Number(b.days),
        description: b.description || null,
        icon: b.icon,
        gift_type: b.gift_type ?? "none",
        gift_percent: b.gift_type === "coupon" ? Number(b.gift_percent) : null,
        gift_course_id: b.gift_type === "course" ? b.gift_course_id : null,
        gift_text: b.gift_type === "text" ? b.gift_text : null,
        is_active: b.is_active !== false,
      };
      return value.id ? growthApi.updateBadge(value.id, body) : growthApi.createBadge(body);
    },
    onSuccess: () => {
      toast.success("Badge saved");
      void qc.invalidateQueries({ queryKey: ["admin-badges"] });
      onClose();
    },
    onError: (e) => toast.error(getApiErrorMessage(e, "Could not save the badge")),
  });
  return (
    <Dialog open onOpenChange={(o) => !o && onClose()}>
      <DialogContent className="max-h-[92vh] max-w-lg overflow-y-auto">
        <DialogHeader>
          <DialogTitle>{value.id ? "Edit badge" : "New badge"}</DialogTitle>
          <DialogDescription>Learners who reach this many days in a row get the badge (and the gift) at once.</DialogDescription>
        </DialogHeader>
        <div className="flex items-center gap-4 rounded-xl bg-brand-navy p-4 text-white">
          <BadgeMedal icon={b.icon ?? "flame"} earned />
          <div className="min-w-0">
            <p className="truncate text-lg font-extrabold">{b.title || "Badge name"}</p>
            <p className="text-sm text-white/70">{b.days || "?"} days in a row</p>
          </div>
        </div>
        <div className="grid gap-3 sm:grid-cols-[1fr_120px]">
          <div className="space-y-1.5">
            <Label>Name</Label>
            <Input value={b.title ?? ""} onChange={(e) => set({ title: e.target.value })} maxLength={80} placeholder="e.g. 30-Day Champion" />
          </div>
          <div className="space-y-1.5">
            <Label>Days in a row</Label>
            <Input type="number" min={1} max={3650} value={b.days ?? ""} onChange={(e) => set({ days: Number(e.target.value) })} />
          </div>
          <div className="space-y-1.5 sm:col-span-2">
            <Label>Short text</Label>
            <Textarea rows={2} maxLength={300} value={b.description ?? ""} onChange={(e) => set({ description: e.target.value })} placeholder="e.g. Kept a 30-day learning streak" />
          </div>
          <div className="space-y-1.5 sm:col-span-2">
            <Label>Icon</Label>
            <div className="flex flex-wrap gap-2">
              {icons.map((k) => {
                const I = BADGE_ICON[k];
                if (!I) return null;
                return (
                  <button
                    key={k}
                    type="button"
                    onClick={() => set({ icon: k })}
                    aria-label={k}
                    className={cn("flex h-10 w-10 items-center justify-center rounded-xl border transition", b.icon === k ? "border-brand-orange bg-brand-orange text-white" : "hover:bg-muted")}
                  >
                    <I className="h-5 w-5" />
                  </button>
                );
              })}
            </div>
          </div>
          <div className="space-y-1.5 sm:col-span-2">
            <Label className="flex items-center gap-1.5">
              <Gift className="h-4 w-4 text-brand-orange" /> Gift
            </Label>
            <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
              {(
                [
                  ["none", "No gift"],
                  ["coupon", "% off coupon"],
                  ["course", "Free course"],
                  ["text", "A message"],
                ] as const
              ).map(([k, label]) => (
                <button
                  key={k}
                  type="button"
                  onClick={() => set({ gift_type: k })}
                  className={cn("rounded-lg border px-2 py-2 text-sm font-semibold transition", (b.gift_type ?? "none") === k ? "border-brand-orange bg-brand-orange/10" : "hover:bg-muted")}
                >
                  {label}
                </button>
              ))}
            </div>
            {b.gift_type === "coupon" ? (
              <div className="flex items-center gap-2 pt-1">
                <Input type="number" min={1} max={100} className="w-24" value={b.gift_percent ?? ""} onChange={(e) => set({ gift_percent: Number(e.target.value) })} />
                <span className="text-sm text-muted-foreground">% off — a personal, one-time code for any course or book (valid 90 days)</span>
              </div>
            ) : b.gift_type === "course" ? (
              <select
                value={b.gift_course_id ?? ""}
                onChange={(e) => set({ gift_course_id: e.target.value })}
                className="mt-1 h-10 w-full rounded-md border bg-background px-3 text-sm"
              >
                <option value="">Choose the free course</option>
                {(courses.data ?? []).map((c) => (
                  <option key={c.id} value={c.id}>
                    {decodeHtmlEntities(c.title)}
                  </option>
                ))}
              </select>
            ) : b.gift_type === "text" ? (
              <Textarea
                rows={2}
                maxLength={500}
                className="mt-1"
                value={b.gift_text ?? ""}
                onChange={(e) => set({ gift_text: e.target.value })}
                placeholder="e.g. Collect your Laambad T-shirt at our office — show this badge"
              />
            ) : null}
          </div>
          <label className="flex items-center gap-2 text-sm sm:col-span-2">
            <input type="checkbox" checked={b.is_active !== false} onChange={(e) => set({ is_active: e.target.checked })} className="h-4 w-4 accent-[hsl(var(--brand))]" />
            Active (learners can earn it)
          </label>
        </div>
        <div className="flex justify-end gap-2">
          <Button variant="outline" onClick={onClose}>
            Cancel
          </Button>
          <Button className="bg-brand-orange text-white hover:bg-brand-orange-hover" disabled={save.isPending || !b.title?.trim() || !b.days} onClick={() => save.mutate()}>
            {save.isPending ? <Loader2 className="h-4 w-4 animate-spin" /> : null} Save badge
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}

export type { StreakBadge };
