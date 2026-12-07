/**
 * An owner's membership after checkout: what the billing page shows and does (API
 * modules/billing/membership.service.ts).
 *
 * - The state comes from POST /billing/business/sync, which reads Stripe. That is the only
 *   record of a pending cancellation, so the page loads it on open and it survives a reload.
 * - "Cancel membership" ends the whole membership (Basic or Premium) at the end of the paid
 *   period; then the listing comes off the site. It is NOT a switch to Basic: there is no
 *   self-serve plan switch yet. "Keep my membership" undoes it any time before then.
 * - Upgrading shows the exact amount due today (Stripe's own preview) before charging.
 */
import { apiFetch } from "@/lib/api";
import { syncBusinessBilling, type BillingSync } from "./business";
import { formatCents, PLANS, type Plan } from "./plans";

export interface Membership extends BillingSync {
  /** ISO date the membership is set to end ("Cancel membership" was used); null when it renews. */
  cancel_at: string | null;
}

/** Fills in what an older API version doesn't send, so the page never reads `undefined`. */
export function readMembership(data: BillingSync & { cancel_at?: string | null }): Membership {
  return { ...data, cancel_at: data.cancel_at ?? null };
}

/** The current state, read from Stripe (and stored, so the dashboard catches up too). */
export async function loadMembership(token: string, businessSlug: string): Promise<Membership> {
  return readMembership(await syncBusinessBilling(token, businessSlug));
}

/** Undoes "Cancel membership". Safe to repeat. Errors: 409 `MEMBERSHIP_ENDED`, 409 `NO_ACTIVE_PLAN`. */
export async function keepMembership(token: string, businessSlug: string): Promise<Membership> {
  return readMembership(
    await apiFetch<Membership>("/billing/business/keep", {
      method: "POST",
      token,
      body: JSON.stringify({ business_slug: businessSlug }),
    })
  );
}

export interface UpgradePreview {
  /** Charged to the card on file today, in cents (0 when a promotion or credit covers it). */
  amount_due_cents: number;
  currency: string;
  /** Send back with the upgrade, so the charge is exactly amount_due_cents. */
  proration_date: number;
  current_period_end: string | null;
}

/**
 * What Basic -> Premium would charge today. Charges nothing.
 * Errors: 409 `CONFLICT` (already Premium), 409 `CANCELLATION_PENDING`, 409 `NO_ACTIVE_PLAN`.
 */
export function previewPremiumUpgrade(token: string, businessSlug: string): Promise<UpgradePreview> {
  return apiFetch<UpgradePreview>("/billing/business/upgrade/preview", {
    method: "POST",
    token,
    body: JSON.stringify({ business_slug: businessSlug }),
  });
}

const wait = (ms: number) => new Promise<void>((resolve) => setTimeout(resolve, ms));

/**
 * After an upgrade is paid, reads the plan back (sync) until it is `plan`. The API stores
 * Premium as soon as the charge succeeds, so this normally returns on the first try; the
 * retries cover a slow write without depending on the webhook. Resolves with the membership
 * once it matches, or null if it still doesn't after every try.
 */
export async function waitForPlan(
  token: string,
  businessSlug: string,
  plan: Plan,
  { attempts = 5, delayMs = 1500 }: { attempts?: number; delayMs?: number } = {}
): Promise<Membership | null> {
  for (let i = 0; i < attempts; i++) {
    if (i > 0) await wait(delayMs);
    try {
      const membership = await loadMembership(token, businessSlug);
      if (membership.plan === plan) return membership;
    } catch {
      // A failed read is retried like an unconfirmed one.
    }
  }
  return null;
}

/* ── Wording ───────────────────────────────────────────────────────────── */

const LONG_DATE = new Intl.DateTimeFormat("en-US", {
  year: "numeric",
  month: "long",
  day: "numeric",
  // Pacific time, where the businesses are, and the same as the API's emails, so the
  // page and the email name the same day for a renewal near midnight UTC.
  timeZone: "America/Los_Angeles",
});

/** "2027-01-07T01:00:00Z" -> "January 6, 2027". */
export function formatBillingDate(iso: string): string {
  return LONG_DATE.format(new Date(iso));
}

/** "Premium · $49.99 a month" */
export function planLabel(plan: Plan): string {
  return `${PLANS[plan].name} · ${formatCents(PLANS[plan].monthlyCents)} a month`;
}

/** The most an upgrade can cost today: a whole month's difference, at the very start of a period. */
export const MAX_UPGRADE_CENTS = PLANS.premium.monthlyCents - PLANS.basic.monthlyCents;

/**
 * The confirm step's words for an upgrade. With Stripe's preview they state the exact amount;
 * without it (the preview failed) they say honestly that it's prorated and at most a month's
 * difference.
 */
export function upgradeConfirmText(preview: UpgradePreview | null): { body: string; confirmLabel: string } {
  const renews = preview?.current_period_end
    ? `Your membership then renews as Premium on ${formatBillingDate(preview.current_period_end)}.`
    : "Your membership then renews as Premium.";
  if (!preview) {
    return {
      body: `You'll be charged the prorated difference between Basic and Premium for the rest of this billing period today, up to ${formatCents(MAX_UPGRADE_CENTS)}. ${renews}`,
      confirmLabel: "Upgrade and pay",
    };
  }
  if (preview.amount_due_cents <= 0) {
    return { body: `Nothing is due today. ${renews}`, confirmLabel: "Upgrade to Premium" };
  }
  const amount = formatCents(preview.amount_due_cents);
  return {
    body: `You'll be charged ${amount} today, the prorated difference for the rest of this billing period. ${renews}`,
    confirmLabel: `Pay ${amount} and upgrade`,
  };
}

/** The confirm step's words for "Cancel membership". */
export function cancelConfirmText(periodEnd: string | null): string {
  const until = periodEnd ? `until ${formatBillingDate(periodEnd)}` : "until the end of your current billing period";
  return `Your listing stays live ${until}, then it's removed from Check Local First. You can keep your membership any time before then.`;
}

/* ── Upgrade and cancel (the older /stripe routes, still the ones in use) ──── */

/**
 * Basic -> Premium: charges the card on file now (no card form). Pass the preview's
 * `proration_date` so the charge is exactly the amount the owner confirmed. Answers with
 * no data: read the plan back with waitForPlan().
 * Errors: 402 `PAYMENT_FAILED` (declined; nothing changed), 409 `PREVIEW_EXPIRED` (preview
 * again), 409 `CANCELLATION_PENDING`, 409 `CONFLICT` (already Premium).
 */
export async function upgradeToPremium(token: string, businessSlug: string, prorationDate?: number): Promise<void> {
  await apiFetch<unknown>(`/stripe/business/${encodeURIComponent(businessSlug)}/upgrade`, {
    method: "POST",
    token,
    body: JSON.stringify(prorationDate === undefined ? {} : { proration_date: prorationDate }),
  });
}

/** "Cancel membership": it ends with the paid period. Safe to repeat. Errors: 409 `NO_ACTIVE_PLAN`, 409 `MEMBERSHIP_ENDED`. */
export async function cancelMembership(token: string, businessSlug: string): Promise<Membership> {
  return readMembership(
    await apiFetch<Membership>(`/stripe/business/${encodeURIComponent(businessSlug)}/cancel`, { method: "POST", token })
  );
}
