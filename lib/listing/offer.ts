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

/**
 * An offer in the owner's words, ready to save. "Free gift wrap" has no set amount, so it's
 * saved as 0 dollars; owners are never asked what it's worth, and shoppers see only the words.
 */
export function offerInput(text: string): Pick<DiscountInput, "description" | "discount_type" | "value"> {
  return { description: text.trim(), ...(readAmount(text) ?? { discount_type: "fixed", value: 0 }) };
}

/** What's wrong with the amount in an offer's words, if anything. */
export function offerProblem(text: string): string | null {
  const amount = readAmount(text);
  if (amount && !(amount.value > 0)) return "Enter an amount greater than 0.";
  if (amount?.discount_type === "percent" && amount.value > 100) return "Enter a percent from 1 to 100.";
  return null;
}

/** "10% off", "$5 off", or null for an offer with no set amount. */
export function amountLabel(d: Pick<Discount, "discount_type" | "value">): string | null {
  if (!(Number(d.value) > 0)) return null;
  return d.discount_type === "percent" ? `${d.value}% off` : `$${d.value} off`;
}
