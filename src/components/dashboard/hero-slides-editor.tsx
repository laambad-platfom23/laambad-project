"use client";

import Image from "next/image";
import { useQuery } from "@tanstack/react-query";
import { ArrowDown, ArrowUp, Eye, EyeOff, ImageIcon, Percent, Plus, Trash2, Trophy, UserPlus, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { SiteImageUploadButton } from "@/components/dashboard/site-image-upload-button";
import { HERO_TYPE_LABELS, type HeroSlideConfig, type HeroType } from "@/services/api/hero";
import { financeApi } from "@/services/api/finance";
import { coursesApi } from "@/services/api/courses";
import { mentorshipApi } from "@/services/api/mentorship";
import { cn } from "@/lib/utils";

/**
 * A81 — Site CMS → "Home header": the slides of the home page header, in order. Each slide is a picture, a
 * discount offer, an open registration or the leaderboard winner. Saved with the page's "Save changes".
 */

export const MAX_HERO_SLIDES = 8;

const TYPE_ICONS: Record<HeroType, React.ComponentType<{ className?: string }>> = {
  image: ImageIcon,
  discount: Percent,
  registration: UserPlus,
  leaderboard: Trophy,
};

const FIELD = "h-10 w-full rounded-xl border border-lb-line bg-lb-card px-3 text-sm text-lb-ink focus:outline-none focus:ring-2 focus:ring-lb-orange/50";

export function newSlideId() {
  return `s${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`;
}

function PictureField({ value, onChange, optional }: { value?: string; onChange: (v: string) => void; optional?: boolean }) {
  return (
    <div className="space-y-2">
      <Label className="text-xs">{optional ? "Picture behind the card (optional)" : "Picture"}</Label>
      <div className="flex flex-col gap-3 sm:flex-row sm:items-start">
        <div className="relative aspect-[16/10] w-full shrink-0 overflow-hidden rounded-xl border border-lb-line bg-lb-muted sm:w-[200px]">
          {value ? (
            <Image src={value} alt="" fill sizes="200px" className="object-cover" unoptimized={/^https?:\/\//.test(value)} />
          ) : (
            <span className="flex h-full items-center justify-center px-3 text-center text-xs text-lb-soft">
              {optional ? "No picture — a navy card shows" : "No picture yet"}
            </span>
          )}
        </div>
        <div className="min-w-0 flex-1 space-y-2">
          <div className="flex flex-wrap gap-2">
            <SiteImageUploadButton settingKey="hero_slide_image" persist={false} label={value ? "Replace" : "Upload"} onUrl={onChange} className="h-9" />
            {value ? (
              <Button type="button" variant="ghost" size="sm" className="h-9" onClick={() => onChange("")}>
                <X className="h-3.5 w-3.5" /> Remove
              </Button>
            ) : null}
          </div>
          <Input value={value ?? ""} onChange={(e) => onChange(e.target.value)} placeholder="…or paste a picture link (https://…)" className="h-10" />
          {!optional ? <p className="m-0 text-xs text-lb-soft">Wide pictures work best (about 16:10, at least 1400 px wide).</p> : null}
        </div>
      </div>
    </div>
  );
}

function TextFields({ slide, set, titleHint, textHint }: { slide: HeroSlideConfig; set: (p: Partial<HeroSlideConfig>) => void; titleHint: string; textHint: string }) {
  return (
    <div className="grid gap-3 sm:grid-cols-2">
      <div className="space-y-1.5">
        <Label className="text-xs">Heading</Label>
        <Input value={slide.title ?? ""} maxLength={120} onChange={(e) => set({ title: e.target.value })} placeholder={titleHint} />
      </div>
      <div className="space-y-1.5">
        <Label className="text-xs">Short text</Label>
        <Input value={slide.text ?? ""} maxLength={240} onChange={(e) => set({ text: e.target.value })} placeholder={textHint} />
      </div>
    </div>
  );
}

function useOptions(enabled: boolean) {
  const campaigns = useQuery({
    queryKey: ["hero-opt-campaigns"],
    queryFn: () => financeApi.campaigns().then((r) => r.data.data ?? []),
    enabled,
    staleTime: 60_000,
  });
  const onSale = useQuery({
    queryKey: ["hero-opt-onsale"],
    queryFn: () => coursesApi.onSale(24).then((r) => r.data.data ?? []),
    enabled,
    staleTime: 60_000,
  });
  const programs = useQuery({ queryKey: ["hero-opt-programs"], queryFn: mentorshipApi.list, enabled, staleTime: 60_000 });
  const courses = useQuery({
    queryKey: ["hero-opt-courses"],
    queryFn: () => coursesApi.publicList(1, 100, "popular").then((r) => r.data.data ?? []),
    enabled,
    staleTime: 60_000,
  });
  return { campaigns: campaigns.data ?? [], onSale: onSale.data ?? [], programs: programs.data ?? [], courses: courses.data ?? [] };
}

function SlideCard({
  slide,
  index,
  count,
  set,
  move,
  remove,
  options,
}: {
  slide: HeroSlideConfig;
  index: number;
  count: number;
  set: (p: Partial<HeroSlideConfig>) => void;
  move: (d: -1 | 1) => void;
  remove: () => void;
  options: ReturnType<typeof useOptions>;
}) {
  const Icon = TYPE_ICONS[slide.type];
  const runningCampaigns = options.campaigns.filter((c) => c.state === "running" || c.state === "scheduled");
  const openPrograms = options.programs;
  return (
    <li className={cn("rounded-2xl border border-lb-line bg-lb-card p-4 shadow-sm sm:p-5", slide.hidden && "opacity-60")}>
      <div className="flex flex-wrap items-center gap-2">
        <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-lb-tint text-sm font-bold text-lb-accent">{index + 1}</span>
        <span className="inline-flex items-center gap-1.5 text-sm font-semibold text-lb-ink">
          <Icon className="h-4 w-4 text-lb-orange" /> {HERO_TYPE_LABELS[slide.type].label}
        </span>
        {slide.hidden ? <span className="rounded-full bg-lb-muted px-2 py-0.5 text-[11px] font-semibold text-lb-soft">Hidden</span> : null}
        <div className="ml-auto flex items-center gap-1">
          <Button type="button" variant="ghost" size="icon" className="h-9 w-9" disabled={index === 0} onClick={() => move(-1)} title="Move up" aria-label="Move up">
            <ArrowUp className="h-4 w-4" />
          </Button>
          <Button type="button" variant="ghost" size="icon" className="h-9 w-9" disabled={index === count - 1} onClick={() => move(1)} title="Move down" aria-label="Move down">
            <ArrowDown className="h-4 w-4" />
          </Button>
          <Button
            type="button"
            variant="ghost"
            size="icon"
            className="h-9 w-9"
            onClick={() => set({ hidden: !slide.hidden })}
            title={slide.hidden ? "Show on the site" : "Hide from the site"}
            aria-label={slide.hidden ? "Show on the site" : "Hide from the site"}
          >
            {slide.hidden ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
          </Button>
          <Button type="button" variant="ghost" size="icon" className="h-9 w-9 text-red-600 hover:bg-red-500/10 hover:text-red-600" onClick={remove} title="Remove slide" aria-label="Remove slide">
            <Trash2 className="h-4 w-4" />
          </Button>
        </div>
      </div>

      {/* what the slide shows */}
      <div className="mt-4 grid grid-cols-2 gap-2 lg:grid-cols-4" role="radiogroup" aria-label="What this slide shows">
        {(Object.keys(HERO_TYPE_LABELS) as HeroType[]).map((t) => {
          const TIcon = TYPE_ICONS[t];
          const on = slide.type === t;
          return (
            <button
              key={t}
              type="button"
              role="radio"
              aria-checked={on}
              onClick={() => set({ type: t, ref: undefined })}
              className={cn(
                "flex min-h-[44px] items-center gap-2 rounded-xl border px-3 py-2 text-left text-[13px] font-semibold transition-colors",
                on ? "border-lb-navy bg-lb-navy text-white dark:border-lb-orange dark:bg-lb-orange dark:text-lb-navy" : "border-lb-line text-lb-ink hover:bg-lb-muted",
              )}
            >
              <TIcon className={cn("h-4 w-4 shrink-0", on ? "text-lb-orange dark:text-lb-navy" : "text-lb-soft")} />
              {HERO_TYPE_LABELS[t].label}
            </button>
          );
        })}
      </div>
      <p className="m-0 mt-2 text-xs text-lb-soft">{HERO_TYPE_LABELS[slide.type].hint}</p>

      <div className="mt-4 space-y-4">
        {slide.type === "image" ? (
          <>
            <PictureField value={slide.image} onChange={(v) => set({ image: v })} />
            <div className="space-y-1.5">
              <Label className="text-xs">Opens when clicked (optional)</Label>
              <Input value={slide.link ?? ""} onChange={(e) => set({ link: e.target.value })} placeholder="/courses/graphic-design  or  https://…" />
            </div>
            <TextFields slide={slide} set={set} titleHint="Optional caption on the picture" textHint="Optional second line" />
          </>
        ) : null}

        {slide.type === "discount" ? (
          <>
            <div className="space-y-1.5">
              <Label className="text-xs">Which offer</Label>
              <select className={FIELD} value={slide.ref ?? ""} onChange={(e) => set({ ref: e.target.value || undefined })}>
                <option value="">Automatic — the biggest offer running now</option>
                {runningCampaigns.length ? (
                  <optgroup label="Campaigns">
                    {runningCampaigns.map((c) => (
                      <option key={c.id} value={`campaign:${c.id}`}>
                        {c.title} {c.state === "scheduled" ? "(starts later)" : ""}
                      </option>
                    ))}
                  </optgroup>
                ) : null}
                {options.onSale.length ? (
                  <optgroup label="Courses on sale now">
                    {options.onSale.map((c) => (
                      <option key={c.id} value={`course:${c.slug}`}>
                        {c.title}
                      </option>
                    ))}
                  </optgroup>
                ) : null}
              </select>
              <p className="m-0 text-xs text-lb-soft">When the offer ends, the slide hides by itself.</p>
            </div>
            <TextFields slide={slide} set={set} titleHint="The offer's own heading" textHint="The offer's own text" />
            <PictureField value={slide.image} onChange={(v) => set({ image: v })} optional />
          </>
        ) : null}

        {slide.type === "registration" ? (
          <>
            <div className="space-y-1.5">
              <Label className="text-xs">Which class</Label>
              <select className={FIELD} value={slide.ref ?? ""} onChange={(e) => set({ ref: e.target.value || undefined })}>
                <option value="">Choose a program or a course…</option>
                {openPrograms.length ? (
                  <optgroup label="Mentorship programs">
                    {openPrograms.map((p) => (
                      <option key={p.id} value={`mentorship:${p.slug}`}>
                        {p.title} {p.is_open ? "" : "(registration closed)"}
                      </option>
                    ))}
                  </optgroup>
                ) : null}
                {options.courses.length ? (
                  <optgroup label="Courses">
                    {options.courses.map((c) => (
                      <option key={c.id} value={`course:${c.slug}`}>
                        {c.title}
                      </option>
                    ))}
                  </optgroup>
                ) : null}
              </select>
              <p className="m-0 text-xs text-lb-soft">When the class registration closes or its seats are full, the slide stays and shows &ldquo;Registration closed&rdquo; (with the start day when it is later).</p>
            </div>
            <TextFields slide={slide} set={set} titleHint="The class name" textHint="The class's short description" />
            <PictureField value={slide.image} onChange={(v) => set({ image: v })} optional />
          </>
        ) : null}

        {slide.type === "leaderboard" ? (
          <>
            <div className="space-y-1.5">
              <Label className="text-xs">Period</Label>
              <div className="inline-flex gap-1 rounded-xl border border-lb-line bg-lb-card p-1">
                {(["week", "month"] as const).map((p) => (
                  <button
                    key={p}
                    type="button"
                    onClick={() => set({ period: p })}
                    className={cn(
                      "rounded-lg px-4 py-2 text-[13px] font-semibold",
                      (slide.period ?? "month") === p ? "bg-lb-navy text-white dark:bg-lb-orange dark:text-lb-navy" : "text-lb-soft hover:bg-lb-muted",
                    )}
                  >
                    {p === "week" ? "This week" : "This month"}
                  </button>
                ))}
              </div>
            </div>
            <TextFields slide={slide} set={set} titleHint={(slide.period ?? "month") === "week" ? "This week's top learner" : "This month's top learner"} textHint="Learn every day, earn points and see your name here." />
          </>
        ) : null}
      </div>
    </li>
  );
}

export function HeroSlidesEditor({ value, onChange }: { value: HeroSlideConfig[]; onChange: (v: HeroSlideConfig[]) => void }) {
  const options = useOptions(true);
  const setAt = (i: number, p: Partial<HeroSlideConfig>) => onChange(value.map((s, n) => (n === i ? { ...s, ...p } : s)));
  const move = (i: number, d: -1 | 1) => {
    const j = i + d;
    if (j < 0 || j >= value.length) return;
    const next = value.slice();
    [next[i], next[j]] = [next[j], next[i]];
    onChange(next);
  };
  const add = (type: HeroType) => onChange([...value, { id: newSlideId(), type, ...(type === "leaderboard" ? { period: "week" as const } : {}) }]);

  return (
    <div className="space-y-4">
      {value.length ? (
        <ol className="m-0 list-none space-y-4 p-0">
          {value.map((s, i) => (
            <SlideCard
              key={s.id}
              slide={s}
              index={i}
              count={value.length}
              set={(p) => setAt(i, p)}
              move={(d) => move(i, d)}
              remove={() => onChange(value.filter((_, n) => n !== i))}
              options={options}
            />
          ))}
        </ol>
      ) : (
        <p className="m-0 rounded-2xl border border-dashed border-lb-line p-8 text-center text-sm text-lb-soft">
          No slides — the home page shows the standard Laambad pictures. Add a slide below.
        </p>
      )}

      {value.length < MAX_HERO_SLIDES ? (
        <div className="rounded-2xl border border-dashed border-lb-line p-4">
          <p className="m-0 mb-3 text-sm font-semibold text-lb-ink">Add a slide</p>
          <div className="grid grid-cols-2 gap-2 lg:grid-cols-4">
            {(Object.keys(HERO_TYPE_LABELS) as HeroType[]).map((t) => {
              const TIcon = TYPE_ICONS[t];
              return (
                <button
                  key={t}
                  type="button"
                  onClick={() => add(t)}
                  className="flex min-h-[44px] items-center gap-2 rounded-xl border border-lb-line px-3 py-2 text-left text-[13px] font-semibold text-lb-ink transition-colors hover:border-lb-orange/60 hover:bg-lb-muted"
                >
                  <Plus className="h-4 w-4 shrink-0 text-lb-orange" />
                  <TIcon className="h-4 w-4 shrink-0 text-lb-soft" />
                  {HERO_TYPE_LABELS[t].label}
                </button>
              );
            })}
          </div>
        </div>
      ) : (
        <p className="m-0 text-xs text-lb-soft">At most {MAX_HERO_SLIDES} slides.</p>
      )}
    </div>
  );
}
