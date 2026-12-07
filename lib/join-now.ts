import type { AuthUser } from "./auth";
import { accountHomeFor } from "./auth";
import { safeNextPath } from "./safeRedirect";

/** Signup opened straight on the business form. Use for every "list your business" link. */
export const BUSINESS_SIGNUP_HREF = "/signup?type=business";

/**
 * The member signup, keeping `?next=` (the page to return to afterwards, e.g. the listing
 * whose Save button sent them) when it is a safe path on this site. The login link is
 * loginHref({ next }) in lib/safeRedirect.ts.
 */
export function memberSignupHref(next?: string | null): string {
  const path = safeNextPath(next);
  return path ? `/signup?next=${encodeURIComponent(path)}` : "/signup";
}

/** The business signup, keeping `?next=` like memberSignupHref, so switching back keeps it. */
export function businessSignupHref(next?: string | null): string {
  const path = safeNextPath(next);
  return path ? `${BUSINESS_SIGNUP_HREF}&next=${encodeURIComponent(path)}` : BUSINESS_SIGNUP_HREF;
}

// Where a "Join Now" CTA should send someone, based on session state.
// The target pages (/account/membership, /dashboard/billing) already show
// their own "already Premium" state when hit directly, so this only needs
// to route by account type, not premium status.
// `audience` picks which signup form a signed-out visitor lands on.
export function getJoinNowHref(user: AuthUser | null, audience: "local" | "business" = "local"): string {
  if (!user) return audience === "business" ? BUSINESS_SIGNUP_HREF : "/signup";
  if (user.accountType === "business") return "/dashboard/billing";
  if (user.accountType === "user") return "/account/membership";
  return accountHomeFor(user.accountType);
}

// Where the home page's "Save Businesses" button goes. Signed-out visitors sign up as a
// shopper and shoppers see what they've saved. Anyone else is already signed in, and
// /signup would just bounce them to their own dashboard, so they go browse instead.
export function getSaveBusinessesHref(user: AuthUser | null): string {
  if (!user) return "/signup";
  if (user.accountType === "user") return "/account/favorites";
  return "/search";
}
