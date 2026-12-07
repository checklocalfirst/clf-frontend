import type { AuthUser } from "./auth";
import { accountHomeFor, canUseBusinessDashboard } from "./accountAreas";

/**
 * Calls to action that depend on who is signed in, in one place. Each answers "where should
 * this go for this person?", or null when it doesn't apply to them, and the link is hidden:
 * signup and login links would only bounce a signed-in person to their own dashboard.
 * Signed-out visitors always get the signup pages.
 */

/** Signup opened straight on the business form. Use for every "list your business" link. */
export const BUSINESS_SIGNUP_HREF = "/signup?type=business";

/**
 * "Join Now" / "Join as a Member" / a plan's "Get started". `audience` says which membership:
 * - "local" (shoppers): shoppers go to their membership page. Owners and admins can't be
 *   shopper members, so it's hidden for them (it used to send owners to business billing).
 * - "business": anyone with a business dashboard goes to billing (which shows its own
 *   "already Premium" state). A shopper account can't own a listing, so it's hidden.
 */
export function getJoinNowHref(user: AuthUser | null, audience: "local" | "business" = "local"): string | null {
  if (!user) return audience === "business" ? BUSINESS_SIGNUP_HREF : "/signup";
  if (audience === "business") return canUseBusinessDashboard(user) ? "/dashboard/billing" : null;
  return user.accountType === "user" ? "/account/membership" : null;
}

// Where the home page's "Save Businesses" button goes. Signed-out visitors sign up as a
// shopper and shoppers see what they've saved. Anyone else is already signed in, and
// /signup would just bounce them to their own dashboard, so they go browse instead.
export function getSaveBusinessesHref(user: AuthUser | null): string {
  if (!user) return "/signup";
  if (user.accountType === "user") return "/account/favorites";
  return "/search";
}

/** Every role-aware call to action, by name (see components/RoleAwareLink). */
export type Cta = "join-local" | "join-business" | "list-business" | "sign-up" | "save-businesses";

export function ctaHref(cta: Cta, user: AuthUser | null): string | null {
  switch (cta) {
    case "join-local":
      return getJoinNowHref(user, "local");
    case "join-business":
      return getJoinNowHref(user, "business");
    // Creating a listing or an account is for signed-out visitors only.
    case "list-business":
      return user ? null : BUSINESS_SIGNUP_HREF;
    case "sign-up":
      return user ? null : "/signup";
    case "save-businesses":
      return getSaveBusinessesHref(user);
  }
}

/**
 * The footer's "For businesses" links. Signed out: add a business, log in, dashboard.
 * Owners and admins: just their dashboard. Shoppers: none (the column is left out).
 */
export function footerBusinessLinks(user: AuthUser | null): { label: string; href: string }[] {
  if (!user) {
    return [
      { label: "Add Your Business", href: BUSINESS_SIGNUP_HREF },
      { label: "Business Login", href: "/login" },
      { label: "Dashboard", href: "/dashboard" },
    ];
  }
  if (user.accountType === "user") return [];
  return [{ label: "Dashboard", href: canUseBusinessDashboard(user) ? "/dashboard" : accountHomeFor(user.accountType) }];
}
