"use client";

import { useEffect, useRef, useState } from "react";
import { Loader2, Mic, Pause, Play, SendHorizontal, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { cn } from "@/lib/utils";

const MAX_SECONDS = 180;

/** the best format this browser records: Opus in WebM (Chrome, Android, Firefox), else MP4/AAC (iPhone Safari) */
function pickMime() {
  if (typeof MediaRecorder === "undefined") return null;
  for (const m of ["audio/webm;codecs=opus", "audio/webm", "audio/mp4", "audio/ogg;codecs=opus"]) {
    if (MediaRecorder.isTypeSupported?.(m)) return m;
  }
  return "";
}

export const fmtSeconds = (s: number) => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, "0")}`;

/**
 * A19 — voice message for the class chat: tap the mic, speak (max 3 minutes), then send or delete.
 * `children` is shown while not recording (the text box); the recorder takes its place while recording.
 */
export function VoiceRecorder({
  disabled,
  onSend,
  showMic = true,
  children,
}: {
  disabled?: boolean;
  /** show the microphone button (hidden while the person is typing) */
  showMic?: boolean;
  onSend: (audio: Blob, seconds: number, ext: string) => Promise<void>;
  children: React.ReactNode;
}) {
  const [state, setState] = useState<"idle" | "recording" | "sending">("idle");
  const [seconds, setSeconds] = useState(0);
  const rec = useRef<MediaRecorder | null>(null);
  const chunks = useRef<Blob[]>([]);
  const stream = useRef<MediaStream | null>(null);
  const timer = useRef<ReturnType<typeof setInterval> | null>(null);
  const started = useRef(0);
  const cancelled = useRef(false);

  const cleanup = () => {
    if (timer.current) clearInterval(timer.current);
    timer.current = null;
    stream.current?.getTracks().forEach((t) => t.stop());
    stream.current = null;
    rec.current = null;
  };
  useEffect(() => cleanup, []);

  const start = async () => {
    const mime = pickMime();
    if (mime === null || !navigator.mediaDevices?.getUserMedia) {
      toast.error("Voice messages are not supported in this browser");
      return;
    }
    try {
      stream.current = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: true, noiseSuppression: true } });
    } catch (e) {
      const name = (e as { name?: string })?.name;
      if (name === "NotFoundError" || name === "OverconstrainedError") toast.error("No microphone was found on this device");
      else if (name === "NotReadableError") toast.error("The microphone is being used by another app — close it and try again");
      else
        toast.error("Microphone blocked", {
          description: "Allow the microphone for laambad.online: tap the 🔒 icon next to the address, turn Microphone on, then try again.",
          duration: 9000,
        });
      return;
    }
    const r = new MediaRecorder(stream.current, { ...(mime ? { mimeType: mime } : {}), audioBitsPerSecond: 48_000 });
    chunks.current = [];
    cancelled.current = false;
    r.ondataavailable = (e) => e.data.size && chunks.current.push(e.data);
    r.onstop = async () => {
      const secs = Math.max(1, Math.round((Date.now() - started.current) / 1000));
      const type = r.mimeType || mime || "audio/webm";
      cleanup();
      if (cancelled.current) {
        setState("idle");
        return;
      }
      const blob = new Blob(chunks.current, { type });
      const ext = type.includes("mp4") ? "m4a" : type.includes("ogg") ? "ogg" : "webm";
      setState("sending");
      try {
        await onSend(blob, Math.min(secs, MAX_SECONDS), ext);
      } finally {
        setState("idle");
        setSeconds(0);
      }
    };
    rec.current = r;
    started.current = Date.now();
    setSeconds(0);
    r.start(1000);
    setState("recording");
    timer.current = setInterval(() => {
      const s = Math.round((Date.now() - started.current) / 1000);
      setSeconds(s);
      if (s >= MAX_SECONDS) rec.current?.stop();
    }, 250);
  };

  const stopAndSend = () => rec.current?.stop();
  const cancel = () => {
    cancelled.current = true;
    rec.current?.stop();
  };

  if (state === "idle") {
    return (
      <>
        {children}
        {showMic ? (
        <button
          type="button"
          onClick={start}
          disabled={disabled}
          className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-brand text-white shadow transition hover:bg-brand-hover disabled:opacity-50"
          aria-label="Record a voice message"
          title="Record a voice message"
        >
          <Mic className="h-5 w-5" />
        </button>
        ) : null}
      </>
    );
  }
  return (
    <div className="flex flex-1 items-center gap-2">
      <button
        type="button"
        onClick={cancel}
        disabled={state === "sending"}
        className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full text-[#54656f] hover:bg-black/5 disabled:opacity-50 dark:text-[#8696a0] dark:hover:bg-white/5"
        aria-label="Delete the recording"
      >
        <Trash2 className="h-5 w-5" />
      </button>
      <div className="flex min-h-[44px] flex-1 items-center gap-3 rounded-3xl bg-white px-4 dark:bg-[#2a3942]">
        <span className={cn("h-2.5 w-2.5 shrink-0 rounded-full bg-red-500", state === "recording" && "animate-pulse")} />
        <span className="font-mono text-sm tabular-nums text-foreground">{fmtSeconds(seconds)}</span>
        <span className="truncate text-xs text-muted-foreground">{state === "sending" ? "Sending…" : `Recording — max ${MAX_SECONDS / 60} min`}</span>
      </div>
      <button
        type="button"
        onClick={stopAndSend}
        disabled={state === "sending"}
        className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-brand text-white shadow transition hover:bg-brand-hover disabled:opacity-60"
        aria-label="Send the voice message"
      >
        {state === "sending" ? <Loader2 className="h-5 w-5 animate-spin" /> : <SendHorizontal className="h-5 w-5" />}
      </button>
    </div>
  );
}

/** A19 — a voice message in a chat bubble: play / pause, progress, length. */
export function VoiceNote({ src, seconds, mine }: { src: string; seconds: number | null; mine: boolean }) {
  const audio = useRef<HTMLAudioElement | null>(null);
  const [playing, setPlaying] = useState(false);
  const [pos, setPos] = useState(0);
  const total = seconds || 0;
  return (
    <div className="mb-1 mt-0.5 flex min-w-[210px] items-center gap-2.5">
      <audio
        ref={audio}
        src={src}
        preload="metadata"
        onTimeUpdate={(e) => setPos(e.currentTarget.currentTime)}
        onEnded={() => {
          setPlaying(false);
          setPos(0);
        }}
        onPause={() => setPlaying(false)}
        onPlay={() => setPlaying(true)}
      />
      <button
        type="button"
        onClick={() => (playing ? audio.current?.pause() : void audio.current?.play())}
        className={cn("flex h-9 w-9 shrink-0 items-center justify-center rounded-full", mine ? "bg-brand-navy text-white" : "bg-brand text-white")}
        aria-label={playing ? "Pause" : "Play voice message"}
      >
        {playing ? <Pause className="h-4 w-4" /> : <Play className="ml-0.5 h-4 w-4" />}
      </button>
      <div className="min-w-0 flex-1">
        <div
          className="h-1.5 cursor-pointer overflow-hidden rounded-full bg-black/10 dark:bg-white/15"
          onClick={(e) => {
            const a = audio.current;
            if (!a || !total) return;
            const r = e.currentTarget.getBoundingClientRect();
            a.currentTime = ((e.clientX - r.left) / r.width) * total;
          }}
        >
          <div className="h-full rounded-full bg-brand" style={{ width: `${total ? Math.min(100, (pos / total) * 100) : 0}%` }} />
        </div>
        <p className="mt-1 flex items-center gap-1 text-[11px] text-muted-foreground">
          <Mic className="h-3 w-3" /> {fmtSeconds(playing || pos ? pos : total)}
        </p>
      </div>
    </div>
  );
}
