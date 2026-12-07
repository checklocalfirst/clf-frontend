/**
 * Business signup ("Join", PLAN §10.1) as a small state machine, kept free of React so the
 * order of steps and the resume rules can be tested on their own.
 *
 *   start → account → business ─(POST /auth/signup/business)→ plan → payment → done
 *
 * The account and its draft business are created at the end of the business step, so from
 * the plan step on the owner is signed in. A reload, or signing in later, resumes at the
 * plan step until the business has paid.
 */
import type { BusinessSignupInput, CheckoutIntent } from "@/lib/billing/business";
import { isPlan, type BillingStatus, type Plan } from "@/lib/billing/plans";
import type { AccountType } from "@/lib/session";
import { cleanLocation, type LocationValues } from "@/lib/listing/location";
import { normalizeEmail, normalizePhone } from "@/lib/normalize";

export const JOIN_STEPS = ["start", "account", "business", "plan", "payment", "done"] as const;
export type JoinStep = (typeof JOIN_STEPS)[number];

/** "Join 3 of 6". */
export function joinPosition(step: JoinStep): { index: number; total: number } {
  return { index: JOIN_STEPS.indexOf(step) + 1, total: JOIN_STEPS.length };
}

/** The business this signup created (or the signed-in owner's unpaid one). */
export interface JoinBusiness {
  slug: string;
  name: string;
}

/**
 * Why the signup refused the email. "account": it already has a login (so log in or reset
 * the password). "listing": another business listing shows it publicly; there is no login
 * to reset, so only a different email helps (the API's message says so).
 */
export type EmailTaken = { by: "account" } | { by: "listing"; message: string };

export interface JoinState {
  step: JoinStep;
  business: JoinBusiness | null;
  /** The checkout the payment step confirms; replaced whenever the plan or code changes. */
  intent: CheckoutIntent | null;
  /** The signup was refused because the email is taken; null otherwise. */
  emailTaken: EmailTaken | null;
  /** Payment confirmed, but the API hadn't seen it yet when "You're in" opened. */
  syncPending: boolean;
}

export const INITIAL_JOIN: JoinState = {
  step: "start",
  business: null,
  intent: null,
  emailTaken: null,
  syncPending: false,
};

export type JoinEvent =
  | { type: "continue" }
  | { type: "back" }
  | { type: "emailTaken"; taken: EmailTaken }
  | { type: "emailChanged" }
  | { type: "signedUp"; business: JoinBusiness }
  | { type: "checkoutReady"; intent: CheckoutIntent }
  | { type: "paid"; synced: boolean }
  | { type: "draftRestored" }
  | { type: "resume"; step: JoinStep; business: JoinBusiness | null };

/** Where Back goes. None once the account exists: those details are edited in the dashboard. */
export function previousStep(step: JoinStep): JoinStep | null {
  switch (step) {
    case "account":
      return "start";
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
      if (state.step === "start") return { ...state, step: "account" };
      if (state.step === "account") return { ...state, step: "business" };
      return state;
    case "back": {
      const prev = previousStep(state.step);
      return prev ? { ...state, step: prev } : state;
    }
    case "emailTaken":
      return { ...state, step: "account", emailTaken: event.taken };
    case "emailChanged":
      return state.emailTaken ? { ...state, emailTaken: null } : state;
    case "signedUp":
      return { ...state, step: "plan", business: event.business, emailTaken: null };
    case "checkoutReady":
      return state.business ? { ...state, step: "payment", intent: event.intent } : state;
    case "paid":
      return { ...state, step: "done", intent: null, syncPending: !event.synced };
    case "draftRestored":
      // This tab typed some details before a reload: carry on from the account step (the
      // password isn't kept, so it has to be typed again there).
      return state.step === "start" && !state.business ? { ...state, step: "account" } : state;
    case "resume":
      // Back from a Stripe redirect, the payment still has to be confirmed with the API.
      return { ...state, step: event.step, business: event.business, syncPending: event.step === "done" };
  }
}

/* ── Resuming ──────────────────────────────────────────────────────────── */

export type ResumeDecision =
  | { kind: "stay" }
  | { kind: "step"; step: JoinStep; business: JoinBusiness | null }
  | { kind: "leave"; href: string };

export interface ResumeInput {
  /** Null when signed out. */
  accountType: AccountType | null;
  /** The signed-in owner's business (GET /businesses/me); null when there's none. */
  business: (JoinBusiness & { billing_status: BillingStatus }) | null;
  /** Stripe's `redirect_status` when a payment method sent the owner away and back. */
  redirectStatus: string | null;
}

/**
 * Where a freshly opened /signup?type=business starts.
 *  - Signed out: the start (a draft in this tab may move it on; see "draftRestored").
 *  - A business owner who hasn't paid: the plan step, or "done" after a Stripe redirect.
 *  - Anyone else signed in: their own home.
 */
export function decideResume({ accountType, business, redirectStatus }: ResumeInput): ResumeDecision {
  if (!accountType) return { kind: "stay" };
  if (accountType !== "business") return { kind: "leave", href: accountType === "admin" ? "/admin" : "/account" };
  if (!business || business.billing_status !== "awaiting_payment") return { kind: "leave", href: "/dashboard" };
  const owned = { slug: business.slug, name: business.name };
  if (redirectStatus === "succeeded") return { kind: "step", step: "done", business: owned };
  return { kind: "step", step: "plan", business: owned };
}

/* ── The plan step's choice ───────────────────────────────────────────── */

export interface PlanChoice {
  plan: Plan;
  coupon: string;
}

export const DEFAULT_PLAN_CHOICE: PlanChoice = { plan: "basic", coupon: "" };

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
};

export const MIN_PASSWORD = 8;

export const ACCOUNT_MESSAGES = {
  first_name: "Enter your first name.",
  last_name: "Enter your last name.",
  email: "Enter your email address.",
  phone: "Enter a mobile number, so we can reach you about your listing.",
  password: `Choose a password with ${MIN_PASSWORD} or more characters.`,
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
  if (values.password.length < MIN_PASSWORD) fields.password = ACCOUNT_MESSAGES.password;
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
  const location = cleanLocation(values);
  Object.assign(fields, location.fields);
  if (!values.business_name.trim()) fields.business_name = ACCOUNT_MESSAGES.business_name;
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
    },
  };
}
