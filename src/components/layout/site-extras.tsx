"use client";

import { useEffect, useState } from "react";
import { usePathname, useSearchParams } from "next/navigation";
import Script from "next/script";
import { MessageCircle } from "lucide-react";
import { LAAMBAD_CONTACT } from "@/lib/laambad-contact";

const CONSENT_KEY = "lb_consent";

function readConsent(): "granted" | "denied" | null {
  try {
    const v = localStorage.getItem(CONSENT_KEY);
    return v === "granted" || v === "denied" ? v : null;
  } catch {
    return null;
  }
}

/** A38: the footer's "Cookie settings" opens the cookie note again. */
export const COOKIE_SETTINGS_EVENT = "lb-cookie-settings";

/**
 * A25 — marketing analytics. A38: opt-out (the owner's choice): when an admin set a Meta Pixel / Google
 * Analytics ID, the scripts load by default; a small note tells visitors once and lets them turn it off
 * (remembered in this browser; "Cookie settings" in the footer opens it again). Page views on every route change.
 */
export function MarketingAnalytics() {
  const pathname = usePathname();
  const [ids, setIds] = useState<{ pixel: string; ga: string } | null>(null);
  // "denied" until the stored choice is read, so nothing loads for a visitor who turned it off
  const [consent, setConsent] = useState<"granted" | "denied" | null>("denied");
  const [note, setNote] = useState(false);
  useEffect(() => {
    const saved = readConsent();
    setConsent(saved);
    setNote(saved === null);
    const reopen = () => setNote(true);
    window.addEventListener(COOKIE_SETTINGS_EVENT, reopen);
    fetch("/api/v1/public/site-settings")
      .then((r) => (r.ok ? r.json() : null))
      .then((j) => {
        const d = (j?.data ?? j ?? {}) as Record<string, string>;
        const pixel = /^\d{5,20}$/.test(d.meta_pixel_id ?? "") ? d.meta_pixel_id : "";
        const ga = /^G-[A-Z0-9]{4,16}$/.test(d.ga_measurement_id ?? "") ? d.ga_measurement_id : "";
        if (pixel || ga) setIds({ pixel, ga });
      })
      .catch(() => undefined);
    return () => window.removeEventListener(COOKIE_SETTINGS_EVENT, reopen);
  }, []);
  // page views on client-side navigation (the first one is sent by the init snippets)
  useEffect(() => {
    const w = window as Window & { fbq?: (...a: unknown[]) => void; gtag?: (...a: unknown[]) => void };
    w.fbq?.("track", "PageView");
    if (ids?.ga) w.gtag?.("event", "page_view", { page_path: pathname });
  }, [pathname, ids?.ga]);
  if (!ids) return null;
  const decide = (v: "granted" | "denied") => {
    try {
      localStorage.setItem(CONSENT_KEY, v);
    } catch {
      /* private mode */
    }
    setConsent(v);
    setNote(false);
    // turning it off stops the scripts that already run in this page: reload once
    if (v === "denied" && consent !== "denied") window.location.reload();
  };
  const on = consent !== "denied";
  return (
    <>
      {on && ids.pixel ? (
        <Script id="meta-pixel" strategy="afterInteractive">
          {`!function(f,b,e,v,n,t,s){if(f.fbq)return;n=f.fbq=function(){n.callMethod?n.callMethod.apply(n,arguments):n.queue.push(arguments)};if(!f._fbq)f._fbq=n;n.push=n;n.loaded=!0;n.version='2.0';n.queue=[];t=b.createElement(e);t.async=!0;t.src=v;s=b.getElementsByTagName(e)[0];s.parentNode.insertBefore(t,s)}(window,document,'script','https://connect.facebook.net/en_US/fbevents.js');fbq('init','${ids.pixel}');fbq('track','PageView');`}
        </Script>
      ) : null}
      {on && ids.ga ? (
        <>
          <Script src={`https://www.googletagmanager.com/gtag/js?id=${ids.ga}`} strategy="afterInteractive" />
          <Script id="ga4" strategy="afterInteractive">
            {`window.dataLayer=window.dataLayer||[];function gtag(){dataLayer.push(arguments);}window.gtag=gtag;gtag('js',new Date());gtag('config','${ids.ga}',{send_page_view:false});gtag('event','page_view',{page_path:location.pathname});`}
          </Script>
        </>
      ) : null}
      {note ? (
        <div className="fixed inset-x-3 bottom-3 z-[70] mx-auto max-w-xl rounded-2xl border bg-white p-4 text-sm text-brand-navy shadow-2xl dark:bg-[#0c1829] dark:text-white sm:inset-x-auto sm:left-4">
          <p className="font-semibold">Cookies on Laambad</p>
          <p className="mt-1 text-muted-foreground">
            We use cookies to measure visits and improve our ads (Meta and Google). {on ? "They are on" : "They are off"} — you can change this at any time, the site works the same.{" "}
            <a href="/privacy" className="underline">
              Privacy policy
            </a>
          </p>
          <div className="mt-3 flex justify-end gap-2">
            <button type="button" onClick={() => decide(on ? "denied" : "granted")} className="h-9 rounded-lg border px-3 font-semibold hover:bg-muted">
              {on ? "Turn off" : "Turn on"}
            </button>
            <button type="button" onClick={() => decide(on ? "granted" : "denied")} className="h-9 rounded-lg bg-brand-orange px-4 font-semibold text-white hover:bg-brand-orange-hover">
              OK
            </button>
          </div>
        </div>
      ) : null}
    </>
  );
}

