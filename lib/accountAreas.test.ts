import { describe, expect, it } from "vitest";
import { accountLinks, canUseBusinessDashboard } from "./accountAreas";

describe("accountLinks", () => {
  it("gives most people one dashboard", () => {
    expect(accountLinks({ accountType: "business" })).toEqual([{ href: "/dashboard", label: "Business Dashboard" }]);
    expect(accountLinks({ accountType: "user" })).toEqual([{ href: "/account", label: "My Account" }]);
    expect(accountLinks({ accountType: "admin", ownsBusiness: false })).toEqual([{ href: "/admin", label: "Admin Dashboard" }]);
  });

  it("gives an admin who owns a business both dashboards, admin first", () => {
    expect(accountLinks({ accountType: "admin", ownsBusiness: true })).toEqual([
      { href: "/admin", label: "Admin Dashboard" },
      { href: "/dashboard", label: "Business Dashboard" },
    ]);
  });
});

describe("canUseBusinessDashboard", () => {
  it("lets business accounts in, even before their business exists", () => {
    expect(canUseBusinessDashboard({ accountType: "business" })).toBe(true);
    expect(canUseBusinessDashboard({ accountType: "business", ownsBusiness: false })).toBe(true);
  });

  it("lets an admin in only when they own a business, and never a member", () => {
    expect(canUseBusinessDashboard({ accountType: "admin", ownsBusiness: true })).toBe(true);
    expect(canUseBusinessDashboard({ accountType: "admin" })).toBe(false);
    expect(canUseBusinessDashboard({ accountType: "user", ownsBusiness: true })).toBe(false);
  });
});
