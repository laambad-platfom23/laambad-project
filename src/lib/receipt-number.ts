/** The receipt number shown on invoices and sent in payment messages: LB-YYYYMMDD-XXXXXXXX. */
export function receiptNumber(when: Date, id: string) {
  return `LB-${when.toISOString().slice(0, 10).replace(/-/g, "")}-${id.slice(0, 8).toUpperCase()}`;
}
