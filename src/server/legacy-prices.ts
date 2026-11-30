import { Prisma } from "@prisma/client";
import legacyPrices from "@/server/data/legacy-course-prices.json";
import { isZero, toMinor } from "@/server/money";
import { applyPercent, campaignPercent } from "@/server/services/campaigns";

/**
 * Data gap G2 (display fallback): the first migration loaded every course_pricing.price as 0 because
 * WordPress kept the real price on the linked WooCommerce product (`_regular_price` / `_sale_price`).
 * The map (course id → product price in cents) was read from the site's SQL backup.
 *
 * The real fix is in the loader (04-courses now reads the product price). This fallback applies only while
 * a database row still says 0 for a non-free course (e.g. the frozen `migration-rehearsal` branch), and it
 * switches itself off once the row is corrected. Nothing is written.
 */
type LegacyPrice = {
  wp_course_id: number;
  wc_product_id: number;
  regular_cents: number;
  sale_cents: number | null;
  /** WooCommerce stores sale dates as unix seconds. */
  sale_from: string | null;
  sale_to: string | null;
};

const PRICES = legacyPrices as Record<string, LegacyPrice>;

function saleActive(p: LegacyPrice, at = Date.now()): boolean {
  if (p.sale_cents == null || p.sale_cents >= p.regular_cents) return false;
  const from = p.sale_from ? Number(p.sale_from) * 1000 : null;
  const to = p.sale_to ? Number(p.sale_to) * 1000 : null;
  if (from != null && Number.isFinite(from) && at < from) return false;
  if (to != null && Number.isFinite(to) && at > to) return false;
  return true;
}

type PricingRow = {
  courseId: string;
  price: Prisma.Decimal;
  isFree: boolean;
  discountPrice: Prisma.Decimal | null;
  /** A20: the course sale price only counts between these dates (when set) */
  startDate?: Date | null;
  endDate?: Date | null;
};

/** A20: drops the course's own sale price outside its dates */
function saleWindow<T extends PricingRow>(row: T | null, at = Date.now()): T | null {
  if (!row || row.discountPrice == null) return row;
  if ((row.startDate && row.startDate.getTime() > at) || (row.endDate && row.endDate.getTime() <= at)) {
    return { ...row, discountPrice: null };
  }
  return row;
}

/**
 * The price to show and to charge: the WooCommerce price when the migrated row still says 0 (below), then
 * A18: a running discount campaign (the lower of the course sale price and the campaign price wins).
 */
export function withLegacyPrice<T extends PricingRow>(row: T | null): T | null {
  const base = legacyFill(saleWindow(row));
  if (!base || base.isFree) return base;
  const pct = campaignPercent("course", base.courseId);
  if (!pct) return base;
  const list = toMinor(base.price);
  const campaign = applyPercent(list, pct);
  const own = base.discountPrice != null ? toMinor(base.discountPrice) : null;
  const best = own != null && own < campaign ? own : campaign;
  return { ...base, discountPrice: new Prisma.Decimal(best).div(100) };
}

/**
 * A20: the stored pricing for the pricing editor — only the WooCommerce price fill, no campaign and no sale
 * window (otherwise a save during a campaign stored the campaign price as the course's own sale price).
 */
export function storedPrice<T extends PricingRow>(row: T | null): T | null {
  return legacyFill(row);
}

/** Returns the row with the WooCommerce price (Decimal dollars) filled in when the migrated row has price 0. */
function legacyFill<T extends PricingRow>(row: T | null): T | null {
  if (!row || row.isFree || !isZero(row.price)) return row;
  const p = PRICES[row.courseId];
  if (!p) return row;
  return {
    ...row,
    price: new Prisma.Decimal(p.regular_cents).div(100),
    discountPrice: saleActive(p) ? new Prisma.Decimal(p.sale_cents!).div(100) : row.discountPrice,
  };
}
