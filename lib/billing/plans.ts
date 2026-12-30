/**
 * Business plans and billing states (PLAN §10.1). Prices here are for display only: Stripe
 * and the API decide what is charged, and `/billing/business/checkout` reports the real
 * amount due today.
 */

export type Plan = "basic" | "premium";

/**
 * `businesses.billing_status` (migration 043). New self-serve signups start as
 * `awaiting_payment` and are hidden from the public until they pay.
 */
export type BillingStatus = "awaiting_payment" | "active" | "past_due" | "canceled";

const BILLING_STATUSES: readonly BillingStatus[] = ["awaiting_payment", "active", "past_due", "canceled"];

export function isBillingStatus(value: unknown): value is BillingStatus {
  return typeof value === "string" && (BILLING_STATUSES as readonly string[]).includes(value);
}

/** One thing a plan gives, and what it does for the owner. */
export interface Perk {
  title: string;
  detail: string;
}

export interface PlanInfo {
  name: string;
  monthlyCents: number;
  blurb: string;
  /** What the plan gives, as signup's plan step lists it. Premium's come on top of Basic's. */
  perks: readonly Perk[];
}

export const PLANS: Readonly<Record<Plan, PlanInfo>> = {
  basic: {
    name: "Basic",
    monthlyCents: 1999,
    blurb: "A full listing on Check Local First",
    perks: [
      { title: "Your own page", detail: "Your story, photos, hours and links, all in one place." },
      { title: "Found by locals", detail: "People find you by searching for what you sell or do." },
      { title: "Meet the Owner", detail: "A photo and a short story, so people know who they're supporting." },
      { title: "Your own discount", detail: "Give people a reason to come in. You choose the offer." },
      { title: "See what's working", detail: "Your dashboard shows how people use your listing." },
    ],
  },
  premium: {
    name: "Premium",
    monthlyCents: 4999,
    blurb: "Adds your story timeline and featured placement",
    perks: [
      { title: "Higher up in search", detail: "You show up higher when people search and browse." },
      { title: "A spot on our home page", detail: "Premium businesses take turns there, where visitors look first." },
      { title: "Instagram", detail: "We share your posts on our stories, plus a business spotlight on our feed." },
      { title: "Your story timeline", detail: "Show how you started and how you've grown, with photos." },
      { title: "Discounts for you, too", detail: "Use the offers other local businesses give our members. Shoppers pay $10 a month for this." },
    ],
  },
};

/** In the order signup shows them: Premium first (Tessa, Dec 2026). */
export const PLAN_KEYS: readonly Plan[] = ["premium", "basic"];

export function isPlan(value: unknown): value is Plan {
  return value === "basic" || value === "premium";
}

const usd = new Intl.NumberFormat("en-US", { style: "currency", currency: "USD" });

/** 1999 → "$19.99". Money from the API is always integer cents. */
export function formatCents(cents: number): string {
  return usd.format(cents / 100);
}
