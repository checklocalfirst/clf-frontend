import type { AuthUser } from "./auth";
import { accountHomeFor } from "./auth";

/** Signup opened straight on the business form. Use for every "list your business" link. */
export const BUSINESS_SIGNUP_HREF = "/signup?type=business";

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
