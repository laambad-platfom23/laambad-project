"use client";

import { useState } from "react";
import { PlayCircle } from "lucide-react";
import { Dialog, DialogContent, DialogTitle } from "@/components/ui/dialog";

/** YouTube / Vimeo links become their embed player; a video file plays in <video>; anything else in a frame. */
export function promoEmbed(url: string): { kind: "iframe" | "video"; src: string } | null {
  try {
    const u = new URL(url);
    if (u.protocol !== "https:") return null;
    const host = u.hostname.replace(/^www\./, "");
    if (host === "youtu.be") return { kind: "iframe", src: `https://www.youtube-nocookie.com/embed/${u.pathname.slice(1)}?rel=0` };
    if (host.endsWith("youtube.com")) {
      const id = u.searchParams.get("v") || u.pathname.match(/\/(embed|shorts|live)\/([^/?]+)/)?.[2];
      return id ? { kind: "iframe", src: `https://www.youtube-nocookie.com/embed/${id}?rel=0` } : null;
    }
    if (host === "vimeo.com") {
      const id = u.pathname.match(/\/(\d+)/)?.[1];
      return id ? { kind: "iframe", src: `https://player.vimeo.com/video/${id}` } : null;
    }
    if (/\.(mp4|webm|ogg|mov)$/i.test(u.pathname)) return { kind: "video", src: url };
    return { kind: "iframe", src: url };
  } catch {
    return null;
  }
}

/** A25: "Watch preview" — the course's promotional video in a dialog. */
export function PromoVideoButton({ url, title }: { url: string; title: string }) {
  const [open, setOpen] = useState(false);
  const embed = promoEmbed(url);
  if (!embed) return null;
  return (
    <>
      <button
        type="button"
        onClick={() => setOpen(true)}
        className="inline-flex items-center gap-2 rounded-full bg-white/95 px-4 py-2 text-sm font-bold text-brand-navy shadow-lg transition hover:bg-white hover:shadow-xl"
      >
        <PlayCircle className="h-5 w-5 text-brand-orange" /> Watch preview
      </button>
      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent className="max-w-4xl overflow-hidden border-0 bg-black p-0">
          <DialogTitle className="sr-only">Preview: {title}</DialogTitle>
          <div className="aspect-video w-full">
            {open ? (
              embed.kind === "video" ? (
                <video src={embed.src} controls autoPlay className="h-full w-full" />
              ) : (
                <iframe
                  src={embed.src}
                  title={`Preview: ${title}`}
                  className="h-full w-full"
                  allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; fullscreen"
                  allowFullScreen
                />
              )
            ) : null}
          </div>
        </DialogContent>
      </Dialog>
    </>
  );
}
