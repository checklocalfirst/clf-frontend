/**
 * Business signup ("Join", PLAN §10.1) as a small state machine, kept free of React so the
 * order of steps and the resume rules can be tested on their own.
 *
 *   account → business ─(POST /auth/signup/business)→ build the listing → plan → payment
 *   → submit
 *
 * The account and its draft business are created at the end of the business step, and the
 * owner goes straight on to /dashboard/listing (lib/listing/steps.ts), signed in. They come
 * back here for the plan and card once the listing is built (Tessa, Dec 2026: people who
 * were asked to pay before seeing anything left). Opening this page signed in, unpaid,
 * always lands on the plan step: the sign-up emails link here to pick a plan.
 */
import { ApiError } from "@/lib/api";
import type { BusinessSignupInput, CheckoutIntent } from "@/lib/billing/business";
import { isPlan, type BillingStatus, type Plan } from "@/lib/billing/plans";
import type { AccountType } from "@/lib/session";
import { accountHomeFor } from "@/lib/accountAreas";
import { CONDITIONS_VERSION, CONFIRMATION_MISSING } from "@/lib/conditions";
import { cleanLocation, needsStreet, type LocationValues } from "@/lib/listing/location";
import { PLAN_POSITION, SIGNUP_TOTAL } from "@/lib/listing/steps";
import { asksForMarkets, EMPTY_MARKETS, marketProblems, type MarketsValue } from "@/lib/listing/markets";
import { asksForHours, EMPTY_QUICK_HOURS, quickHoursProblem, type QuickHoursValue } from "@/lib/listing/quickHours";
import { normalizeEmail, normalizePhone } from "@/lib/normalize";
import { passwordProblem } from "@/lib/password";

export const JOIN_STEPS = ["account", "business", "plan", "payment", "done"] as const;
export type JoinStep = (typeof JOIN_STEPS)[number];

/** "7 of 8": one count from the account to submitting, shared with the listing's steps. */
export function joinPosition(step: JoinStep, business: JoinBusiness | null): { index: number; total: number } | null {
  if (step === "account") return { index: 1, total: SIGNUP_TOTAL };
  if (step === "business") return { index: 2, total: SIGNUP_TOTAL };
  // The card is part of picking a plan. Someone who came to pay before building their
  // listing (from an email, say) isn't on step 7 of anything yet.
  return step !== "done" && business?.ready ? { index: PLAN_POSITION, total: SIGNUP_TOTAL } : null;
}

/** The business this signup created (or the signed-in owner's unpaid one). */
export interface JoinBusiness {
  slug: string;
  name: string;
  /** Its listing has been public before, so its billing doesn't wait for go-live. */
  hasBeenLive?: boolean;
  /** Its listing has everything it needs to be submitted. */
  ready?: boolean;
}

/**
 * An email or phone the signup refused, shown on that field on the account step (the
 * business step doesn't have them). An email "by account" already has a login, so the step
 * also offers "Log in instead" and "reset your password"; one "by listing" is another
 * listing's public email, with no login to reset (the API's message says what to do).
 */
export type Taken =
  | { field: "email"; by: "account" | "listing"; message: string }
  | { field: "phone" | "password"; message: string };

export const EMAIL_HAS_ACCOUNT = "This email already has an account.";

/** The signup error as a Taken, or null when it's another kind of error. */
export function takenFrom(err: unknown): Taken | null {
  if (!(err instanceof ApiError)) return null;
  if (err.code === "EMAIL_TAKEN") return { field: "email", by: "account", message: EMAIL_HAS_ACCOUNT };
  if (err.code === "BUSINESS_EMAIL_TAKEN") return { field: "email", by: "listing", message: err.fields.email ?? err.message };
  if (err.fields.password) return { field: "password", message: err.fields.password };
  if (err.code === "PHONE_TAKEN") return { field: "phone", message: err.fields.phone ?? err.message };
  return null;
}

export interface JoinState {
  step: JoinStep;
  business: JoinBusiness | null;
  /** The checkout the payment step confirms; replaced whenever the plan or code changes. */
  intent: CheckoutIntent | null;
  /** The signup was refused because the email or phone is taken; null otherwise. */
  taken: Taken | null;
  /** Details came back from this tab's draft, but never the password: ask for it again. */
  retypePassword: boolean;
  /** Payment confirmed, but the API hadn't seen it yet when "You're in" opened. */
  syncPending: boolean;
}

export const INITIAL_JOIN: JoinState = {
  step: "account",
  business: null,
  intent: null,
  taken: null,
  retypePassword: false,
  syncPending: false,
};

