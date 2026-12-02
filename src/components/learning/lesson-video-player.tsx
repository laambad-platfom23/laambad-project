"use client";

import { useEffect, useRef, type ReactNode } from "react";
import { cn } from "@/lib/utils";
import { VdoCipherPlayer } from "@/components/learning/vdocipher-player";
import { WatchTracker } from "@/components/learning/watch-tracker";
import { parseVdoCipherEmbed, safeHttpUrl, vdoVideoIdFromEmbed } from "@/lib/vdocipher-embed";

function youtubeVideoId(raw: string): string | null {
  const input = raw.trim();
  if (!input) return null;
  try {
    const u = input.includes("://") ? new URL(input) : new URL("https://" + input.replace(/^\/\//, ""));
    if (u.hostname === "youtu.be" || u.hostname.endsWith(".youtu.be")) {
      const id = u.pathname.replace(/^\//, "").split("/")[0];
      return /^[\w-]{11}$/.test(id) ? id : null;
    }
    if (u.hostname.includes("youtube.com") || u.hostname.includes("youtube-nocookie.com")) {
      const v = u.searchParams.get("v");
      if (v && /^[\w-]{11}$/.test(v)) return v;
      const embed = u.pathname.match(/\/embed\/([\w-]{11})/);
      if (embed?.[1]) return embed[1];
      const shorts = u.pathname.match(/\/shorts\/([\w-]{11})/);
      if (shorts?.[1]) return shorts[1];
    }
  } catch {
    /* ignore */
  }
  if (/^[\w-]{11}$/.test(input)) return input;
  return null;
}

function vimeoVideoId(raw: string): string | null {
  const input = raw.trim();
  if (!input) return null;
  try {
    const u = input.includes("://") ? new URL(input) : new URL("https://" + input);
    if (u.hostname.includes("vimeo.com")) {
      const m = u.pathname.match(/\/(?:video\/)?(\d+)/);
      if (m?.[1]) return m[1];
    }
  } catch {
    /* ignore */
  }
  const d = input.match(/(\d{6,})/);
  return d?.[1] ?? null;
}

function loomEmbedUrl(raw: string): string | null {
  const input = raw.trim();
  if (!input) return null;
  try {
    const u = input.includes("://") ? new URL(input) : new URL("https://" + input);
    if (u.hostname.includes("loom.com")) {
      const share = u.pathname.match(/\/share\/([a-zA-Z0-9]+)/);
      if (share?.[1]) return `https://www.loom.com/embed/${share[1]}`;
      const embed = u.pathname.match(/\/embed\/([a-zA-Z0-9]+)/);
      if (embed?.[1]) return `https://www.loom.com/embed/${embed[1]}`;
    }
  } catch {
    /* ignore */
  }
  return null;
}

type ShellProps = {
  fillHeight?: boolean;
  className?: string;
  children: ReactNode;
};

function VideoShell({ fillHeight, className, children }: ShellProps) {
  if (fillHeight) {
    return (
      <div
        className={cn(
          "relative h-full min-h-[10rem] w-full min-w-0 overflow-hidden rounded-xl bg-black shadow-lg",
          className,
        )}
      >
        {children}
      </div>
    );
  }
  return (
    <div className={cn("aspect-video w-full overflow-hidden rounded-xl bg-black shadow-lg", className)}>{children}</div>
  );
}

type Props = {
  videoProvider?: string;
  videoUrl?: string;
  title?: string;
  className?: string;
  /** Fill parent height (flex layout) instead of fixed 16:9 — use with a sized container. */
  fillHeight?: boolean;
  /** Needed for VdoCipher lessons (the server issues the playback OTP per lesson). */
  lessonId?: string;
  /** Called once when the learner reaches the end of the video (VdoCipher and direct files). */
  onEnded?: () => void;
  /** A2: share of the video really played (0–100) — VdoCipher, direct files and YouTube. */
  onWatched?: (percent: number) => void;
};

export function LessonVideoPlayer({ videoProvider, videoUrl, title, className, fillHeight, lessonId, onEnded, onWatched }: Props) {
  const url = (videoUrl ?? "").trim();
  const provider = (videoProvider ?? "").toLowerCase().trim();

  // Phase 2: a VdoCipher video given as its embed code / player link plays straight in VdoCipher's player
  const vdoEmbed = provider === "vdocipher" ? parseVdoCipherEmbed(url) : null;
  // A36: when the embed holds the video ID, everybody (staff too) plays it through a fresh per-viewer OTP:
  // the name / e-mail watermark and the domain lock. The embed itself is only the fallback.
  if (vdoEmbed && lessonId && vdoVideoIdFromEmbed(vdoEmbed)) {
    return (
      <VdoCipherPlayer
        key={lessonId}
        lessonId={lessonId}
        title={title}
        className={className}
        onEnded={onEnded}
        onWatched={onWatched}
        fallbackSrc={vdoEmbed}
      />
    );
  }
  if (vdoEmbed) {
    return (
      <VideoShell fillHeight={fillHeight} className={className}>
        <iframe
          title={title || "Lesson video"}
          src={vdoEmbed}
          className={fillHeight ? "absolute inset-0 h-full w-full border-0" : "h-full w-full border-0"}
          allow="encrypted-media; fullscreen; autoplay; picture-in-picture"
          allowFullScreen
          referrerPolicy="strict-origin-when-cross-origin"
        />
      </VideoShell>
    );
  }
  if (provider === "vdocipher" && lessonId) {
    return (
      <VdoCipherPlayer
        key={lessonId}
        lessonId={lessonId}
        title={title}
        className={className}
        onEnded={onEnded}
        onWatched={onWatched}
      />
    );
  }
  const iframeClass = fillHeight ? "absolute inset-0 h-full w-full border-0" : "h-full w-full";

  if (!url) {
    return (
      <div
        className={cn(
          "flex w-full items-center justify-center rounded-xl border border-dashed text-center text-sm",
          fillHeight ? "h-full min-h-[10rem] flex-1" : "aspect-video",
          "border-border bg-muted text-muted-foreground",
          "dark:border-white/30 dark:bg-brand-navy-deep/80 dark:text-[#c4d4f4]",
          className,
        )}
      >
        <div className="px-6">
          <p className="font-medium text-foreground dark:text-white">No video for this lesson</p>
          <p className="mt-1 text-xs dark:text-[#c4d4f4]/80">Instructor can add a video URL in the curriculum.</p>
        </div>
      </div>
    );
  }

  if (provider === "youtube" || url.includes("youtube.com") || url.includes("youtu.be")) {
    const id = youtubeVideoId(url);
    if (!id) {
      return <UnsupportedVideo fillHeight={fillHeight} className={className} />;
    }
    return (
      <VideoShell fillHeight={fillHeight} className={className}>
        <YouTubeTracked key={id} videoId={id} title={title} className={iframeClass} onWatched={onWatched} />
      </VideoShell>
    );
  }

  if (provider === "vimeo" || url.includes("vimeo.com")) {
    const id = vimeoVideoId(url);
    if (!id) return <UnsupportedVideo fillHeight={fillHeight} className={className} />;
    return (
      <VideoShell fillHeight={fillHeight} className={className}>
        <iframe
          title={title || "Lesson video"}
          src={`https://player.vimeo.com/video/${id}`}
          className={iframeClass}
          allow="autoplay; fullscreen; picture-in-picture"
          allowFullScreen
        />
      </VideoShell>
    );
  }

  if (provider === "loom") {
    const embed = loomEmbedUrl(url) || (url.includes("loom.com/embed") ? safeHttpUrl(url) : null);
    if (!embed) return <UnsupportedVideo fillHeight={fillHeight} className={className} />;
    return (
      <VideoShell fillHeight={fillHeight} className={className}>
        <iframe title={title || "Lesson video"} src={embed} className={iframeClass} allowFullScreen />
      </VideoShell>
    );
  }

  if (provider === "embed") {
    // only a web address may be framed (never "javascript:" / "data:")
    const safe = safeHttpUrl(url);
    if (!safe) return <UnsupportedVideo fillHeight={fillHeight} className={className} />;
    return (
      <VideoShell fillHeight={fillHeight} className={className}>
        <iframe title={title || "Lesson"} src={safe} className={iframeClass} allowFullScreen />
      </VideoShell>
    );
  }

  if (provider === "direct" || /\.(mp4|webm|ogg)(\?|$)/i.test(url)) {
    return (
      <VideoShell fillHeight={fillHeight} className={className}>
        <DirectVideoTracked
          key={url}
          src={url}
          className={fillHeight ? "absolute inset-0 h-full w-full object-contain" : "h-full w-full"}
          onEnded={onEnded}
          onWatched={onWatched}
        />
      </VideoShell>
    );
  }

  const yt = youtubeVideoId(url);
  if (yt) {
    return (
      <VideoShell fillHeight={fillHeight} className={className}>
        <YouTubeTracked key={yt} videoId={yt} title={title} className={iframeClass} onWatched={onWatched} />
      </VideoShell>
    );
  }

  return <UnsupportedVideo fillHeight={fillHeight} className={className} />;
}

function UnsupportedVideo({ className, fillHeight }: { className?: string; fillHeight?: boolean }) {
  return (
    <div
      className={cn(
        "flex w-full items-center justify-center rounded-xl border px-4 text-center text-sm",
        fillHeight ? "h-full min-h-[10rem] flex-1" : "aspect-video",
        "border-border bg-muted/50 text-muted-foreground",
        "dark:border-white/30 dark:bg-brand-navy/70 dark:text-[#c4d4f4]",
        className,
      )}
    >
      Could not load this video URL. Check the link in the curriculum.
    </div>
  );
}

/** Direct file (<video>): counts the seconds really played. */
function DirectVideoTracked({
  src,
  className,
  onEnded,
  onWatched,
}: {
  src: string;
  className: string;
  onEnded?: () => void;
  onWatched?: (percent: number) => void;
}) {
  const cbRef = useRef(onWatched);
  cbRef.current = onWatched;
  const tracker = useRef<WatchTracker | null>(null);
  if (!tracker.current) tracker.current = new WatchTracker((p) => cbRef.current?.(p));
  return (
    <video
      className={className}
      controls
      playsInline
      preload="metadata"
      src={src}
      onTimeUpdate={(e) => tracker.current?.tick(e.currentTarget.currentTime, e.currentTarget.duration)}
      onSeeking={() => tracker.current?.seek()}
      onEnded={() => {
        tracker.current?.ended();
        onEnded?.();
      }}
    >
      <track kind="captions" />
    </video>
  );
}

// ---- YouTube IFrame API (https://www.youtube.com/iframe_api): position polled once per second
type YTPlayer = {
  getCurrentTime: () => number;
  getDuration: () => number;
  getPlayerState: () => number;
  destroy: () => void;
};
type YTStatic = { Player: new (el: HTMLIFrameElement, opts: { events?: Record<string, (e: { data: number }) => void> }) => YTPlayer };

let ytPromise: Promise<YTStatic | null> | null = null;
function loadYouTubeApi(): Promise<YTStatic | null> {
  const w = window as unknown as { YT?: YTStatic & { loaded?: number }; onYouTubeIframeAPIReady?: () => void };
  if (w.YT?.Player) return Promise.resolve(w.YT);
  if (!ytPromise) {
    ytPromise = new Promise((resolve) => {
      const prev = w.onYouTubeIframeAPIReady;
      w.onYouTubeIframeAPIReady = () => {
        prev?.();
        resolve(w.YT ?? null);
      };
      const s = document.createElement("script");
      s.src = "https://www.youtube.com/iframe_api";
      s.async = true;
      s.onerror = () => {
        ytPromise = null;
        resolve(null);
      };
      document.head.appendChild(s);
    });
  }
  return ytPromise;
}

function YouTubeTracked({
  videoId,
  title,
  className,
  onWatched,
}: {
  videoId: string;
  title?: string;
  className: string;
  onWatched?: (percent: number) => void;
}) {
  const ref = useRef<HTMLIFrameElement>(null);
  const cbRef = useRef(onWatched);
  cbRef.current = onWatched;
  useEffect(() => {
    const iframe = ref.current;
    if (!iframe) return;
    let cancelled = false;
    let player: YTPlayer | null = null;
    let timer: ReturnType<typeof setInterval> | null = null;
    const tracker = new WatchTracker((p) => cbRef.current?.(p));
    loadYouTubeApi().then((YT) => {
      if (cancelled || !YT) return;
      try {
        player = new YT.Player(iframe, {
          events: {
            onStateChange: (e) => {
              if (e.data === 0) tracker.ended(); // ENDED
            },
          },
        });
        timer = setInterval(() => {
          try {
            if (player && player.getPlayerState?.() === 1) tracker.tick(player.getCurrentTime(), player.getDuration());
          } catch {
            /* player not ready */
          }
        }, 1000);
      } catch {
        // API unavailable: the learner can still press "Complete"
      }
    });
    return () => {
      cancelled = true;
      if (timer) clearInterval(timer);
    };
  }, [videoId]);
  const origin = typeof window !== "undefined" ? window.location.origin : "";
  return (
    <iframe
      ref={ref}
      title={title || "Lesson video"}
      src={`https://www.youtube-nocookie.com/embed/${videoId}?rel=0&enablejsapi=1${origin ? `&origin=${encodeURIComponent(origin)}` : ""}`}
      className={className}
      allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share"
      allowFullScreen
    />
  );
}
