"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useQuery } from "@tanstack/react-query";
import { ArrowRight, ChevronLeft, ChevronRight, Clock, Sparkles, X } from "lucide-react";
import { Dialog, DialogContent, DialogTitle } from "@/components/ui/dialog";
import { financeApi, type PublicCampaign } from "@/services/api/finance";
import { cn } from "@/lib/utils";
import { offBadge, offText } from "@/lib/campaign-label";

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

/** A22: a live countdown to the end of the offer (days · hours · minutes · seconds) */
function useCountdown(iso: string) {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const t = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(t);
  }, []);
  const ms = Math.max(0, new Date(iso).getTime() - now);
  return {
    d: Math.floor(ms / 86_400_000),
    h: Math.floor((ms % 86_400_000) / 3_600_000),
    m: Math.floor((ms % 3_600_000) / 60_000),
    s: Math.floor((ms % 60_000) / 1000),
  };
}

function Countdown({ iso, tone, compact }: { iso: string; tone: "dark" | "light"; compact?: boolean }) {
  const t = useCountdown(iso);
  const cells: [number, string][] = [
    [t.d, "days"],
    [t.h, "hrs"],
    [t.m, "min"],
    [t.s, "sec"],
  ];
  if (compact) {
    return (
      <span className="inline-flex items-center gap-1 font-mono text-xs font-bold tabular-nums">
        <Clock className="h-3.5 w-3.5" />
        {t.d > 0 ? `${t.d}d ` : ""}
        {String(t.h).padStart(2, "0")}:{String(t.m).padStart(2, "0")}:{String(t.s).padStart(2, "0")}
      </span>
    );
  }
  return (
    <div className="flex items-center gap-1.5" aria-label={timeLeft(iso)}>
      {cells.map(([v, l]) => (
        <span
          key={l}
          className={cn(
            "flex min-w-[3rem] flex-col items-center rounded-xl px-2 py-1.5 backdrop-blur",
            tone === "dark" ? "bg-white/10 ring-1 ring-white/20" : "bg-white ring-1 ring-[#0B1F3A]/10 shadow-sm dark:bg-white/10"
          )}
        >
          <span className="text-lg font-extrabold leading-none tabular-nums sm:text-xl">{String(v).padStart(2, "0")}</span>
          <span className={cn("mt-0.5 text-[9px] font-semibold uppercase tracking-wider", tone === "dark" ? "text-white/70" : "text-muted-foreground")}>{l}</span>
        </span>
      ))}
    </div>
  );
}

/** A18: running campaigns as a slider on top of the home page (nothing when none is running). */
export function CampaignSlider() {
  const { data } = useCampaigns();
  const slides = (data ?? []).filter((c) => c.show_slider);
  const [i, setI] = useState(0);
  const [paused, setPaused] = useState(false);
  useEffect(() => {
    if (slides.length < 2 || paused) return;
    const t = setInterval(() => setI((x) => (x + 1) % slides.length), 7000);
    return () => clearInterval(t);
  }, [slides.length, paused]);
  if (!slides.length) return null;
  const index = i % slides.length;
  return (
    <div onMouseEnter={() => setPaused(true)} onMouseLeave={() => setPaused(false)}>
      <CampaignSlide key={slides[index].id} c={slides[index]} count={slides.length} index={index} go={(k) => setI(((k % slides.length) + slides.length) % slides.length)} />
    </div>
  );
}