export type JoinEvent =
  | { type: "continue" }
  | { type: "back" }
  | { type: "taken"; taken: Taken }
  /** An account field was edited (clears a "taken" on that field). */
  | { type: "fieldChanged"; field: string }
  | { type: "signedUp"; business: JoinBusiness }
  | { type: "checkoutReady"; intent: CheckoutIntent }
  | { type: "paid"; synced: boolean }
  | { type: "draftRestored" }
  | { type: "resume"; step: JoinStep; business: JoinBusiness | null };

/** Where Back goes. None once the account exists: those details are edited in the dashboard. */
export function previousStep(step: JoinStep): JoinStep | null {
  switch (step) {
    case "business":
      return "account";
    case "payment":
      return "plan";
    default:
      return null;
  }
}

export function joinReducer(state: JoinState, event: JoinEvent): JoinState {
  switch (event.type) {
    case "continue":
      // Only the steps that don't call the API move on by themselves.
      if (state.step === "account") return { ...state, step: "business" };
      return state;
    case "back": {
      const prev = previousStep(state.step);
      return prev ? { ...state, step: prev } : state;
    }
    case "taken":
      return { ...state, step: "account", taken: event.taken };
    case "fieldChanged":
      return state.taken?.field === event.field ? { ...state, taken: null } : state;
    case "signedUp":
      // Still "business" here: the page is on its way to building the listing.
      return { ...state, business: event.business, taken: null, retypePassword: false };
    case "checkoutReady":
      return state.business ? { ...state, step: "payment", intent: event.intent } : state;
    case "paid":
      return { ...state, step: "done", intent: null, syncPending: !event.synced };
    case "draftRestored":
      // This tab typed some details before a reload: carry on from the account step (the
      // password isn't kept, so it has to be typed again there).
      return state.step === "account" && !state.business ? { ...state, retypePassword: true } : state;
    case "resume":
      // Back from a Stripe redirect, the payment still has to be confirmed with the API.
      return { ...state, step: event.step, business: event.business, syncPending: event.step === "done" };
  }
}

/* ── Resuming ──────────────────────────────────────────────────────────── */

export type ResumeDecision =
  | { kind: "stay" }
  /** Signed in with an account that can't take a new business: offer to sign out first. */
  | { kind: "signOutFirst"; home: string }
  | { kind: "step"; step: JoinStep; business: JoinBusiness | null }
  | { kind: "leave"; href: string };

export interface ResumeInput {
  /** Null when signed out. */
  accountType: AccountType | null;
  /** The signed-in owner's business (GET /businesses/me); null when there's none. */
  business: (JoinBusiness & { billing_status: BillingStatus; buildFirst?: string | null }) | null;
  /** Stripe's `redirect_status` when a payment method sent the owner away and back. */
  redirectStatus: string | null;
}

/**
 * Where a freshly opened /signup?type=business starts.
 *  - Signed out: the account step (with this tab's draft filled in, if there is one).
 *  - A business owner who hasn't paid: the next part of their listing until it's built, then
 *    the plan step. After a Stripe redirect: "done", or the plan step to try again.
 *  - Admins, team accounts and shoppers: asked to sign out first, because each business gets its own login.
 *    An admin signing an owner up on their own phone is the usual case. (The old site sent
 *    them home, but its sign-ins expired within the hour, so they rarely got that far.)
 *  - Owners with a paid business, or none: their dashboard.
 */
export function decideResume({ accountType, business, redirectStatus }: ResumeInput): ResumeDecision {
  if (!accountType) return { kind: "stay" };
  if (accountType !== "business") return { kind: "signOutFirst", home: accountHomeFor(accountType) };
  if (!business || business.billing_status !== "awaiting_payment") return { kind: "leave", href: "/dashboard" };
  const owned: JoinBusiness = {
    slug: business.slug,
    name: business.name,
    ...(business.hasBeenLive ? { hasBeenLive: true } : {}),
    ...(business.ready ? { ready: true } : {}),
  };
  if (redirectStatus === "succeeded") return { kind: "step", step: "done", business: owned };
  if (business.buildFirst && !redirectStatus) return { kind: "leave", href: business.buildFirst };
  return { kind: "step", step: "plan", business: owned };
}

/* ── The plan step's choice ───────────────────────────────────────────── */

export interface PlanChoice {
  plan: Plan;
  coupon: string;
}

export const DEFAULT_PLAN_CHOICE: PlanChoice = { plan: "premium", coupon: "" };

/**
 * The plan and promo code are kept in this tab's drafts (lib/useFormDraft.ts) from the
 * plan step until the business is paid, so a reload doesn't forget them. They're saved
 * with the business they were chosen for, and together, so a promo never comes back on
 * its own for a plan, or a business, it wasn't entered with.
 */
export const PLAN_DRAFT_KEY = "join-business-plan";

export function planDraft(businessSlug: string, choice: PlanChoice): Record<string, unknown> {
  return { business_slug: businessSlug, plan: choice.plan, coupon: choice.coupon };
}

