/**
 * GET /admin/signup-problems (PLAN §10.1): Stripe checkouts that didn't end in a working,
 * paid account. The API reads Stripe (last 180 days, cached for 5 minutes).
 */
import { apiFetch } from "../api";

export type SignupProblemKind = "duplicate_active" | "paid_no_account" | "awaiting_payment" | "checkout_abandoned";

export interface SignupProblem {
  kind: SignupProblemKind;
  email: string;
  name: string | null;
  customer_id: string | null;
  plan: string | null;
  attempts: number;
  last_attempt_at: string | null;
  user_id?: string | null;
  business?: { id: number; slug: string; name: string; billing_status: string } | null;
  /** awaiting_payment rows: when the account was made (they never reached Stripe checkout). */
  awaiting_since?: string;
}

/** True when this person reached Stripe checkout at least once (every kind but awaiting_payment). */
export function startedCheckout(problem: SignupProblem): boolean {
  return problem.attempts > 0 || problem.last_attempt_at !== null;
}

export function listSignupProblems(token: string): Promise<SignupProblem[]> {
  return apiFetch<SignupProblem[]>("/admin/signup-problems", { token });
}

export interface SignupProblemGroup {
  kind: SignupProblemKind;
  title: string;
  description: string;
  tone: "danger" | "warning" | "neutral";
  /** Whether "finish signing up" is the right email for this group. */
  canEmail: boolean;
}

/**
 * Most urgent first. Only people who haven't paid get "finish signing up":
 * - duplicate_active: may be paying twice; fix it in Stripe, never email.
 * - paid_no_account: already paying. Finishing signup again would start a second
 *   subscription, so their account has to be set up by hand instead.
 */
export const SIGNUP_PROBLEM_GROUPS: readonly SignupProblemGroup[] = [
  {
    kind: "duplicate_active",
    title: "May be paying twice",
    description: "More than one active subscription for the same customer.",
    tone: "danger",
    canEmail: false,
  },
  {
    kind: "paid_no_account",
    title: "Paid, but no account",
    description:
      "They have an active subscription but no account here. Don't send “finish signing up”: they'd pay again. Set up their account from their Stripe details, then send a sign-in link.",
    tone: "warning",
    canEmail: false,
  },
  {
    kind: "awaiting_payment",
    title: "Account made, never paid",
    description: "Their account has been waiting for payment for more than a day.",
    tone: "neutral",
    canEmail: true,
  },
  {
    kind: "checkout_abandoned",
    title: "Started checkout, didn't finish",
    description: "Only expired or incomplete checkouts, and no paid account.",
    tone: "neutral",
    canEmail: true,
  },
];

export const DUPLICATE_WARNING = "Check Stripe: this customer may be paying twice";

/**
 * Link to the customer in the Stripe dashboard. The publishable key says which mode this
 * site runs in; test-mode customers live under /test.
 */
export function stripeCustomerUrl(customerId: string): string {
  const testMode = (process.env.NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY ?? "").startsWith("pk_test_");
  return `https://dashboard.stripe.com/${testMode ? "test/" : ""}customers/${encodeURIComponent(customerId)}`;
}
