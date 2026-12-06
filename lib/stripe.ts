import { loadStripe, type Stripe } from "@stripe/stripe-js";

let stripePromise: Promise<Stripe | null> | undefined;

/**
 * Loads Stripe.js once and shares it. Rejects if it can't load: a missing publishable
 * key, no network, or (most often) a browser extension blocking js.stripe.com.
 * A failed attempt isn't cached, so calling again retries.
 */
export function getStripe(): Promise<Stripe | null> {
  if (!stripePromise) {
    const key = process.env.NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY;
    const attempt = key
      ? loadStripe(key)
      : Promise.reject(new Error("NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY is not set"));
    stripePromise = attempt;
    attempt.catch(() => {
      if (stripePromise === attempt) stripePromise = undefined;
    });
  }
  return stripePromise;
}