/** The saved choice for this business, or null (none, another business's, or unreadable). */
export function restorePlanChoice(saved: Record<string, unknown> | null, businessSlug: string): PlanChoice | null {
  if (!saved || saved.business_slug !== businessSlug || !isPlan(saved.plan)) return null;
  return { plan: saved.plan, coupon: typeof saved.coupon === "string" ? saved.coupon : "" };
}

/* ── The details asked before the account exists ──────────────────────── */

// Kept in this tab's draft (minus the password) until the account exists. The plan and
// promo code aren't: by then the owner is signed in and resumes from the API instead.
// A type alias (not an interface) so it fits useFormDraft's Record<string, unknown>.
type Flat<T> = { [K in keyof T]: T[K] };

export type JoinValues = Flat<LocationValues> & {
  first_name: string;
  last_name: string;
  email: string;
  phone: string;
  password: string;
  business_name: string;
  markets: MarketsValue;
  hours: QuickHoursValue;
  /** "My business meets all four conditions" (components/listing/ConditionsCheckbox). */
  meets_conditions: boolean;
};

export const EMPTY_JOIN_VALUES: JoinValues = {
  first_name: "",
  last_name: "",
  email: "",
  phone: "",
  password: "",
  business_name: "",
  location_types: ["storefront"],
  address: "",
  city: "",
  state: "",
  zip: "",
  show_address: true,
  address_label: "",
  markets: EMPTY_MARKETS,
  hours: EMPTY_QUICK_HOURS,
  meets_conditions: false,
};

export { MIN_PASSWORD } from "@/lib/password";

export const ACCOUNT_MESSAGES = {
  first_name: "Enter your first name.",
  last_name: "Enter your last name.",
  email: "Enter your email address.",
  phone: "Enter a mobile number, so we can reach you about your listing.",
  business_name: "Enter your business name.",
} as const;

/** Problems with the account step, keyed by the API's field names. Empty when it's fine. */
export function checkAccount(values: JoinValues): Record<string, string> {
  const fields: Record<string, string> = {};
  if (!values.first_name.trim()) fields.first_name = ACCOUNT_MESSAGES.first_name;
  if (!values.last_name.trim()) fields.last_name = ACCOUNT_MESSAGES.last_name;
  if (!values.email.trim()) fields.email = ACCOUNT_MESSAGES.email;
  else {
    const email = normalizeEmail(values.email);
    if (!email.ok) fields.email = email.error;
  }
  if (!values.phone.trim()) fields.phone = ACCOUNT_MESSAGES.phone;
  else {
    const phone = normalizePhone(values.phone);
    if (!phone.ok) fields.phone = phone.error;
  }
  // lib/password.ts has the API's wording, so the message is the same whichever checks it.
  const passwordIssue = passwordProblem(values.password);
  if (passwordIssue) fields.password = passwordIssue;
  return fields;
}

/**
 * The body for POST /auth/signup/business, or the problems that stop it. The account
 * fields are checked again here: a reload could have restored them without a password.
 */
export function signupPayload(
  values: JoinValues
): { ok: true; body: BusinessSignupInput } | { ok: false; fields: Record<string, string> } {
  const fields = checkAccount(values);
  // Only a storefront is asked for a street and ZIP. Drop any typed before the chips changed.
  const location = cleanLocation(needsStreet(values.location_types) ? values : { ...values, address: "", zip: "" });
  Object.assign(fields, location.fields);
  if (!values.business_name.trim()) fields.business_name = ACCOUNT_MESSAGES.business_name;
  if (asksForMarkets(values.location_types)) Object.assign(fields, marketProblems(values.markets));
  const hoursProblem = asksForHours(values.location_types) ? quickHoursProblem(values.hours) : null;
  if (hoursProblem) fields.hours = hoursProblem;
  if (values.meets_conditions !== true) fields.meets_conditions = CONFIRMATION_MISSING;
  if (Object.keys(fields).length > 0) return { ok: false, fields };

  const email = normalizeEmail(values.email);
  const phone = normalizePhone(values.phone);
  const { payload } = location;
  return {
    ok: true,
    body: {
      first_name: values.first_name.trim(),
      last_name: values.last_name.trim(),
      email: email.ok ? email.value : values.email.trim(),
      phone: phone.ok ? phone.value : undefined,
      password: values.password,
      business_name: values.business_name.trim(),
      location_types: payload.location_types,
      // Omitted rather than null: signup only accepts strings.
      address: payload.address ?? undefined,
      city: payload.city ?? undefined,
      state: payload.state ?? undefined,
      zip: payload.zip ?? undefined,
      conditions_version: CONDITIONS_VERSION,
    },
  };
}
