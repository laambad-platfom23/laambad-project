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

type Look = { section: string; text: string; sub: string; badge: string; cta: string; arrow: string; dot: string; dotOff: string; pad: string };

/** A20: the look of one slide (the admin picks it per campaign) */
const SLIDE_LOOK: Record<string, Look> = {
  gradient: {
    section: "bg-gradient-to-r from-[#0B1F3A] via-[#13325c] to-[#E84A27] text-white",
    text: "text-white",
    sub: "text-white/85",
    badge: "bg-white/15 text-white",
    cta: "bg-white text-[#0B1F3A] hover:bg-white/90",
    arrow: "hover:bg-white/15",
    dot: "bg-white",
    dotOff: "bg-white/50",
    pad: "py-4 sm:py-5",
  },
  light: {
    section:
      "border-b border-[#E84A27]/20 bg-gradient-to-r from-[#FFF4EE] via-white to-[#FFF4EE] text-[#0B1F3A] dark:from-[#0B1F3A] dark:via-[#0d2645] dark:to-[#0B1F3A] dark:text-white",
    text: "",
    sub: "text-[#0B1F3A]/75 dark:text-white/80",
    badge: "bg-[#E84A27] text-white",
    cta: "bg-[#E84A27] text-white hover:bg-[#D03F1F]",
    arrow: "hover:bg-[#0B1F3A]/10 dark:hover:bg-white/15",
    dot: "bg-[#E84A27]",
    dotOff: "bg-[#E84A27]/30",
    pad: "py-4 sm:py-5",
  },
  image: {
    section: "bg-[#0B1F3A] text-white",
    text: "text-white",
    sub: "text-white/90",
    badge: "bg-[#E84A27] text-white",
    cta: "bg-[#E84A27] text-white hover:bg-[#D03F1F]",
    arrow: "hover:bg-white/15",
    dot: "bg-white",
    dotOff: "bg-white/50",
    pad: "py-8 sm:py-12",
  },
  strip: {
    section: "bg-[#E84A27] text-white",
    text: "text-white",
    sub: "text-white/90",
    badge: "bg-white text-[#E84A27]",
    cta: "bg-[#0B1F3A] text-white hover:bg-[#0B1F3A]/85",
    arrow: "hover:bg-white/15",
    dot: "bg-white",
    dotOff: "bg-white/50",
    pad: "py-2",
  },
};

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
  const index = i % slides.length;
  return (
    <CampaignSlide
      c={slides[index]}
      count={slides.length}
      index={index}
      go={(k) => setI(((k % slides.length) + slides.length) % slides.length)}
    />
  );
}

