/**
 * A25 — conversion tracking. Sends the event to Meta Pixel (fbq) and Google Analytics 4 (gtag) — only when
 * the visitor accepted cookies and an admin set the IDs (otherwise the functions do not exist: no-op).
 */
type Params = { value?: number; currency?: string; content_ids?: string[]; content_name?: string; content_type?: "product" | "course" | "book" };
type Win = Window & { fbq?: (...a: unknown[]) => void; gtag?: (...a: unknown[]) => void };

const GA: Record<string, string> = {
  ViewContent: "view_item",
  AddToCart: "add_to_cart",
  AddToWishlist: "add_to_wishlist",
  InitiateCheckout: "begin_checkout",
  Purchase: "purchase",
  CompleteRegistration: "sign_up",
  Lead: "generate_lead",
};

export function track(event: keyof typeof GA, p: Params = {}) {
  if (typeof window === "undefined") return;
  const w = window as Win;
  try {
    w.fbq?.("track", event, { ...p, content_type: p.content_type === "book" || p.content_type === "course" ? "product" : p.content_type });
  } catch {
    /* never break the page */
  }
  try {
    w.gtag?.("event", GA[event], {
      currency: p.currency,
      value: p.value,
      items: (p.content_ids ?? []).map((id) => ({ item_id: id, item_name: p.content_name })),
    });
  } catch {
    /* never break the page */
  }
}
