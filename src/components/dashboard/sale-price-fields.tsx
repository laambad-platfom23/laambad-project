"use client";

import { useEffect, useState } from "react";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

type PricingLike = { is_free?: boolean; discount_price?: number | null; start_date?: string | null; end_date?: string | null } | null | undefined;

const toLocalInput = (iso?: string | null) => {
  if (!iso) return "";
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "";
  const p = (n: number) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}T${p(d.getHours())}:${p(d.getMinutes())}`;
};

/**
 * A20: the course's own sale price (shown crossed-out next to the price) with optional start / end dates.
 * Before, the pricing dialogs had no such field and every save wiped the sale price kept in the database.
 */
export function useSalePrice(pricing: PricingLike) {
  const [sale, setSale] = useState("");
  const [from, setFrom] = useState("");
  const [to, setTo] = useState("");

  useEffect(() => {
    if (!pricing || pricing.is_free || pricing.discount_price == null) {
      setSale("");
      setFrom("");
      setTo("");
      return;
    }
    setSale((pricing.discount_price / 100).toFixed(2));
    setFrom(toLocalInput(pricing.start_date));
    setTo(toLocalInput(pricing.end_date));
  }, [pricing]);

  /** the fields to send with updatePricing; throws "invalid_sale" when the sale price is not lower */
  const payload = (priceCents: number) => {
    const raw = sale.trim();
    if (!raw) return { discount_price: null, start_date: null, end_date: null };
    const cents = Math.round(parseFloat(raw) * 100);
    if (!Number.isFinite(cents) || cents <= 0 || cents >= priceCents) throw new Error("invalid_sale");
    return {
      discount_price: cents,
      start_date: from ? new Date(from).toISOString() : null,
      end_date: to ? new Date(to).toISOString() : null,
    };
  };

  const fields = (idPrefix: string) => (
    <div className="space-y-3 rounded-md border bg-background/60 p-3 sm:col-span-2">
      <div className="space-y-2">
        <Label htmlFor={`${idPrefix}-sale`}>Sale price (optional)</Label>
        <Input
          id={`${idPrefix}-sale`}
          inputMode="decimal"
          value={sale}
          onChange={(e) => setSale(e.target.value)}
          placeholder="e.g. 19.99 — leave empty for no sale"
        />
        <p className="text-xs text-muted-foreground">Students pay this instead of the price; the price shows crossed out.</p>
      </div>
      {sale.trim() ? (
        <div className="grid gap-3 sm:grid-cols-2">
          <div className="min-w-0 space-y-1.5">
            <Label htmlFor={`${idPrefix}-from`} className="text-xs">
              Sale starts (optional)
            </Label>
            <Input id={`${idPrefix}-from`} type="datetime-local" value={from} onChange={(e) => setFrom(e.target.value)} />
          </div>
          <div className="min-w-0 space-y-1.5">
            <Label htmlFor={`${idPrefix}-to`} className="text-xs">
              Sale ends (optional)
            </Label>
            <Input id={`${idPrefix}-to`} type="datetime-local" value={to} onChange={(e) => setTo(e.target.value)} />
          </div>
        </div>
      ) : null}
    </div>
  );

  return { payload, fields };
}