/** A25 — affiliate links (?ref=CODE): count the visit once per session and remember the code for 30 days. */
export function ReferralCapture() {
  const sp = useSearchParams();
  const ref = sp.get("ref");
  useEffect(() => {
    const code = String(ref ?? "").trim().toLowerCase();
    if (!/^[a-z0-9-]{3,32}$/.test(code)) return;
    document.cookie = `lb_ref=${code}; Max-Age=${30 * 86400}; Path=/; SameSite=Lax${location.protocol === "https:" ? "; Secure" : ""}`;
    try {
      if (sessionStorage.getItem(`lb_ref_seen:${code}`)) return;
      sessionStorage.setItem(`lb_ref_seen:${code}`, "1");
    } catch {
      /* private mode: still count */
    }
    void fetch("/api/affiliate/click", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ code }) }).catch(() => undefined);
  }, [ref]);
  return null;
}

/** A25 — WhatsApp support button on the public pages (not inside the dashboard, a lesson or a book). */
export function WhatsappSupport() {
  const pathname = usePathname() ?? "/";
  if (/^\/(dashboard|learn|admin|login|register|forgot-password|verify-email)(\/|$)/.test(pathname) || /\/read$/.test(pathname)) return null;
  const text = encodeURIComponent("Salaan Laambad, waxaan u baahanahay caawimaad.");
  return (
    <a
      href={`${LAAMBAD_CONTACT.whatsappUrl}?text=${text}`}
      target="_blank"
      rel="noopener noreferrer"
      aria-label="Chat with Laambad support on WhatsApp"
      title="WhatsApp support"
      className="group fixed bottom-5 right-5 z-[60] flex h-14 w-14 items-center justify-center rounded-full bg-[#25D366] text-white shadow-[0_10px_30px_-8px_rgba(37,211,102,0.8)] transition hover:scale-105 print:hidden"
    >
      <MessageCircle className="h-7 w-7" fill="currentColor" />
      <span className="pointer-events-none absolute right-16 hidden whitespace-nowrap rounded-lg bg-brand-navy px-3 py-1.5 text-sm font-semibold opacity-0 shadow-lg transition group-hover:opacity-100 sm:block">
        Need help? Chat with us
      </span>
    </a>
  );
}
