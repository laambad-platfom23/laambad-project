"use client";

import { useEffect, useState } from "react";
import Image from "next/image";
import Link from "next/link";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { BarChart3, ExternalLink, Handshake, ImageIcon, Info, LayoutTemplate, Loader2, PanelsTopLeft, RotateCcw, Save, Users } from "lucide-react";
import { toast } from "sonner";
import { useCapPage } from "@/hooks/use-cap-page";
import { isAdminUser } from "@/lib/auth-routing";
import { siteSettingsApi } from "@/services/api/site-settings";
import { SITE_IMAGE_DEFAULTS, SITE_SETTING_KEYS, type SiteImageKey } from "@/lib/laambad-contact";
import { LAAMBAD_PARTNERS, LAAMBAD_TEAM } from "@/lib/laambad-team";
import { SiteImageUploadButton } from "@/components/dashboard/site-image-upload-button";
import { MarketingSettingsCard } from "@/components/dashboard/marketing-settings-card";
import { HeroSlidesEditor, newSlideId } from "@/components/dashboard/hero-slides-editor";
import type { HeroSlideConfig } from "@/services/api/hero";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Skeleton } from "@/components/ui/skeleton";
import { PageTitle } from "@/components/dashboard/page-header";
import { getApiErrorMessage, cn } from "@/lib/utils";

/**
 * Site CMS (A81 refresh): only what the website really uses.
 *   Home header   — the slides next to the home page headline (pictures, offers, open registrations, top learners)
 *   About         — the home page "About Laambad" photo and the About us page photo
 *   Our team      — About us page
 *   Clients & partners — About us page
 *   Tracking      — Meta Pixel / Google Analytics
 * Removed (not shown anywhere on the site): the logo slot (the official logo is built in), the old hero
 * portrait and the About video.
 */

type Draft = Record<string, string>;
type SetDraft = React.Dispatch<React.SetStateAction<Draft>>;

const TABS = [
  { id: "header", label: "Home header", icon: PanelsTopLeft, where: "Home page — next to the headline", text: "The slides that move next to the home page headline. Each one can be a picture, a discount offer, an open registration or the leaderboard winner. Change the order with the arrows; hide a slide without deleting it." },
  { id: "about", label: "About pictures", icon: ImageIcon, where: "Home page and About us page", text: "The photo in the home page “About Laambad” section and the photo on the About us page." },
  { id: "team", label: "Our team", icon: Users, where: "About us page", text: "Names, titles, short bios and photos of the team. A member without a photo shows their initials." },
  { id: "partners", label: "Clients & partners", icon: Handshake, where: "About us page", text: "The organizations in the Clients & partners strip. Without a logo, the name is shown as text." },
  { id: "tracking", label: "Tracking", icon: BarChart3, where: "Whole website", text: "Meta Pixel and Google Analytics. They run only for visitors who accept cookies." },
] as const;
type TabId = (typeof TABS)[number]["id"];

const HERO_PICTURE_KEYS: SiteImageKey[] = ["hero_slide_1", "hero_slide_2", "hero_slide_3", "hero_slide_4", "hero_slide_5"];

const ABOUT_SLOTS: { key: SiteImageKey; label: string; where: string }[] = [
  { key: "about_image", label: "About Laambad photo", where: "Home page, “About Laambad” section" },
  { key: "about_leadership_image", label: "About us photo", where: "About us page, next to “Our story”" },
];

function emptyDraft(): Draft {
  return Object.fromEntries(SITE_SETTING_KEYS.map((k) => [k, ""]));
}

function slidesFrom(data: Record<string, string | undefined>): HeroSlideConfig[] {
  try {
    const list = JSON.parse(data.hero_slides || "[]");
    if (Array.isArray(list) && list.length) return list as HeroSlideConfig[];
  } catch {
    /* fall through to the pictures */
  }
  // nothing saved yet: start from the pictures the home page shows today
  return HERO_PICTURE_KEYS.map((k) => data[k]?.trim() || SITE_IMAGE_DEFAULTS[k])
    .filter(Boolean)
    .map((src) => ({ id: newSlideId(), type: "image" as const, image: src }));
}

