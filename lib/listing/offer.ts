import type { Discount, DiscountInput } from "@/lib/business-dashboard";

/** The offer every new business starts with (created at signup by the API). */
export const STANDARD_OFFER: DiscountInput = {
  code: "WELCOME10",
  description: "10% off one item",
  discount_type: "percent",
  value: 10,
  active: true,
};

export function isStandardOffer(d: Pick<Discount, "code" | "description">): boolean {
  return d.code === STANDARD_OFFER.code && d.description === STANDARD_OFFER.description;
}

/**
 * The amount off, from an offer's own words ("$5 off your first visit"), or null when it
 * isn't money off. A price in the terms ("free cookie over $25") isn't the amount.
 */
export function readAmount(text: string): Pick<DiscountInput, "discount_type" | "value"> | null {
  const percent = /(\d+(?:\.\d+)?)\s*(?:%|percent)/i.exec(text);
  if (percent) return { discount_type: "percent", value: Number(percent[1]) };
  const dollars =
    /\$\s*(\d+(?:\.\d+)?)\s*(?:off|discount)\b/i.exec(text) ??
    /(\d+(?:\.\d+)?)\s*(?:dollars|bucks)\s+off\b/i.exec(text) ??
    /\b(?:save|take)\s+\$\s*(\d+(?:\.\d+)?)/i.exec(text);
  return dollars ? { discount_type: "fixed", value: Number(dollars[1]) } : null;
}
