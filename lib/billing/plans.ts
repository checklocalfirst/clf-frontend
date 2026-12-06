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

export interface PlanInfo {
  name: string;
  monthlyCents: number;
  blurb: string;
}

export const PLANS: Readonly<Record<Plan, PlanInfo>> = {
  basic: { name: "Basic", monthlyCents: 1999, blurb: "A full listing on Check Local First" },
  premium: { name: "Premium", monthlyCents: 4999, blurb: "Adds your story timeline and featured placement" },
};

export const PLAN_KEYS = Object.keys(PLANS) as Plan[];

export function isPlan(value: unknown): value is Plan {
  return value === "basic" || value === "premium";
}

const usd = new Intl.NumberFormat("en-US", { style: "currency", currency: "USD" });

/** 1999 → "$19.99". Money from the API is always integer cents. */
export function formatCents(cents: number): string {
  return usd.format(cents / 100);
}