function cleanSlides(slides: HeroSlideConfig[]): HeroSlideConfig[] {
  return slides.map((s) => {
    const out: Record<string, unknown> = {};
    for (const [k, v] of Object.entries(s)) {
      if (typeof v === "string" ? v.trim() : v !== undefined && v !== false) out[k] = typeof v === "string" ? v.trim() : v;
    }
    return out as HeroSlideConfig;
  });
}

function Preview({ src, alt, contain, empty }: { src: string; alt: string; contain?: boolean; empty: string }) {
  return (
    <div className={cn("relative overflow-hidden rounded-xl border border-lb-line", contain ? "aspect-[3/2] bg-white dark:bg-lb-muted" : "aspect-[16/10] bg-lb-muted")}>
      {src ? (
        <Image src={src} alt={alt} fill sizes="(max-width: 1024px) 100vw, 420px" className={contain ? "object-contain p-4" : "object-cover object-top"} unoptimized={/^https?:\/\//.test(src)} />
      ) : (
        <span className="flex h-full items-center justify-center px-4 text-center text-sm text-lb-soft">{empty}</span>
      )}
    </div>
  );
}

/** Upload + clear, under the preview (they no longer squeeze next to the title) */
function PictureActions({ settingKey, hasValue, onUrl, onClear }: { settingKey: string; hasValue: boolean; onUrl: (u: string) => void; onClear: () => void }) {
  return (
    <div className="grid grid-cols-2 gap-2">
      <SiteImageUploadButton settingKey={settingKey} label={hasValue ? "Replace" : "Upload"} onUrl={onUrl} className="h-10 w-full" />
      <Button type="button" variant="outline" className="h-10 w-full" disabled={!hasValue} onClick={onClear}>
        <RotateCcw className="h-3.5 w-3.5" /> Clear
      </Button>
    </div>
  );
}

const CARD = "flex min-w-0 flex-col gap-3 rounded-2xl border border-lb-line bg-lb-card p-4 shadow-sm";

function AboutEditor({ draft, setDraft }: { draft: Draft; setDraft: SetDraft }) {
  return (
    <div className="grid gap-5 md:grid-cols-2">
      {ABOUT_SLOTS.map(({ key, label, where }) => {
        const value = draft[key]?.trim() ?? "";
        const shown = value || SITE_IMAGE_DEFAULTS[key];
        return (
          <div key={key} className={CARD}>
            <div className="min-w-0">
              <p className="m-0 font-semibold text-lb-ink">{label}</p>
              <p className="m-0 text-xs text-lb-soft">{where}</p>
            </div>
            <Preview src={shown} alt={label} empty="No picture" />
            {!value && shown ? <p className="m-0 text-xs text-lb-soft">Showing the standard picture.</p> : null}
            <PictureActions settingKey={key} hasValue={!!value} onUrl={(u) => setDraft((d) => ({ ...d, [key]: u }))} onClear={() => setDraft((d) => ({ ...d, [key]: "" }))} />
            <Input value={draft[key] ?? ""} onChange={(e) => setDraft((d) => ({ ...d, [key]: e.target.value }))} placeholder="…or paste a picture link" />
          </div>
        );
      })}
    </div>
  );
}

function TeamEditor({ draft, setDraft }: { draft: Draft; setDraft: SetDraft }) {
  return (
    <div className="grid gap-5 md:grid-cols-2 2xl:grid-cols-4">
      {LAAMBAD_TEAM.map((m) => {
        const value = draft[m.imageKey]?.trim() ?? "";
        const shown = value || m.imageFallback || "";
        return (
          <div key={m.id} className={CARD}>
            <p className="m-0 truncate font-semibold text-lb-ink">{draft[m.nameKey]?.trim() || m.name}</p>
            <Preview src={shown} alt={m.name} empty="No photo — initials show" />
            <PictureActions settingKey={m.imageKey} hasValue={!!value} onUrl={(u) => setDraft((d) => ({ ...d, [m.imageKey]: u }))} onClear={() => setDraft((d) => ({ ...d, [m.imageKey]: "" }))} />
            <div className="space-y-1.5">
              <Label className="text-xs">Name</Label>
              <Input value={draft[m.nameKey] ?? ""} onChange={(e) => setDraft((d) => ({ ...d, [m.nameKey]: e.target.value }))} placeholder={m.name} />
            </div>
            <div className="space-y-1.5">
              <Label className="text-xs">Title</Label>
              <Input value={draft[m.titleKey] ?? ""} onChange={(e) => setDraft((d) => ({ ...d, [m.titleKey]: e.target.value }))} placeholder={m.title} />
            </div>
            <div className="space-y-1.5">
              <Label className="text-xs">Short bio</Label>
              <Textarea className="min-h-[96px]" value={draft[m.bioKey] ?? ""} onChange={(e) => setDraft((d) => ({ ...d, [m.bioKey]: e.target.value }))} placeholder={m.bio} />
            </div>
          </div>
        );
      })}
    </div>
  );
}

function PartnersEditor({ draft, setDraft }: { draft: Draft; setDraft: SetDraft }) {
  return (
    <div className="grid gap-5 sm:grid-cols-2 xl:grid-cols-3 2xl:grid-cols-4">
      {LAAMBAD_PARTNERS.map((p) => {
        const value = draft[p.imageKey]?.trim() ?? "";
        const name = draft[p.nameKey]?.trim() || p.name;
        return (
          <div key={p.id} className={CARD}>
            <p className="m-0 truncate font-semibold text-lb-ink">{name}</p>
            <Preview src={value} alt={name} contain empty="No logo — the name shows as text" />
            <PictureActions settingKey={p.imageKey} hasValue={!!value} onUrl={(u) => setDraft((d) => ({ ...d, [p.imageKey]: u }))} onClear={() => setDraft((d) => ({ ...d, [p.imageKey]: "" }))} />
            <div className="space-y-1.5">
              <Label className="text-xs">Organization name</Label>
              <Input value={draft[p.nameKey] ?? ""} onChange={(e) => setDraft((d) => ({ ...d, [p.nameKey]: e.target.value }))} placeholder={p.name} />
            </div>
          </div>
        );
      })}
    </div>
  );
}

export default function SiteCmsPage() {
  const { ready, user } = useCapPage("site"); // A82: admin, editor
  // the tracking IDs stay with the admin
  const tabs = TABS.filter((t) => t.id !== "tracking" || isAdminUser(user));
  const queryClient = useQueryClient();
  const [tab, setTab] = useState<TabId>("header");
  const [draft, setDraft] = useState<Draft>(emptyDraft);
  const [slides, setSlides] = useState<HeroSlideConfig[]>([]);

  const { data, isLoading } = useQuery({
    queryKey: ["admin-site-settings"],
    queryFn: () => siteSettingsApi.getAdmin().then((r) => r.data.data ?? {}),
    enabled: ready,
  });

  useEffect(() => {
    if (!data) return;
    setDraft((prev) => {
      const next = { ...prev };
      for (const key of SITE_SETTING_KEYS) next[key] = data[key] ?? "";
      return next;
    });
  }, [data]);

  // the slides are read once (a picture upload refreshes the settings and must not undo the admin's edits)
  const [slidesLoaded, setSlidesLoaded] = useState(false);
  useEffect(() => {
    if (!data || slidesLoaded) return;
    setSlides(slidesFrom(data));
    setSlidesLoaded(true);
  }, [data, slidesLoaded]);

  const saveMutation = useMutation({
    mutationFn: () => siteSettingsApi.upsert({ ...draft, hero_slides: JSON.stringify(cleanSlides(slides)) }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["admin-site-settings"] });
      queryClient.invalidateQueries({ queryKey: ["public-site-settings"] });
      queryClient.invalidateQueries({ queryKey: ["public-hero"] });
      toast.success("Saved — the website shows the changes within a minute");
    },
    onError: (err) => toast.error(getApiErrorMessage(err, "Could not save")),
  });

  if (!ready) {
    return (
      <div className="flex min-h-[280px] flex-col items-center justify-center gap-2">
        <Loader2 className="h-8 w-8 animate-spin text-lb-soft" />
        <p className="text-sm text-lb-soft">Loading…</p>
      </div>
    );
  }

  const current = TABS.find((t) => t.id === tab)!;
  const saveButton = (
    <Button type="button" onClick={() => saveMutation.mutate()} disabled={saveMutation.isPending || isLoading} className="h-11 bg-lb-navy px-5 text-white hover:bg-lb-navy/90 dark:bg-lb-orange dark:text-lb-navy">
      {saveMutation.isPending ? <Loader2 className="h-4 w-4 animate-spin" /> : <Save className="h-4 w-4" />}
      Save changes
    </Button>
  );

  return (
    <div className="space-y-5">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div className="min-w-0">
          <PageTitle icon={LayoutTemplate}>Site CMS</PageTitle>
          <p className="m-0 mt-1 text-sm text-lb-soft">The pictures and texts of the public website. Changes show after you click Save changes.</p>
        </div>
        <div className="flex shrink-0 gap-2">
          <Button asChild variant="outline" className="h-11">
            <Link href="/" target="_blank">
              <ExternalLink className="h-4 w-4" /> Open the website
            </Link>
          </Button>
          {tab !== "tracking" ? saveButton : null}
        </div>
      </div>

      {/* horizontal tabs (like Reports) */}
      <nav aria-label="Site CMS sections" className="lb-no-scrollbar -mx-1 overflow-x-auto px-1">
        <div className="inline-flex min-w-max gap-1 rounded-2xl border border-lb-line bg-lb-card p-1 shadow-sm" role="tablist">
          {tabs.map((t) => {
            const on = t.id === tab;
            return (
              <button
                key={t.id}
                type="button"
                role="tab"
                aria-selected={on}
                onClick={() => setTab(t.id)}
                className={cn(
                  "flex items-center gap-2 rounded-xl px-3.5 py-2 text-[13px] font-semibold transition-colors sm:px-4",
                  on ? "bg-lb-navy text-white dark:bg-lb-orange dark:text-lb-navy" : "text-lb-soft hover:bg-lb-muted hover:text-lb-ink",
                )}
              >
                <t.icon className={cn("h-4 w-4", on ? "text-lb-orange dark:text-lb-navy" : "")} />
                {t.label}
              </button>
            );
          })}
        </div>
      </nav>

      <section className="space-y-4" role="tabpanel" aria-label={current.label}>
        <div className="flex items-start gap-3 rounded-2xl border border-lb-line bg-lb-tint/40 p-4">
          <Info className="mt-0.5 h-4 w-4 shrink-0 text-lb-accent" />
          <div className="min-w-0">
            <p className="m-0 text-sm font-semibold text-lb-ink">
              {current.label} <span className="font-normal text-lb-soft">· {current.where}</span>
            </p>
            <p className="m-0 mt-0.5 text-sm text-lb-soft">{current.text}</p>
          </div>
        </div>

        {isLoading ? (
          <div className="grid gap-4 sm:grid-cols-2">
            {Array.from({ length: 4 }).map((_, i) => (
              <Skeleton key={i} className="h-56 w-full rounded-2xl" />
            ))}
          </div>
        ) : tab === "header" ? (
          <HeroSlidesEditor value={slides} onChange={setSlides} />
        ) : tab === "about" ? (
          <AboutEditor draft={draft} setDraft={setDraft} />
        ) : tab === "team" ? (
          <TeamEditor draft={draft} setDraft={setDraft} />
        ) : tab === "partners" ? (
          <PartnersEditor draft={draft} setDraft={setDraft} />
        ) : (
          <MarketingSettingsCard />
        )}

        {tab !== "tracking" && !isLoading ? <div className="flex justify-end border-t border-lb-line pt-4">{saveButton}</div> : null}
      </section>
    </div>
  );
}
