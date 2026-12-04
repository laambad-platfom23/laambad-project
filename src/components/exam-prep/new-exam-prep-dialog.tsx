"use client";

/**
 * A46 — "New exam prep" with everything a landing page needs from the start: title, description,
 * "What you'll practise", free or price (+ sale), questions per practice, time limit and pass mark.
 * Units, the reference book and the questions are added next, in the editor.
 */
import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { Loader2 } from "lucide-react";
import { toast } from "sonner";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { Textarea } from "@/components/ui/textarea";
import { examPrepApi } from "@/services/api/exam-prep";
import { getApiErrorMessage } from "@/lib/utils";

const digits = (v: string, max = 4) => v.replace(/[^0-9]/g, "").slice(0, max);
const money = (v: string) => v.replace(/[^0-9.]/g, "").slice(0, 9);
const cents = (v: string) => (v.trim() ? Math.round(Number(v) * 100) : null);

export function NewExamPrepDialog({ open, onOpenChange }: { open: boolean; onOpenChange: (o: boolean) => void }) {
  const router = useRouter();
  const qc = useQueryClient();
  const [f, setF] = useState({
    title: "",
    description: "",
    highlights: "",
    is_free: true,
    price: "",
    sale_price: "",
    questions_per_attempt: "",
    time_limit_minutes: "",
    pass_percent: "50",
  });
  useEffect(() => {
    if (open) setF((x) => ({ ...x, title: "", description: "", highlights: "" }));
  }, [open]);
  const set = (p: Partial<typeof f>) => setF((x) => ({ ...x, ...p }));

  const create = useMutation({
    mutationFn: () =>
      examPrepApi
        .create({
          title: f.title.trim(),
          description: f.description.trim() || null,
          highlights: f.highlights.trim() || null,
          is_free: f.is_free,
          price: f.is_free ? 0 : cents(f.price) ?? 0,
          sale_price: f.is_free ? null : cents(f.sale_price),
          questions_per_attempt: f.questions_per_attempt.trim() ? Number(f.questions_per_attempt) : null,
          time_limit_minutes: f.time_limit_minutes.trim() ? Number(f.time_limit_minutes) : null,
          pass_percent: Number(f.pass_percent) || 50,
        })
        .then((r) => r.data),
    onSuccess: (e) => {
      qc.invalidateQueries({ queryKey: ["staff-exam-preps"] });
      onOpenChange(false);
      router.push(`/dashboard/exam-preps/${e.id}`);
    },
    onError: (e) => toast.error(getApiErrorMessage(e, "Could not create")),
  });
  const priceOk = f.is_free || Number(f.price) > 0;

  return (
    <Dialog open={open} onOpenChange={(o) => !create.isPending && onOpenChange(o)}>
      <DialogContent className="max-h-[92dvh] max-w-lg overflow-y-auto">
        <DialogHeader>
          <DialogTitle>New exam prep</DialogTitle>
          <DialogDescription>The landing page, price and practice settings. Units, the reference book and the questions come next.</DialogDescription>
        </DialogHeader>
        <div className="space-y-4">
          <div className="space-y-1.5">
            <Label htmlFor="nep-title">Title</Label>
            <Input id="nep-title" value={f.title} onChange={(e) => set({ title: e.target.value })} placeholder="e.g. Grade 12 Biology — practice exam" maxLength={200} />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="nep-desc">Landing page description</Label>
            <Textarea id="nep-desc" rows={3} value={f.description} onChange={(e) => set({ description: e.target.value })} placeholder="What the exam covers and who it is for" />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="nep-hl">What you&apos;ll practise (one point per line)</Label>
            <Textarea id="nep-hl" rows={3} value={f.highlights} onChange={(e) => set({ highlights: e.target.value })} placeholder={"Cells and genetics\nEcology\nPast-paper style questions"} />
          </div>

          <div className="space-y-3 rounded-xl border p-3">
            <label className="flex items-center justify-between gap-3 text-sm font-medium">
              Free exam prep
              <Switch checked={f.is_free} onCheckedChange={(v) => set({ is_free: v })} />
            </label>
            {!f.is_free ? (
              <div className="grid grid-cols-2 gap-3">
                <div className="space-y-1.5">
                  <Label htmlFor="nep-p">Price (USD)</Label>
                  <Input id="nep-p" inputMode="decimal" value={f.price} onChange={(e) => set({ price: money(e.target.value) })} placeholder="5.00" />
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="nep-s">Sale price (optional)</Label>
                  <Input id="nep-s" inputMode="decimal" value={f.sale_price} onChange={(e) => set({ sale_price: money(e.target.value) })} placeholder="3.00" />
                </div>
              </div>
            ) : null}
          </div>

          <div className="grid gap-3 sm:grid-cols-3">
            <div className="space-y-1.5">
              <Label htmlFor="nep-n">Questions per practice</Label>
              <Input id="nep-n" inputMode="numeric" value={f.questions_per_attempt} onChange={(e) => set({ questions_per_attempt: digits(e.target.value, 3) })} placeholder="All" />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="nep-tl">Time limit (min)</Label>
              <Input id="nep-tl" inputMode="numeric" value={f.time_limit_minutes} onChange={(e) => set({ time_limit_minutes: digits(e.target.value, 3) })} placeholder="None" />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="nep-pp">Pass mark (%)</Label>
              <Input id="nep-pp" inputMode="numeric" value={f.pass_percent} onChange={(e) => set({ pass_percent: digits(e.target.value, 3) })} />
            </div>
          </div>
          <p className="text-xs text-muted-foreground">
            Questions per practice: each &ldquo;whole exam&rdquo; practice draws this many questions at random from all of them (empty = all). Students can also practise one unit at a time.
          </p>
        </div>
        <div className="flex justify-end gap-2 pt-2">
          <Button variant="outline" onClick={() => onOpenChange(false)} disabled={create.isPending}>
            Cancel
          </Button>
          <Button onClick={() => create.mutate()} disabled={create.isPending || !f.title.trim() || !priceOk}>
            {create.isPending ? <Loader2 className="h-4 w-4 animate-spin" /> : null} Create
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}
