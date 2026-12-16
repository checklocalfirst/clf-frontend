// The "Keep Premium / Switch to Basic" page behind the buttons in the free-Premium-ending
// email. The signed token comes from the link's #fragment and is only ever sent in a POST
// body, so it stays out of URLs that servers log.
import { apiFetch } from "./api";

export type PremiumChoice = "premium" | "basic";

export interface PremiumChoiceView {
  business_name: string;
  /** Last free day, YYYY-MM-DD. */
  ends_on: string;
  choice: PremiumChoice | null;
  prices: { premium: string; basic: string };
}

export function viewPremiumChoice(token: string): Promise<PremiumChoiceView> {
  return apiFetch<PremiumChoiceView>("/premium-choice/view", { method: "POST", body: JSON.stringify({ token }) });
}

export function savePremiumChoice(token: string, choice: PremiumChoice): Promise<PremiumChoiceView> {
  return apiFetch<PremiumChoiceView>("/premium-choice", { method: "POST", body: JSON.stringify({ token, choice }) });
}

/** The token and preselected choice from "#t=…&c=premium". */
export function readChoiceFragment(hash: string): { token: string | null; choice: PremiumChoice | null } {
  const params = new URLSearchParams(hash.replace(/^#/, ""));
  const c = params.get("c");
  return { token: params.get("t") || null, choice: c === "premium" || c === "basic" ? c : null };
}

/** "March 14, 2027" for a YYYY-MM-DD day, without shifting a day in any time zone. */
export function formatDay(day: string): string {
  const [y, m, d] = day.split("-").map(Number);
  return new Date(y, m - 1, d).toLocaleDateString("en-US", { month: "long", day: "numeric", year: "numeric" });
}

export interface PremiumCheckinReport {
  mode: "off" | "preview" | "live";
  today: string;
  lines: string[];
}

/** Admin: run today's Premium check-in now. preview: true changes nothing and emails no owner. */
export function runPremiumCheckin(token: string, preview: boolean): Promise<PremiumCheckinReport> {
  return apiFetch<PremiumCheckinReport>("/admin/premium-checkins/run", {
    method: "POST",
    token,
    body: JSON.stringify({ preview }),
  });
}

/**
 * The owner's Billing page offer (signed-in owner, no token):
 *   free: free Premium ends on ends_on; Keep Premium / Switch to Basic.
 *   switching: pays for Premium and chose Basic; Premium until ends_on, then Basic.
 *   paid: pays for Premium; Switch to Basic from the next bill (renews_on).
 *   none: nothing to choose here.
 */
export interface OwnerPlanView {
  kind: "free" | "switching" | "paid" | "none";
  ends_on: string | null;
  choice: PremiumChoice | null;
  renews_on: string | null;
  prices: { premium: string; basic: string };
}

export function viewOwnerPlan(token: string, businessSlug: string): Promise<OwnerPlanView> {
  return apiFetch<OwnerPlanView>("/billing/business/premium-plan/view", {
    method: "POST",
    token,
    body: JSON.stringify({ business_slug: businessSlug }),
  });
}

export function saveOwnerPlan(token: string, businessSlug: string, choice: PremiumChoice): Promise<OwnerPlanView> {
  return apiFetch<OwnerPlanView>("/billing/business/premium-plan", {
    method: "POST",
    token,
    body: JSON.stringify({ business_slug: businessSlug, choice }),
  });
}
