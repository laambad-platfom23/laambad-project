"use client";

import { LbHeader } from "@/components/home/lb-header";

type Props = {
  /** @deprecated Promo strip removed — kept for call-site compat */
  showPromo?: boolean;
};

/**
 * A60: every website page uses the new Laambad header (Figma "Laambad · Header"): logo, Courses / Books / Exam prep /
 * Diplomas, search with Categories, cart, theme switch, Login / Sign Up (or the account menu), and the full menu.
 */
export function MarketingSiteHeader(_props: Props = {}) {
  return <LbHeader />;
}
