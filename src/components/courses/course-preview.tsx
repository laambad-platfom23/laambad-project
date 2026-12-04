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

function Frame({ src, title, video, onPortrait }: { src: string; title: string; video?: boolean; onPortrait?: (p: boolean) => void }) {
  return video ? (
    <video
      src={src}
      controls
      autoPlay
      playsInline
      className="absolute inset-0 h-full w-full bg-black object-contain"
      // A45: a vertical clip (phone video) gets a 9:16 frame
      onLoadedMetadata={(e) => onPortrait?.(e.currentTarget.videoHeight > e.currentTarget.videoWidth)}
    />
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
  const [portraitVideo, setPortraitVideo] = useState(false);
  const promo = item.kind === "promo" ? promoEmbed(item.url) : null;
  const lessonEmbed = q.data?.url ? promoEmbed(q.data.url) : null;
  // A45: vertical clips (Shorts / phone videos) are shown 9:16 and no taller than the screen allows
  const portrait = !!promo?.portrait || !!lessonEmbed?.portrait || portraitVideo;
  const shell = cn(
    "relative overflow-hidden bg-black",
    portrait ? "mx-auto aspect-[9/16] h-[min(70vh,640px)] max-w-full" : "aspect-video w-full",
    className
  );
  if (item.kind === "promo") {
    const e = promo;
    return <div className={shell}>{e ? <Frame src={e.src} title={item.title} video={e.kind === "video"} onPortrait={setPortraitVideo} /> : null}</div>;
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
  const e = lessonEmbed;
  return <div className={shell}>{e ? <Frame src={e.src} title={d.title} video={e.kind === "video"} onPortrait={setPortraitVideo} /> : null}</div>;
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
      {/* A45: on a phone the window uses the whole width and the video goes edge to edge */}
      <DialogContent className="max-h-[92dvh] w-[calc(100vw-1rem)] max-w-3xl gap-3 overflow-y-auto p-0 sm:w-full sm:gap-4">
        <DialogHeader className="px-4 pr-12 pt-4 text-left sm:px-5 sm:pt-5">
          <DialogDescription className="text-xs font-semibold uppercase tracking-wider text-brand-orange">Course preview</DialogDescription>
          <DialogTitle className="text-lg leading-snug">{courseTitle}</DialogTitle>
        </DialogHeader>
        <div className="sm:px-5">{open && current ? <PreviewPlayer key={key(current)} item={current} className="sm:rounded-xl" /> : null}</div>
        {items.length > 1 ? (
          <div className="px-3 pb-4 sm:px-5 sm:pb-5">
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
