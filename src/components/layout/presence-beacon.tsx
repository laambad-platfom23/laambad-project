"use client";

import { useEffect } from "react";
import apiClient from "@/services/api/client";
import { useAuthStore } from "@/store/auth-store";

/**
 * A15 (Phase 2): while a signed-in page is open and visible, tell the server once a minute that the user is
 * here (and where) — the class discussions count everyone active on Laambad as "online".
 */
export function PresenceBeacon({ place }: { place: "learning" | "dashboard" | "live" | "chat" }) {
  const signedIn = useAuthStore((s) => !!s.user);
  useEffect(() => {
    if (!signedIn) return;
    let stopped = false;
    const ping = () => {
      if (stopped || document.visibilityState !== "visible") return;
      void apiClient.post("/api/v1/me/presence", { place }).catch(() => undefined);
    };
    ping();
    const id = window.setInterval(ping, 60_000);
    const onVisible = () => document.visibilityState === "visible" && ping();
    document.addEventListener("visibilitychange", onVisible);
    return () => {
      stopped = true;
      window.clearInterval(id);
      document.removeEventListener("visibilitychange", onVisible);
    };
  }, [signedIn, place]);
  return null;
}
