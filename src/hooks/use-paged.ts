"use client";

import { useEffect, useMemo, useState } from "react";

/** Phase 2: every dashboard list shows 12 rows / cards per page. */
export const PAGE_SIZE = 12;

/**
 * Pages a list that is already loaded in full: `items` is the whole list, `slice` the current page.
 * The page goes back to 1 when `resetKey` changes (a filter, a search, another course…), and never
 * points past the end when the list shrinks (a row deleted on the last page).
 */
export function usePaged<T>(items: readonly T[] | undefined | null, opts?: { size?: number; resetKey?: unknown }) {
  const size = opts?.size ?? PAGE_SIZE;
  const [page, setPage] = useState(1);
  const resetKey = opts?.resetKey;
  useEffect(() => setPage(1), [resetKey]);
  const total = items?.length ?? 0;
  const pages = Math.max(1, Math.ceil(total / size));
  const current = Math.min(page, pages);
  const slice = useMemo(() => (items ?? []).slice((current - 1) * size, current * size), [items, current, size]);
  return { page: current, setPage, slice, total, size, pages };
}
