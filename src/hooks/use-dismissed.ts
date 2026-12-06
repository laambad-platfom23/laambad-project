"use client";

import { useCallback, useEffect, useState } from "react";

/**
 * A56: a banner the visitor closed stays closed in this browser for `days` (per key).
 * Starts "not closed" so the page renders the same on the server; reads the browser after mount.
 * Storage can be missing (private window): then the banner only closes for this visit.
 */
export function useDismissed(key: string, days = 7) {
  const [closed, setClosed] = useState(false);
  useEffect(() => {
    try {
      const at = Number(localStorage.getItem(key) || 0);
      if (at && Date.now() - at < days * 86_400_000) setClosed(true);
    } catch {
      /* no storage: shown */
    }
  }, [key, days]);
  const close = useCallback(() => {
    setClosed(true);
    try {
      localStorage.setItem(key, String(Date.now()));
    } catch {
      /* no storage: closed for this visit only */
    }
  }, [key]);
  return [closed, close] as const;
}
