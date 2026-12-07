import { apiFetch } from "./api";

/**
 * A member's Premium membership (the API's premiumMembership.service.ts). Stripe is the
 * source of truth: `syncPremium` re-reads it, so the membership page shows what Stripe
 * says (a pending cancellation included) and never waits for the webhook after paying.
 */

export interface StripeIntent {
  client_secret: string;
  // 'setup' when a coupon fully covers the first billing period — nothing to
  // charge today, so confirm a SetupIntent (save the card) instead of a
  // PaymentIntent. A checkout with no coupon always comes back 'payment'.
  mode: "payment" | "setup";
  customer_id: string;
  discount_applied?: boolean;
  /** Charged when the card is confirmed, in cents (0 in setup mode). */
  amount_due_cents?: number;
  /** The monthly price in cents. */
  price_cents?: number | null;
  subscription_id?: string;
}

/** What sync, cancel and keep answer. */
export interface PremiumMembership {
  /** Has Premium now: paying (including the rest of a cancelled period) or complimentary. */
  is_premium: boolean;
  /** Given by our team: nothing is billed, so there is nothing to cancel. */
  complimentary: boolean;
  /** ISO date the paid period ends (the renewal date). */
  current_period_end: string | null;
  /** ISO date the membership ends, when "Cancel membership" was used; null when it renews. */
  cancel_at: string | null;
}

/** The Premium price, for copy shown before the API has said otherwise. */
export const PREMIUM_PRICE_CENTS = 1000;

// couponCode is optional — omit the body entirely rather than sending an empty
// string when the user didn't enter one.
export function startPremiumUpgrade(token: string, couponCode?: string): Promise<StripeIntent> {
  return apiFetch<StripeIntent>("/stripe/premium-user/checkout", {
    method: "POST",
    token,
    ...(couponCode ? { body: JSON.stringify({ coupon_code: couponCode }) } : {}),
  });
}

export function syncPremium(token: string): Promise<PremiumMembership> {
  return apiFetch<PremiumMembership>("/stripe/premium-user/sync", { method: "POST", token });
}

/** Ends Premium at the end of the paid period. Safe to repeat (no second email). */
export function cancelPremium(token: string): Promise<PremiumMembership> {
  return apiFetch<PremiumMembership>("/stripe/premium-user/cancel", { method: "POST", token });
}

/** "Keep my membership": undoes a cancellation before it takes effect. */
export function keepPremium(token: string): Promise<PremiumMembership> {
  return apiFetch<PremiumMembership>("/stripe/premium-user/keep", { method: "POST", token });
}

/** "$10" for whole dollars, "$7.50" otherwise. */
export function formatPrice(cents: number): string {
  return (cents / 100).toLocaleString("en-US", {
    style: "currency",
    currency: "USD",
    minimumFractionDigits: cents % 100 === 0 ? 0 : 2,
  });
}

/**
 * "January 7, 2027". In Pacific time, like the API's emails, so the page and the
 * cancellation email always name the same day.
 */
export function formatMembershipDate(iso: string): string {
  return new Date(iso).toLocaleDateString("en-US", {
    year: "numeric",
    month: "long",
    day: "numeric",
    timeZone: "America/Los_Angeles",
  });
}

/** The line above the pay button: what is charged today, and what it costs after. */
export function checkoutSummary(intent: Pick<StripeIntent, "mode" | "amount_due_cents" | "price_cents">): string {
  const monthly = `${formatPrice(intent.price_cents ?? PREMIUM_PRICE_CENTS)}/month`;
  if (intent.mode === "setup") return `Nothing to pay today. ${monthly} once your free period ends.`;
  const today = intent.amount_due_cents ?? intent.price_cents ?? PREMIUM_PRICE_CENTS;
  const price = intent.price_cents ?? PREMIUM_PRICE_CENTS;
  return today === price ? `${monthly}, billed today.` : `${formatPrice(today)} billed today, then ${monthly}.`;
}
