"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useQuery } from "@tanstack/react-query";
import { ChevronLeft, ChevronRight, Clock, X } from "lucide-react";
import { Dialog, DialogContent, DialogTitle } from "@/components/ui/dialog";
import { financeApi, type PublicCampaign } from "@/services/api/finance";
import { cn } from "@/lib/utils";

function useCampaigns() {
  return useQuery({
    queryKey: ["active-campaigns"],
    queryFn: () => financeApi.activeCampaigns().then((r) => r.data.data),
    staleTime: 60_000,
  });
}

function timeLeft(iso: string) {
  const ms = new Date(iso).getTime() - Date.now();
  if (ms <= 0) return "ends now";
  const d = Math.floor(ms / 86_400_000);
  const h = Math.floor((ms % 86_400_000) / 3_600_000);
  return d > 0 ? `${d} day${d === 1 ? "" : "s"} ${h} h left` : `${h} h ${Math.floor((ms % 3_600_000) / 60_000)} min left`;
}

/** A18: running campaigns as a slider on top of the home page (nothing when none is running). */
export function CampaignSlider() {
  const { data } = useCampaigns();
  const slides = (data ?? []).filter((c) => c.show_slider);
  const [i, setI] = useState(0);
  useEffect(() => {
    if (slides.length < 2) return;
    const t = setInterval(() => setI((x) => (x + 1) % slides.length), 7000);
    return () => clearInterval(t);
  }, [slides.length]);
  if (!slides.length) return null;
  const c = slides[i % slides.length];
  return (
    <section aria-label="Offers" className="relative overflow-hidden bg-gradient-to-r from-[#0B1F3A] via-[#13325c] to-[#E84A27] text-white">
      <div className="mx-auto flex max-w-7xl items-center gap-4 px-4 py-4 sm:px-6 sm:py-5">
        {c.image_url ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={c.image_url} alt="" className="hidden h-16 w-28 shrink-0 rounded-lg object-cover sm:block" />
        ) : c.percent_off ? (
          <span className="hidden h-16 w-20 shrink-0 items-center justify-center rounded-xl bg-white/15 text-2xl font-black sm:flex">−{c.percent_off}%</span>
        ) : null}
        <div className="min-w-0 flex-1">
          <p className="text-base font-bold leading-snug sm:text-lg">
            {c.percent_off ? <span className="mr-2 rounded-full bg-white px-2 py-0.5 text-sm font-black text-[#E84A27] sm:hidden">−{c.percent_off}%</span> : null}
            {c.headline}
          </p>
          {c.message ? <p className="line-clamp-2 text-sm text-white/85">{c.message}</p> : null}
          <p className="mt-0.5 flex items-center gap-1 text-xs text-white/70">
            <Clock className="h-3.5 w-3.5" /> {timeLeft(c.ends_at)}
          </p>
        </div>
        <Link
          href={c.cta_link}
          className="shrink-0 rounded-full bg-white px-4 py-2 text-sm font-bold text-[#0B1F3A] transition hover:bg-white/90"
          {...(c.cta_link.startsWith("http") ? { target: "_blank", rel: "noopener noreferrer" } : {})}
        >
          {c.cta_label}
        </Link>
        {slides.length > 1 ? (
          <div className="hidden shrink-0 items-center gap-1 md:flex">
            <button type="button" onClick={() => setI((x) => (x - 1 + slides.length) % slides.length)} className="rounded-full p-1.5 hover:bg-white/15" aria-label="Previous offer">
              <ChevronLeft className="h-4 w-4" />
            </button>
            <button type="button" onClick={() => setI((x) => (x + 1) % slides.length)} className="rounded-full p-1.5 hover:bg-white/15" aria-label="Next offer">
              <ChevronRight className="h-4 w-4" />
            </button>
          </div>
        ) : null}
      </div>
      {slides.length > 1 ? (
        <div className="absolute bottom-1.5 left-1/2 flex -translate-x-1/2 gap-1.5">
          {slides.map((s, k) => (
            <button
              key={s.id}
              type="button"
              onClick={() => setI(k)}
              className={cn("h-1.5 rounded-full transition-all", k === i % slides.length ? "w-5 bg-white" : "w-1.5 bg-white/50")}
              aria-label={`Offer ${k + 1}`}
            />
          ))}
        </div>
      ) : null}
    </section>
  );
}

const SEEN_KEY = "laambad-campaign-popups-seen";

/** A18: a campaign's pop-up, once per visitor (remembered in this browser). */
export function CampaignPopup() {
  const { data } = useCampaigns();
  const [open, setOpen] = useState<PublicCampaign | null>(null);
  useEffect(() => {
    const c = (data ?? []).find((x) => x.show_popup);
    if (!c) return;
    let seen: string[] = [];
    try {
      seen = JSON.parse(localStorage.getItem(SEEN_KEY) || "[]");
    } catch {
      seen = [];
    }
    if (seen.includes(c.id)) return;
    const t = setTimeout(() => setOpen(c), 2500);
    return () => clearTimeout(t);
  }, [data]);
  const close = () => {
    if (open) {
      try {
        const seen = JSON.parse(localStorage.getItem(SEEN_KEY) || "[]");
        localStorage.setItem(SEEN_KEY, JSON.stringify([...new Set([...(Array.isArray(seen) ? seen : []), open.id])].slice(-30)));
      } catch {
        /* private mode: shown again next time */
      }
    }
    setOpen(null);
  };
  if (!open) return null;
  return (
    <Dialog open onOpenChange={(o) => !o && close()}>
      <DialogContent className="max-w-md overflow-hidden p-0">
        <button type="button" onClick={close} className="absolute right-3 top-3 z-10 rounded-full bg-black/30 p-1.5 text-white hover:bg-black/50" aria-label="Close">
          <X className="h-4 w-4" />
        </button>
        {open.image_url ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={open.image_url} alt="" className="h-48 w-full object-cover" />
        ) : (
          <div className="flex h-36 items-center justify-center bg-gradient-to-br from-[#0B1F3A] to-[#E84A27] text-5xl font-black text-white">
            {open.percent_off ? `−${open.percent_off}%` : "Laambad"}
          </div>
        )}
        <div className="space-y-3 p-6 text-center">
          <DialogTitle className="text-xl font-bold">{open.headline}</DialogTitle>
          {open.message ? <p className="text-sm text-muted-foreground">{open.message}</p> : null}
          <p className="flex items-center justify-center gap-1 text-xs text-muted-foreground">
            <Clock className="h-3.5 w-3.5" /> {timeLeft(open.ends_at)}
          </p>
          <Link href={open.cta_link} onClick={close} className="inline-flex rounded-full bg-[#E84A27] px-6 py-2.5 text-sm font-bold text-white hover:bg-[#D03F1F]">
            {open.cta_label}
          </Link>
        </div>
      </DialogContent>
    </Dialog>
  );
}