/** One slide in its design — also the live preview in the campaign editor. */
export function CampaignSlide({ c, count = 1, index = 0, go }: { c: PublicCampaign; count?: number; index?: number; go?: (k: number) => void }) {
  const style = c.slider_style === "light" || c.slider_style === "image" || c.slider_style === "strip" ? c.slider_style : "gradient";
  const badge = offBadge(c);
  const ext = c.cta_link.startsWith("http") ? { target: "_blank", rel: "noopener noreferrer" } : {};
  const nav = count > 1 && !!go;
  const arrows = (dark: boolean) =>
    nav ? (
      <div className="hidden items-center gap-1.5 md:flex">
        {[-1, 1].map((d) => (
          <button
            key={d}
            type="button"
            onClick={() => go!(index + d)}
            className={cn("flex h-9 w-9 items-center justify-center rounded-full transition", dark ? "bg-white/10 hover:bg-white/20" : "bg-[#0B1F3A]/5 hover:bg-[#0B1F3A]/10 dark:bg-white/10")}
            aria-label={d < 0 ? "Previous offer" : "Next offer"}
          >
            {d < 0 ? <ChevronLeft className="h-4 w-4" /> : <ChevronRight className="h-4 w-4" />}
          </button>
        ))}
      </div>
    ) : null;
  const dots = (dark: boolean) =>
    nav ? (
      <div className="flex gap-1.5">
        {Array.from({ length: count }, (_, k) => (
          <button
            key={k}
            type="button"
            onClick={() => go!(k)}
            className={cn("h-1.5 rounded-full transition-all", k === index ? "w-6 bg-[#E84A27]" : cn("w-1.5", dark ? "bg-white/40" : "bg-[#0B1F3A]/20"))}
            aria-label={`Offer ${k + 1}`}
          />
        ))}
      </div>
    ) : null;
  const cta = (cls: string) => (
    <Link href={c.cta_link} className={cn("group inline-flex items-center gap-2 rounded-full px-6 py-3 text-sm font-bold shadow-lg transition", cls)} {...ext}>
      {c.cta_label}
      <ArrowRight className="h-4 w-4 transition group-hover:translate-x-0.5" />
    </Link>
  );

  if (style === "strip") {
    return (
      <section aria-label="Offers" className="relative overflow-hidden bg-gradient-to-r from-[#E84A27] via-[#ff6a3d] to-[#E84A27] text-white animate-in fade-in duration-500">
        <div className="relative mx-auto flex max-w-7xl flex-wrap items-center justify-center gap-x-4 gap-y-1.5 px-4 py-2.5 text-center sm:px-6">
          {badge ? <span className="rounded-full bg-white px-2.5 py-0.5 text-xs font-black text-[#E84A27] shadow-sm">{badge}</span> : null}
          <span className="text-sm font-bold">{c.headline}</span>
          <span className="rounded-full bg-black/15 px-2.5 py-0.5">
            <Countdown iso={c.ends_at} tone="dark" compact />
          </span>
          <Link href={c.cta_link} className="inline-flex items-center gap-1 rounded-full bg-[#0B1F3A] px-3.5 py-1 text-xs font-bold transition hover:bg-[#13325c]" {...ext}>
            {c.cta_label} <ArrowRight className="h-3.5 w-3.5" />
          </Link>
          {nav ? <span className="ml-1">{dots(true)}</span> : null}
        </div>
      </section>
    );
  }

  if (style === "image" && c.image_url) {
    return (
      <section aria-label="Offers" className="relative overflow-hidden bg-[#0B1F3A] text-white animate-in fade-in duration-500">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={c.image_url} alt="" className="absolute inset-0 h-full w-full scale-105 object-cover" />
        <div className="absolute inset-0 bg-gradient-to-r from-[#0B1F3A] via-[#0B1F3A]/80 to-[#0B1F3A]/10" />
        <div className="relative mx-auto flex min-h-[300px] max-w-7xl flex-col justify-center gap-4 px-4 py-10 sm:min-h-[340px] sm:px-6">
          {badge ? (
            <span className="w-fit rounded-full bg-[#E84A27] px-4 py-1.5 text-lg font-black shadow-[0_10px_30px_-10px_rgba(232,74,39,1)]">{badge}</span>
          ) : null}
          <h2 className="max-w-2xl text-3xl font-extrabold leading-tight sm:text-5xl">{c.headline}</h2>
          {c.message ? <p className="max-w-xl text-base text-white/85 sm:text-lg">{c.message}</p> : null}
          <Countdown iso={c.ends_at} tone="dark" />
          <div className="flex flex-wrap items-center gap-4">
            {cta("bg-[#E84A27] text-white hover:bg-[#d63f1e]")}
            {dots(true)}
            <span className="ml-auto">{arrows(true)}</span>
          </div>
        </div>
      </section>
    );
  }

  const light = style === "light";
  return (
    <section
      aria-label="Offers"
      className={cn(
        "relative overflow-hidden animate-in fade-in duration-500",
        light
          ? "border-b border-[#E84A27]/15 bg-gradient-to-br from-[#FFF4EE] via-white to-[#FFE7DC] text-[#0B1F3A] dark:from-[#0B1F3A] dark:via-[#0d2645] dark:to-[#0B1F3A] dark:text-white"
          : "bg-gradient-to-br from-[#0B1F3A] via-[#13325c] to-[#0B1F3A] text-white"
      )}
    >
      {/* decoration */}
      <div className={cn("pointer-events-none absolute -right-20 -top-24 h-72 w-72 rounded-full blur-3xl", light ? "bg-[#E84A27]/20" : "bg-[#E84A27]/40")} />
      <div className={cn("pointer-events-none absolute -bottom-24 left-1/3 h-64 w-64 rounded-full blur-3xl", light ? "bg-[#0B1F3A]/10" : "bg-[#ff8a66]/20")} />
      <div
        className="pointer-events-none absolute inset-0 opacity-[0.07]"
        style={{ backgroundImage: "radial-gradient(currentColor 1px, transparent 1px)", backgroundSize: "18px 18px" }}
      />
      <div className="relative mx-auto grid max-w-7xl items-center gap-6 px-4 py-8 sm:px-6 md:grid-cols-[1fr_auto] md:py-10">
        <div className="min-w-0 space-y-3.5">
          <div className="flex flex-wrap items-center gap-2">
            <span className={cn("inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-xs font-bold uppercase tracking-wider", light ? "bg-[#E84A27]/10 text-[#E84A27]" : "bg-white/10 text-[#FF8A66]")}>
              <Sparkles className="h-3.5 w-3.5" /> Limited offer
            </span>
            {badge ? <span className="rounded-full bg-[#E84A27] px-3 py-1 text-xs font-black text-white md:hidden">{badge}</span> : null}
          </div>
          <h2 className="text-2xl font-extrabold leading-tight sm:text-4xl">{c.headline}</h2>
          {c.message ? <p className={cn("max-w-2xl text-sm sm:text-base", light ? "text-[#0B1F3A]/75 dark:text-white/80" : "text-white/80")}>{c.message}</p> : null}
          <Countdown iso={c.ends_at} tone={light ? "light" : "dark"} />
          <div className="flex flex-wrap items-center gap-4 pt-1">
            {cta(light ? "bg-[#E84A27] text-white hover:bg-[#d63f1e]" : "bg-white text-[#0B1F3A] hover:bg-white/90")}
            {dots(!light)}
            <span className="ml-auto md:hidden">{arrows(!light)}</span>
          </div>
        </div>
        <div className="hidden items-center gap-5 md:flex">
          {c.image_url ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={c.image_url} alt="" className="h-44 w-72 rounded-2xl object-cover shadow-2xl ring-4 ring-white/20" />
          ) : badge ? (
            <div className="relative flex h-40 w-40 items-center justify-center">
              <div className="absolute inset-0 animate-[spin_18s_linear_infinite] rounded-full border-2 border-dashed border-[#E84A27]/60" />
              <div className="flex h-32 w-32 flex-col items-center justify-center rounded-full bg-gradient-to-br from-[#E84A27] to-[#ff8a66] text-white shadow-[0_20px_45px_-15px_rgba(232,74,39,1)]">
                <span className="text-3xl font-black leading-none">{badge}</span>
                <span className="mt-1 text-[10px] font-bold uppercase tracking-widest text-white/85">{c.discount_type === "fixed_price" ? "only" : "off"}</span>
              </div>
            </div>
          ) : null}
          {arrows(!light)}
        </div>
      </div>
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
  const big = offBadge(c) ?? "Laambad";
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
          {offText(c) ? (
            <span className="inline-block rounded-full bg-[#E84A27]/10 px-3 py-1 text-xs font-bold text-[#E84A27]">{offText(c)}</span>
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