/** One slide in its design — also the live preview in the campaign editor. */
export function CampaignSlide({ c, count = 1, index = 0, go }: { c: PublicCampaign; count?: number; index?: number; go?: (k: number) => void }) {
  const style = c.slider_style && SLIDE_LOOK[c.slider_style] ? c.slider_style : "gradient";
  const look = SLIDE_LOOK[style];
  const strip = style === "strip";
  const bgImage = style === "image" && !!c.image_url;
  const ext = c.cta_link.startsWith("http") ? { target: "_blank", rel: "noopener noreferrer" } : {};
  const nav = count > 1 && !!go && !strip;
  return (
    <section aria-label="Offers" className={cn("relative overflow-hidden", look.section)}>
      {bgImage ? (
        <>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={c.image_url!} alt="" className="absolute inset-0 h-full w-full object-cover" />
          <div className="absolute inset-0 bg-gradient-to-r from-[#0B1F3A]/95 via-[#0B1F3A]/70 to-[#0B1F3A]/20" />
        </>
      ) : null}
      <div className={cn("relative mx-auto flex max-w-7xl items-center gap-4 px-4 sm:px-6", look.pad, strip && "justify-center gap-3 text-center")}>
        {!strip && !bgImage && c.image_url ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={c.image_url} alt="" className="hidden h-16 w-28 shrink-0 rounded-lg object-cover sm:block" />
        ) : !strip && !bgImage && c.percent_off ? (
          <span className={cn("hidden h-16 w-20 shrink-0 items-center justify-center rounded-xl text-2xl font-black sm:flex", look.badge)}>
            −{c.percent_off}%
          </span>
        ) : null}
        <div className={cn("min-w-0", strip ? "flex flex-wrap items-center justify-center gap-x-3 gap-y-0.5" : "flex-1")}>
          <p className={cn("font-bold leading-snug", strip ? "text-sm" : bgImage ? "text-xl sm:text-3xl" : "text-base sm:text-lg", look.text)}>
            {c.percent_off ? (
              <span className={cn("mr-2 rounded-full px-2 py-0.5 text-sm font-black", look.badge, !strip && !bgImage && "sm:hidden")}>
                −{c.percent_off}%
              </span>
            ) : null}
            {c.headline}
          </p>
          {c.message && !strip ? (
            <p className={cn("line-clamp-2 text-sm", bgImage && "mt-1 max-w-xl sm:text-base", look.sub)}>{c.message}</p>
          ) : null}
          <p className={cn("flex items-center gap-1 text-xs", !strip && "mt-0.5", look.sub)}>
            <Clock className="h-3.5 w-3.5" /> {timeLeft(c.ends_at)}
          </p>
          {bgImage ? (
            <Link href={c.cta_link} className={cn("mt-3 inline-flex rounded-full px-5 py-2.5 text-sm font-bold transition", look.cta)} {...ext}>
              {c.cta_label}
            </Link>
          ) : null}
        </div>
        {!bgImage ? (
          <Link
            href={c.cta_link}
            className={cn("shrink-0 rounded-full font-bold transition", strip ? "px-3 py-1 text-xs" : "px-4 py-2 text-sm", look.cta)}
            {...ext}
          >
            {c.cta_label}
          </Link>
        ) : null}
        {nav ? (
          <div className="hidden shrink-0 items-center gap-1 md:flex">
            <button type="button" onClick={() => go!(index - 1)} className={cn("rounded-full p-1.5", look.arrow)} aria-label="Previous offer">
              <ChevronLeft className="h-4 w-4" />
            </button>
            <button type="button" onClick={() => go!(index + 1)} className={cn("rounded-full p-1.5", look.arrow)} aria-label="Next offer">
              <ChevronRight className="h-4 w-4" />
            </button>
          </div>
        ) : null}
      </div>
      {nav ? (
        <div className="absolute bottom-1.5 left-1/2 flex -translate-x-1/2 gap-1.5">
          {Array.from({ length: count }, (_, k) => (
            <button
              key={k}
              type="button"
              onClick={() => go!(k)}
              className={cn("h-1.5 rounded-full transition-all", k === index ? cn("w-5", look.dot) : cn("w-1.5", look.dotOff))}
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
      <DialogContent className={cn("overflow-hidden p-0", open.popup_style === "split" ? "max-w-2xl" : "max-w-md")}>
        <button
          type="button"
          onClick={close}
          className="absolute right-3 top-3 z-10 rounded-full bg-black/30 p-1.5 text-white hover:bg-black/50"
          aria-label="Close"
        >
          <X className="h-4 w-4" />
        </button>
        <CampaignPopupBody c={open} onAction={close} />
      </DialogContent>
    </Dialog>
  );
}

/** A20: the pop-up in its design — also the live preview in the campaign editor (preview = no Dialog around it). */
export function CampaignPopupBody({ c, onAction, preview }: { c: PublicCampaign; onAction?: () => void; preview?: boolean }) {
  const style = c.popup_style ?? "classic";
  const big = c.percent_off ? `−${c.percent_off}%` : "Laambad";
  const Title = preview ? "h3" : DialogTitle;
  const cta = (cls: string) => (
    <Link href={c.cta_link} onClick={onAction} className={cn("inline-flex rounded-full px-6 py-2.5 text-sm font-bold transition", cls)}>
      {c.cta_label}
    </Link>
  );
  const time = (cls = "justify-center text-muted-foreground") => (
    <p className={cn("flex items-center gap-1 text-xs", cls)}>
      <Clock className="h-3.5 w-3.5" /> {timeLeft(c.ends_at)}
    </p>
  );
  if (style === "split") {
    return (
      <div className="grid sm:grid-cols-2">
        {c.image_url ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={c.image_url} alt="" className="h-44 w-full object-cover sm:h-full" />
        ) : (
          <div className="flex h-44 items-center justify-center bg-gradient-to-br from-[#E84A27] to-[#FF8A66] text-5xl font-black text-white sm:h-full sm:min-h-[16rem]">
            {big}
          </div>
        )}
        <div className="space-y-3 p-6 text-left">
          {c.percent_off ? (
            <span className="inline-block rounded-full bg-[#E84A27]/10 px-3 py-1 text-xs font-bold text-[#E84A27]">{c.percent_off}% off</span>
          ) : null}
          <Title className="text-2xl font-bold leading-tight">{c.headline}</Title>
          {c.message ? <p className="text-sm text-muted-foreground">{c.message}</p> : null}
          {time("text-muted-foreground")}
          {cta("bg-[#0B1F3A] text-white hover:bg-[#0B1F3A]/85 dark:bg-white dark:text-[#0B1F3A]")}
        </div>
      </div>
    );
  }
  if (style === "dark") {
    return (
      <div className="space-y-3 bg-[#0B1F3A] p-8 text-center text-white">
        {c.image_url ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={c.image_url} alt="" className="mx-auto h-28 w-28 rounded-2xl object-cover ring-4 ring-white/10" />
        ) : null}
        <p className="bg-gradient-to-r from-[#FF8A66] to-[#E84A27] bg-clip-text text-6xl font-black text-transparent">{big}</p>
        <Title className="text-xl font-bold text-white">{c.headline}</Title>
        {c.message ? <p className="text-sm text-white/75">{c.message}</p> : null}
        {time("justify-center text-white/60")}
        {cta("bg-[#E84A27] text-white hover:bg-[#D03F1F]")}
      </div>
    );
  }
  if (style === "coupon") {
    return (
      <div className="bg-[#FFF4EE] p-5 dark:bg-[#0B1F3A]">
        <div className="relative rounded-2xl border-2 border-dashed border-[#E84A27] bg-white p-6 text-center dark:bg-[#061528]">
          <span className="absolute -left-3 top-1/2 h-6 w-6 -translate-y-1/2 rounded-full bg-[#FFF4EE] dark:bg-[#0B1F3A]" />
          <span className="absolute -right-3 top-1/2 h-6 w-6 -translate-y-1/2 rounded-full bg-[#FFF4EE] dark:bg-[#0B1F3A]" />
          <p className="text-xs font-semibold uppercase tracking-[0.2em] text-[#E84A27]">Special offer</p>
          <p className="my-2 text-5xl font-black text-[#0B1F3A] dark:text-white">{big}</p>
          <Title className="text-lg font-bold">{c.headline}</Title>
          {c.message ? <p className="mt-1 text-sm text-muted-foreground">{c.message}</p> : null}
          <div className="my-3 border-t border-dashed border-[#E84A27]/40" />
          {time()}
          <div className="mt-3">{cta("bg-[#E84A27] text-white hover:bg-[#D03F1F]")}</div>
        </div>
      </div>
    );
  }
  return (
    <>
      {c.image_url ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img src={c.image_url} alt="" className="h-48 w-full object-cover" />
      ) : (
        <div className="flex h-36 items-center justify-center bg-gradient-to-br from-[#0B1F3A] to-[#E84A27] text-5xl font-black text-white">{big}</div>
      )}
      <div className="space-y-3 p-6 text-center">
        <Title className="text-xl font-bold">{c.headline}</Title>
        {c.message ? <p className="text-sm text-muted-foreground">{c.message}</p> : null}
        {time()}
        {cta("bg-[#E84A27] text-white hover:bg-[#D03F1F]")}
      </div>
    </>
  );
}
