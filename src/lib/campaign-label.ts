/** A22: how a campaign's discount reads — "−20%", "−$5" or "$10" (a fixed price). */
type C = { percent_off: number; discount_type?: string | null; discount_amount?: number | null };

const money = (n: number) => (Number.isInteger(n) ? `$${n}` : `$${n.toFixed(2)}`);

/** the big badge: −20% / −$5 / $10 (null for an announcement only) */
export function offBadge(c: C): string | null {
  if (c.discount_type === "amount_off" && c.discount_amount) return `−${money(c.discount_amount)}`;
  if (c.discount_type === "fixed_price" && c.discount_amount) return money(c.discount_amount);
  return c.percent_off ? `−${c.percent_off}%` : null;
}

/** in a sentence: "20% off" / "$5 off" / "only $10" */
export function offText(c: C): string | null {
  if (c.discount_type === "amount_off" && c.discount_amount) return `${money(c.discount_amount)} off`;
  if (c.discount_type === "fixed_price" && c.discount_amount) return `only ${money(c.discount_amount)}`;
  return c.percent_off ? `${c.percent_off}% off` : null;
}
