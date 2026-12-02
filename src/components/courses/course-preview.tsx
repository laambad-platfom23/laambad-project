"use client";

import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { Loader2, Play, PlayCircle, VideoOff } from "lucide-react";
import apiClient from "@/services/api/client";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { promoEmbed } from "@/components/courses/promo-video-button";
import { cn } from "@/lib/utils";

/**
 * A38 — course previews like Udemy: the course's promo clip plays in place of its cover image, and the lessons
 * marked "Free preview" can be watched by anyone (signed in or not) before enrolling.
 */

export type PreviewItem = { kind: "promo"; url: string; title: string } | { kind: "lesson"; id: string; title: string; duration?: string };

type LessonPreview = { title: string; provider: string; otp?: string; playback_info?: string; url?: string };

function Frame({ src, title, video }: { src: string; title: string; video?: boolean }) {
  return video ? (
    <video src={src} controls autoPlay className="absolute inset-0 h-full w-full bg-black" />
  ) : (
    <iframe
      src={src}
      title={title}
      className="absolute inset-0 h-full w-full border-0"
      allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; fullscreen"
      allowFullScreen
    />
  );
}

/** Plays one preview: the promo clip (its link) or a free preview lesson (fetched from the server). */
export function PreviewPlayer({ item, className }: { item: PreviewItem; className?: string }) {
  const lessonId = item.kind === "lesson" ? item.id : null;
  const q = useQuery({
    queryKey: ["lesson-preview", lessonId],
    queryFn: () => apiClient.get<LessonPreview>(`/api/lessons/${lessonId}/preview`).then((r) => r.data),
    enabled: !!lessonId,
    // a VdoCipher OTP is short-lived and one per view
    staleTime: 0,
    gcTime: 0,
    retry: false,
    refetchOnWindowFocus: false,
  });
  const shell = cn("relative aspect-video w-full overflow-hidden bg-black", className);
  if (item.kind === "promo") {
    const e = promoEmbed(item.url);
    return <div className={shell}>{e ? <Frame src={e.src} title={item.title} video={e.kind === "video"} /> : null}</div>;
  }
  if (q.isLoading) {
    return (
      <div className={cn(shell, "flex items-center justify-center")}>
        <Loader2 className="h-8 w-8 animate-spin text-white/70" aria-label="Loading video" />
      </div>
    );
  }
  const d = q.data;
  if (!d) {
    return (
      <div className={cn(shell, "flex flex-col items-center justify-center gap-2 px-6 text-center text-sm text-white/80")}>
        <VideoOff className="h-7 w-7 text-white/60" aria-hidden /> This preview could not be started — try again in a moment.
      </div>
    );
  }
  if (d.provider === "vdocipher" && d.otp && d.playback_info) {
    const src = `https://player.vdocipher.com/v2/?otp=${encodeURIComponent(d.otp)}&playbackInfo=${encodeURIComponent(d.playback_info)}`;
    return (
      <div className={shell}>
        <Frame src={src} title={d.title} />
      </div>
    );
  }
  const e = d.url ? promoEmbed(d.url) : null;
  return <div className={shell}>{e ? <Frame src={e.src} title={d.title} video={e.kind === "video"} /> : null}</div>;
}

/** The "Preview this course" window: the player on top, then the promo and every free sample lesson. */
export function CoursePreviewDialog({
  open,
  onOpenChange,
  courseTitle,
  items,
  start,
}: {
  open: boolean;
  onOpenChange: (o: boolean) => void;
  courseTitle: string;
  items: PreviewItem[];
  start?: PreviewItem;
}) {
  const [picked, setPicked] = useState<PreviewItem | null>(null);
  const current = picked ?? start ?? items[0];
  const key = (i: PreviewItem) => (i.kind === "promo" ? "promo" : i.id);
  return (
    <Dialog
      open={open}
      onOpenChange={(o) => {
        if (!o) setPicked(null);
        onOpenChange(o);
      }}
    >
      <DialogContent className="max-h-[94vh] max-w-3xl overflow-y-auto p-0">
        <DialogHeader className="px-5 pt-5">
          <DialogDescription className="text-xs font-semibold uppercase tracking-wider text-brand-orange">Course preview</DialogDescription>
          <DialogTitle className="text-lg leading-snug">{courseTitle}</DialogTitle>
        </DialogHeader>
        <div className="px-5">{open && current ? <PreviewPlayer key={key(current)} item={current} className="rounded-xl" /> : null}</div>
        {items.length > 1 ? (
          <div className="px-5 pb-5">
            <p className="mb-2 mt-1 text-sm font-semibold">Free sample videos</p>
            <ul className="divide-y rounded-xl border">
              {items.map((i) => {
                const active = current && key(current) === key(i);
                return (
                  <li key={key(i)}>
                    <button
                      type="button"
                      onClick={() => setPicked(i)}
                      className={cn("flex w-full items-center gap-3 px-3 py-2.5 text-left text-sm transition hover:bg-muted", active && "bg-brand-navy/[0.06] font-semibold dark:bg-white/10")}
                    >
                      <PlayCircle className={cn("h-5 w-5 shrink-0", active ? "text-brand-orange" : "text-muted-foreground")} aria-hidden />
                      <span className="min-w-0 flex-1 truncate">{i.title}</span>
                      {i.kind === "lesson" && i.duration ? <span className="shrink-0 text-xs text-muted-foreground">{i.duration}</span> : null}
                    </button>
                  </li>
                );
              })}
            </ul>
          </div>
        ) : (
          <div className="pb-5" />
        )}
      </DialogContent>
    </Dialog>
  );
}

/** The orange "Preview" chip of a free lesson in the curriculum. */
export function PreviewChip({ onClick }: { onClick: () => void }) {
  return (
    <button
      type="button"
      onClick={onClick}
      className="inline-flex shrink-0 items-center gap-1 rounded-full bg-brand-orange px-2.5 py-0.5 text-[11px] font-bold text-white transition hover:bg-brand-orange-hover"
    >
      <Play className="h-3 w-3 fill-white" aria-hidden /> Preview
    </button>
  );
}
