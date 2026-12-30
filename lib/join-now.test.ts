import { describe, expect, it } from "vitest";
import type { AuthUser } from "./auth";
import { businessSignupHref, ctaHref, footerBusinessLinks, getJoinNowHref, getSaveBusinessesHref, memberSignupHref } from "./join-now";

const signedIn = (accountType: AuthUser["accountType"], extra: Partial<AuthUser> = {}): AuthUser => ({
  user_id: "u1",
  email: "person@example.com",
  accountType,
  access_token: "at",
  ...extra,
});

const shopper = signedIn("user");
const owner = signedIn("business");
const admin = signedIn("admin");
const adminOwner = signedIn("admin", { ownsBusiness: true });

describe("getSaveBusinessesHref", () => {
  it("sends signed-out visitors to shopper signup and shoppers to their saved businesses", () => {
    expect(getSaveBusinessesHref(null)).toBe("/signup");
    expect(getSaveBusinessesHref(shopper)).toBe("/account/favorites");
  });

  it("sends signed-in owners and admins to browse, never to their dashboard", () => {
    expect(getSaveBusinessesHref(owner)).toBe("/search");
    expect(getSaveBusinessesHref(admin)).toBe("/search");
  });
});

describe("getJoinNowHref", () => {
  it("sends signed-out visitors to the signup form for the membership", () => {
    expect(getJoinNowHref(null)).toBe("/signup");
    expect(getJoinNowHref(null, "business")).toBe("/signup?type=business");
  });

  it("offers shopper membership to shoppers only (an owner's 'Join as a Member' went to business billing)", () => {
    expect(getJoinNowHref(shopper)).toBe("/account/membership");
    expect(getJoinNowHref(owner)).toBeNull();
    expect(getJoinNowHref(admin)).toBeNull();
  });

  it("sends owners to their billing, and everyone else to the business signup", () => {
    expect(getJoinNowHref(owner, "business")).toBe("/dashboard/billing");
    // Admins sign owners up from their phones; the signup asks them to sign out first.
    expect(getJoinNowHref(admin, "business")).toBe("/signup?type=business");
    expect(getJoinNowHref(adminOwner, "business")).toBe("/signup?type=business");
    expect(getJoinNowHref(shopper, "business")).toBe("/signup?type=business");
  });
});

describe("ctaHref", () => {
  it("takes someone who picked the paid shopper plan on to buying it after signup", () => {
    expect(ctaHref("join-paid", null)).toBe("/signup?next=%2Faccount%2Fmembership");
    expect(ctaHref("join-paid", shopper)).toBe("/account/membership");
    expect(ctaHref("join-paid", owner)).toBeNull();
  });

  it("shows 'Sign up' to signed-out visitors only", () => {
    expect(ctaHref("sign-up", null)).toBe("/signup");
    for (const user of [shopper, owner, admin]) expect(ctaHref("sign-up", user)).toBeNull();
  });

  it("shows 'List your business' to everyone but owners, who already have theirs", () => {
    for (const user of [null, shopper, admin, adminOwner]) {
      expect(ctaHref("list-business", user)).toBe("/signup?type=business");
    }
    expect(ctaHref("list-business", owner)).toBeNull();
  });

  it("routes the join and save buttons like their helpers", () => {
    expect(ctaHref("join-local", shopper)).toBe("/account/membership");
    expect(ctaHref("join-business", owner)).toBe("/dashboard/billing");
    expect(ctaHref("save-businesses", shopper)).toBe("/account/favorites");
  });
});

describe("footerBusinessLinks", () => {
  it("keeps all three links for signed-out visitors", () => {
    expect(footerBusinessLinks(null).map((l) => l.label)).toEqual(["Add Your Business", "Business Login", "Dashboard"]);
  });

  it("gives owners and admins only their dashboard", () => {
    expect(footerBusinessLinks(owner)).toEqual([{ label: "Dashboard", href: "/dashboard" }]);
    expect(footerBusinessLinks(adminOwner)).toEqual([{ label: "Dashboard", href: "/dashboard" }]);
    expect(footerBusinessLinks(admin)).toEqual([{ label: "Dashboard", href: "/admin" }]);
  });

  it("gives shoppers none: those links only bounced them to their account", () => {
    expect(footerBusinessLinks(shopper)).toEqual([]);
  });
});

describe("signup links keep ?next=", () => {
  it("carries a safe path, encoded", () => {
    expect(memberSignupHref("/businesses/juniper-lane?tab=photos")).toBe("/signup?next=%2Fbusinesses%2Fjuniper-lane%3Ftab%3Dphotos");
    expect(businessSignupHref("/businesses/juniper-lane")).toBe("/signup?type=business&next=%2Fbusinesses%2Fjuniper-lane");
  });

  it("drops a missing or off-site next", () => {
    expect(memberSignupHref(null)).toBe("/signup");
    expect(memberSignupHref("//evil.example")).toBe("/signup");
    expect(businessSignupHref("https://evil.example")).toBe("/signup?type=business");
  });
});
