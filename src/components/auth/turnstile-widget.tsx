"use client";

/**
 * C3: the Cloudflare Turnstile widget on the sign-up forms. It draws nothing when the site key is unset
 * (the server then skips the check too). A token works once: reset the widget after every sign-up attempt.
 *
 *   const bot = useTurnstile();
 *   …
 *   if (bot.missing) return toast.error(TURNSTILE_MISSING);
 *   await authApi.register({ …, turnstile_token: bot.token }).finally(bot.reset);
 *   …
 *   <TurnstileWidget bot={bot} />
 */
import { useCallback, useEffect, useRef, useState } from "react";
import { cn } from "@/lib/utils";

const SITE_KEY = process.env.NEXT_PUBLIC_TURNSTILE_SITE_KEY?.trim() || "";
const SCRIPT_SRC = "https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit";

export const TURNSTILE_MISSING = "Please complete the security check";

type TurnstileApi = {
  render: (
    el: HTMLElement,
    opts: {
      sitekey: string;
      action?: string;
      theme?: "auto" | "light" | "dark";
      size?: "normal" | "flexible" | "compact";
      callback: (token: string) => void;
      "expired-callback": () => void;
      "error-callback": () => void;
    },
  ) => string;
  reset: (id: string) => void;
  remove: (id: string) => void;
};

declare global {
  interface Window {
    turnstile?: TurnstileApi;
  }
}

let scriptLoad: Promise<TurnstileApi> | null = null;

function loadTurnstile(): Promise<TurnstileApi> {
  if (window.turnstile) return Promise.resolve(window.turnstile);
  scriptLoad ??= new Promise<TurnstileApi>((resolve, reject) => {
    const script = document.createElement("script");
    script.src = SCRIPT_SRC;
    script.async = true;
    script.onload = () => (window.turnstile ? resolve(window.turnstile) : reject(new Error("turnstile missing")));
    script.onerror = () => {
      scriptLoad = null;
      script.remove();
      reject(new Error("turnstile script failed to load"));
    };
    document.head.appendChild(script);
  });
  return scriptLoad;
}

export type TurnstileState = {
  /** the current one-time token, or undefined */
  token: string | undefined;
  /** true when the check is on and has no token yet */
  missing: boolean;
  /** gets a fresh token for the next attempt */
  reset: () => void;
  /** internal: the widget reports here */
  setToken: (t: string | undefined) => void;
  /** internal: bumped by reset() so the widget re-runs */
  resetCount: number;
};

export function useTurnstile(): TurnstileState {
  const [token, setToken] = useState<string | undefined>();
  const [resetCount, setResetCount] = useState(0);
  const reset = useCallback(() => {
    setToken(undefined);
    setResetCount((n) => n + 1);
  }, []);
  return { token, missing: !!SITE_KEY && !token, reset, setToken, resetCount };
}

export function TurnstileWidget({ bot, className }: { bot: TurnstileState; className?: string }) {
  const box = useRef<HTMLDivElement>(null);
  const widgetId = useRef<string | null>(null);
  const [failed, setFailed] = useState(false);
  const { setToken, resetCount } = bot;

  useEffect(() => {
    if (!SITE_KEY || !box.current) return;
    let cancelled = false;
    const el = box.current;
    loadTurnstile()
      .then((ts) => {
        if (cancelled) return;
        widgetId.current = ts.render(el, {
          sitekey: SITE_KEY,
          action: "register",
          theme: "auto",
          size: "flexible",
          callback: (t) => setToken(t),
          "expired-callback": () => setToken(undefined),
          "error-callback": () => setToken(undefined),
        });
      })
      .catch(() => !cancelled && setFailed(true));
    return () => {
      cancelled = true;
      if (widgetId.current && window.turnstile) window.turnstile.remove(widgetId.current);
      widgetId.current = null;
      setToken(undefined); // a removed widget's token is never refreshed: do not send it later
    };
  }, [setToken]);

  useEffect(() => {
    if (resetCount && widgetId.current && window.turnstile) window.turnstile.reset(widgetId.current);
  }, [resetCount]);

  if (!SITE_KEY) return null;
  return (
    <div className={cn("min-h-[65px]", className)}>
      <div ref={box} />
      {failed && (
        <p className="m-0 mt-1 text-xs text-destructive" role="alert">
          The security check could not load. Check your connection and reload the page.
        </p>
      )}
    </div>
  );
}
