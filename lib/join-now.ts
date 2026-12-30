import type { AuthUser } from "./auth";
import { accountHomeFor, canUseBusinessDashboard } from "./accountAreas";
import { safeNextPath } from "./safeRedirect";

/**
 * Calls to action that depend on who is signed in, in one place. Each answers "where should
 * this go for this person?", or null when it doesn't apply to them, and the link is hidden:
 * signup and login links would only bounce a signed-in person to their own dashboard.
 * Signed-out visitors always get the signup pages.
 */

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

/**
 * "Join Now" / "Join as a Member" / a plan's "Get started". `audience` says which membership:
 * - "local" (shoppers): shoppers go to their membership page. Owners and admins can't be
 *   shopper members, so it's hidden for them (it used to send owners to business billing).
 * - "business": owners go to their billing (which shows its own "already Premium" state).
 *   Admins and shoppers go to the business signup, which asks them to sign out first,
 *   because each business gets its own login. Admins sign owners up from their phones.
 */
export function getJoinNowHref(user: AuthUser | null, audience: "local" | "business" = "local"): string | null {
  if (!user) return audience === "business" ? BUSINESS_SIGNUP_HREF : "/signup";
  if (audience === "business") return user.accountType === "business" ? "/dashboard/billing" : BUSINESS_SIGNUP_HREF;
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
export type Cta = "join-local" | "join-paid" | "join-business" | "list-business" | "sign-up" | "save-businesses";

export function ctaHref(cta: Cta, user: AuthUser | null): string | null {
  switch (cta) {
    case "join-local":
      return getJoinNowHref(user, "local");
    // The paid shopper plan: signing up carries on to the membership page, where it's bought.
    // (Plain "join-local" ends at the free account.)
    case "join-paid":
      return user ? getJoinNowHref(user, "local") : memberSignupHref("/account/membership");
    case "join-business":
      return getJoinNowHref(user, "business");
    // Owners already have their business (one per login). Admins and shoppers get the
    // business signup, which asks them to sign out first.
    case "list-business":
      return user?.accountType === "business" ? null : BUSINESS_SIGNUP_HREF;
    // A shopper account is for signed-out visitors only.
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
