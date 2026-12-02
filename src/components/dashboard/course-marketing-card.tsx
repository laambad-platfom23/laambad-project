"use client";

import { useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { Building2, Loader2, PlayCircle, Search } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import apiClient from "@/services/api/client";
import { growthApi } from "@/services/api/growth";
import { promoEmbed } from "@/components/courses/promo-video-button";
import { getApiErrorMessage } from "@/lib/utils";
import type { Course } from "@/types";

/**
 * A25 — Course Builder → Additional: the preview video (course page), the training provider, and the
 * search-engine title / description (Google and link previews).
 */
export function CourseMarketingCard({ course }: { course: Course }) {
  const qc = useQueryClient();
  const [promo, setPromo] = useState(course.promo_video_url ?? "");
  const [provider, setProvider] = useState(course.provider_id ?? "");
  const [seoTitle, setSeoTitle] = useState(course.seo_title ?? "");
  const [seoDesc, setSeoDesc] = useState(course.seo_description ?? "");
  const [busy, setBusy] = useState(false);
  const providers = useQuery({ queryKey: ["staff-providers"], queryFn: () => growthApi.staffProviders().then((r) => r.data.data) });
  const badVideo = !!promo.trim() && !promoEmbed(promo.trim());
  const save = async () => {
    setBusy(true);
    try {
      await apiClient.patch(`/api/v1/courses/${course.id}`, {
        promo_video_url: promo.trim() || null,
        provider_id: provider || null,
        seo_title: seoTitle.trim() || null,
        seo_description: seoDesc.trim() || null,
      });
      toast.success("Preview, provider and SEO saved");
      void qc.invalidateQueries({ queryKey: ["course", course.id] });
    } catch (e) {
      toast.error(getApiErrorMessage(e, "Could not save"));
    } finally {
      setBusy(false);
    }
  };
  const shownTitle = seoTitle.trim() || `${course.title} — Laambad`;
  const shownDesc = seoDesc.trim() || course.excerpt || "Learn online with Laambad and earn a certificate.";
  return (
    <div className="space-y-5 rounded-2xl border border-border p-5">
      <div>
        <h3 className="text-base font-bold">Preview, provider &amp; search engines</h3>
        <p className="text-sm text-muted-foreground">How the course is promoted on its page, on Google and when the link is shared.</p>
      </div>
      <div className="space-y-1.5">
        <Label htmlFor="cm-promo" className="flex items-center gap-1.5">
          <PlayCircle className="h-4 w-4 text-brand-orange" /> Promotional video
        </Label>
        <Input id="cm-promo" value={promo} onChange={(e) => setPromo(e.target.value)} placeholder="https://www.youtube.com/watch?v=… (YouTube, Vimeo or an .mp4 link)" />
        <p className={badVideo ? "text-xs text-destructive" : "text-xs text-muted-foreground"}>
          {badVideo ? "Use an https:// YouTube, Vimeo or video-file link." : "Shown as “Watch preview” on the course page. Free preview lessons are set per lesson in the curriculum."}
        </p>
      </div>
      <div className="space-y-1.5">
        <Label htmlFor="cm-provider" className="flex items-center gap-1.5">
          <Building2 className="h-4 w-4 text-brand-orange" /> Training provider
        </Label>
        <select id="cm-provider" value={provider} onChange={(e) => setProvider(e.target.value)} className="h-10 w-full rounded-md border bg-background px-3 text-sm">
          <option value="">— None (Laambad) —</option>
          {(providers.data ?? []).map((p) => (
            <option key={p.id} value={p.id}>
              {p.name}
              {p.is_active ? "" : " (hidden)"}
            </option>
          ))}
        </select>
      </div>
      <div className="grid gap-4 lg:grid-cols-2">
        <div className="space-y-3">
          <div className="space-y-1.5">
            <Label htmlFor="cm-seo-t" className="flex items-center gap-1.5">
              <Search className="h-4 w-4 text-brand-orange" /> SEO title <span className="font-normal text-muted-foreground">({seoTitle.length}/60 best)</span>
            </Label>
            <Input id="cm-seo-t" maxLength={160} value={seoTitle} onChange={(e) => setSeoTitle(e.target.value)} placeholder={`${course.title} — Laambad`} />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="cm-seo-d">
              SEO description <span className="font-normal text-muted-foreground">({seoDesc.length}/160 best)</span>
            </Label>
            <Textarea id="cm-seo-d" rows={3} maxLength={320} value={seoDesc} onChange={(e) => setSeoDesc(e.target.value)} placeholder="One or two sentences that make people click." />
          </div>
        </div>
        <div className="rounded-xl border bg-muted/30 p-4">
          <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">Google preview</p>
          <p className="mt-2 truncate text-xs text-emerald-700">laambad.online › courses › {course.slug}</p>
          <p className="truncate text-lg text-[#1a0dab] dark:text-sky-400">{shownTitle}</p>
          <p className="line-clamp-2 text-sm text-muted-foreground">{shownDesc}</p>
        </div>
      </div>
      <Button onClick={save} disabled={busy || badVideo}>
        {busy ? <Loader2 className="h-4 w-4 animate-spin" /> : null} Save
      </Button>
    </div>
  );
}
