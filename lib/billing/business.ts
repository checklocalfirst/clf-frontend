/**
 * Account-first business signup and its payment (PLAN §10.1).
 *
 *   1. signupBusiness()          creates the login, the user and a draft business
 *                                (billing_status "awaiting_payment") and returns a session.
 *   2. startBusinessCheckout()   returns a Stripe client secret for the Payment Element.
 *   3. Stripe.js confirms the payment (or, when a promo makes today free, the card setup).
 *   4. syncBusinessBilling()     asks the API to read the subscription from Stripe now, so
 *                                "You're in" doesn't wait for the webhook.
 *
 * Because the account exists before payment, nothing is left half-made if the card step
 * fails: the owner signs back in and resumes at the plan step.
 */
import { apiFetch } from "@/lib/api";
import type { LocationType } from "@/lib/listing/types";
import type { BillingStatus, Plan } from "./plans";

export interface BusinessSignupInput {
  first_name: string;
  last_name: string;
  email: string;
  password: string;
  phone?: string;
  business_name: string;
  location_types: LocationType[];
  address?: string;
  city?: string;
  state?: string;
  zip?: string;
  /** Which version of the conditions the owner confirmed (lib/conditions.ts). */
  conditions_version: string;
}

export interface SignupBusinessSummary {
  id: number;
  slug: string;
  name: string;
  status: string;
  billing_status: BillingStatus;
}

/** 201 from POST /auth/signup/business. The session fields match POST /auth/login. */
export interface BusinessSignupResult {
  access_token: string;
  refresh_token: string;
  expires_at: number;
  user: { id: string; email: string; accountType: "business" };
  business: SignupBusinessSummary;
}

/**
 * Throws ApiError 409 `EMAIL_TAKEN` when the email already has a login, and 409
 * `BUSINESS_EMAIL_TAKEN` (keyed to `email`) when another listing shows it publicly.
 */
export function signupBusiness(input: BusinessSignupInput): Promise<BusinessSignupResult> {
  return apiFetch<BusinessSignupResult>("/auth/signup/business", {
    method: "POST",
    body: JSON.stringify(input),
  });
}

export interface CheckoutDiscount {
  code: string;
  /** The API's wording of the coupon, e.g. "Your first 3 months are free" or "20% off every month". */
  description: string;
  /** The promo never ends. Missing from an older API, so read it as "it ends". */
  forever?: boolean;
}

export interface CheckoutIntent {
  client_secret: string;
  /** "setup" when nothing is due today (e.g. PILOTBUSINESS): confirm a SetupIntent instead. */
  intent_type: "payment" | "setup";
  amount_due_cents: number;
  discount: CheckoutDiscount | null;
  subscription_id: string;
  /** Nothing is charged, and the promo doesn't start, until the listing goes live. Missing from an older API. */
  starts_at_go_live?: boolean;
}

export interface CheckoutInput {
  business_slug: string;
  plan: Plan;
  coupon_code?: string;
}

/**
 * Safe to call again (a retry, a reload, a changed plan): the API reuses or replaces the
 * open subscription instead of creating duplicates.
 * Errors: 400 `INVALID_COUPON` (keyed to `coupon_code`), 409 `ALREADY_ACTIVE`.
 */
export function startBusinessCheckout(token: string, input: CheckoutInput): Promise<CheckoutIntent> {
  return apiFetch<CheckoutIntent>("/billing/business/checkout", {
    method: "POST",
    token,
    body: JSON.stringify(input),
  });
}

export interface BillingSync {
  billing_status: BillingStatus;
  plan: Plan;
  current_period_end: string | null;
  /** True while nothing has been charged yet: billing starts the day the listing goes live. */
  starts_at_go_live?: boolean;
}

export function syncBusinessBilling(token: string, businessSlug: string): Promise<BillingSync> {
  return apiFetch<BillingSync>("/billing/business/sync", {
    method: "POST",
    token,
    body: JSON.stringify({ business_slug: businessSlug }),
  });
}

/* ── Update card ("Update card" on /dashboard/billing) ───────────────────── */

/** Where the past-due banner and the "payment didn't go through" email send the owner. */
export const UPDATE_CARD_HREF = "/dashboard/billing?update=card";

export interface CardSetup {
  client_secret: string;
  setup_intent_id: string;
}

/**
 * Step 1: a SetupIntent for the new card, confirmed with StripeCheckout in "setup" mode.
 * Safe to call again: an unfinished one is reused.
 * Errors: 409 `NO_ACTIVE_PLAN` (complimentary, not paid for yet, or ended; the message says which).
 */
export function startCardUpdate(token: string, businessSlug: string): Promise<CardSetup> {
  return apiFetch<CardSetup>("/billing/business/payment-method/setup", {
    method: "POST",
    token,
    body: JSON.stringify({ business_slug: businessSlug }),
  });
}

export interface CardUpdateResult {
  billing_status: BillingStatus;
  plan: Plan;
  current_period_end: string | null;
  /** When the membership is set to end, else null (as in the sync). */
  cancel_at?: string | null;
  /** An unpaid invoice was paid with the new card just now. */
  paid_invoice: boolean;
  card: { brand: string; last4: string } | null;
}

/**
 * Step 2, after Stripe confirms: makes the new card the one the plan bills, and pays an
 * unpaid invoice with it. Safe to retry with the same SetupIntent.
 * Errors: 402 `PAYMENT_FAILED` (card saved, payment declined: try another card),
 * 400 `CARD_NOT_SAVED` (enter the card again), 409 `NO_ACTIVE_PLAN`.
 */
export function finishCardUpdate(token: string, businessSlug: string, setupIntentId: string): Promise<CardUpdateResult> {
  return apiFetch<CardUpdateResult>("/billing/business/payment-method", {
    method: "POST",
    token,
    body: JSON.stringify({ business_slug: businessSlug, setup_intent_id: setupIntentId }),
  });
}

const wait = (ms: number) => new Promise<void>((resolve) => setTimeout(resolve, ms));

/**
 * After Stripe confirms, asks the API to record the payment, retrying briefly: Stripe can
 * take a few seconds to mark a new subscription active. Resolves true once the business is
 * active, false if it still isn't after every try (the webhook will catch up, so the
 * payment is never lost; the owner just sees "awaiting payment" a little longer).
 */
export async function confirmBusinessPaid(
  token: string,
  businessSlug: string,
  { attempts = 4, delayMs = 1500 }: { attempts?: number; delayMs?: number } = {}
): Promise<boolean> {
  for (let i = 0; i < attempts; i++) {
    if (i > 0) await wait(delayMs * i);
    try {
      const sync = await syncBusinessBilling(token, businessSlug);
      if (sync.billing_status === "active") return true;
    } catch {
      // A failed sync is retried like an unconfirmed one; the last try decides.
    }
  }
  return false;
}
