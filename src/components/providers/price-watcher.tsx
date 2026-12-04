"use client";

/**
 * A45 — prices without refreshing the page. Every 30 s (and when the tab comes back into view) the page asks
 * the server for its "price version"; when a campaign, a sale price, a book / diploma / exam-prep price changes
 * — or a campaign starts or ends — the version changes and every price on the open page is fetched again.
 */
import { useEffect, useRef } from "react";
import { useQueryClient } from "@tanstack/react-query";
import apiClient from "@/services/api/client";

/** query keys whose data show a price (lists, detail pages, cart, checkout, campaign banners) */
const PRICED = new Set([
  "active-campaigns",
  "campaign-courses",
  "public-courses",
  "public-course-detail",
  "search-public-courses",
  "catalog-courses",
  "courses",
  "course",
  "course-pricing",
  "books",
  "book",
  "book-catalog",
  "search-books",
  "bundles",
  "public-diplomas",
  "public-diploma",
  "public-paths",
  "public-path",
  "learning-paths",
  "exam-prep",
  "exam-prep-catalog",
  "cart-live-price",
  "cart-quote",
  "checkout-course",
  "checkout-book",
  "wishlist",
]);

export function PriceWatcher() {
  const qc = useQueryClient();
  const last = useRef<string | null>(null);

  useEffect(() => {
    let alive = true;
    const check = async () => {
      if (document.visibilityState === "hidden") return;
      try {
        const v = (await apiClient.get<{ v: string }>("/api/price-version")).data?.v;
        if (!alive || !v) return;
        if (last.current && last.current !== v) {
          void qc.invalidateQueries({ predicate: (q) => PRICED.has(String(q.queryKey[0])) });
        }
        last.current = v;
      } catch {
        /* offline: try again next time */
      }
    };
    void check();
    const timer = setInterval(check, 30_000);
    const onShow = () => document.visibilityState === "visible" && void check();
    document.addEventListener("visibilitychange", onShow);
    window.addEventListener("focus", onShow);
    return () => {
      alive = false;
      clearInterval(timer);
      document.removeEventListener("visibilitychange", onShow);
      window.removeEventListener("focus", onShow);
    };
  }, [qc]);

  return null;
}
