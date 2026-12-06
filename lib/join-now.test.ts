import { describe, expect, it } from "vitest";
import type { AuthUser } from "./auth";
import { getJoinNowHref, getSaveBusinessesHref } from "./join-now";

const signedIn = (accountType: AuthUser["accountType"]): AuthUser => ({
  user_id: "u1",
  email: "person@example.com",
  accountType,
  access_token: "at",
});

describe("getSaveBusinessesHref", () => {
  it("sends signed-out visitors to shopper signup and shoppers to their saved businesses", () => {
    expect(getSaveBusinessesHref(null)).toBe("/signup");
    expect(getSaveBusinessesHref(signedIn("user"))).toBe("/account/favorites");
  });

  it("sends signed-in owners and admins to browse, never to their dashboard", () => {
    expect(getSaveBusinessesHref(signedIn("business"))).toBe("/search");
    expect(getSaveBusinessesHref(signedIn("admin"))).toBe("/search");
  });
});

describe("getJoinNowHref", () => {
  it("routes by account type and audience", () => {
    expect(getJoinNowHref(null)).toBe("/signup");
    expect(getJoinNowHref(null, "business")).toBe("/signup?type=business");
    expect(getJoinNowHref(signedIn("business"))).toBe("/dashboard/billing");
    expect(getJoinNowHref(signedIn("user"))).toBe("/account/membership");
    expect(getJoinNowHref(signedIn("admin"))).toBe("/admin");
  });
});
