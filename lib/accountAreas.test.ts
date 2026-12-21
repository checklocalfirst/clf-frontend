import { describe, expect, it } from "vitest";
import { accountHomeFor, accountLinks, canUseBusinessDashboard, teamCanOpen } from "./accountAreas";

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

describe("team accounts", () => {
  it("land on Team home, with one dashboard in the menu", () => {
    expect(accountHomeFor("team")).toBe("/admin/team");
    expect(accountLinks({ accountType: "team" })).toEqual([{ href: "/admin/team", label: "Team Dashboard" }]);
    expect(canUseBusinessDashboard({ accountType: "team", ownsBusiness: true })).toBe(false);
  });

  it("can open the team pages and nothing else in the admin area", () => {
    expect(teamCanOpen("/admin/team")).toBe(true);
    expect(teamCanOpen("/admin/team/listings")).toBe(true);
    expect(teamCanOpen("/admin")).toBe(false);
    expect(teamCanOpen("/admin/users")).toBe(false);
    expect(teamCanOpen("/admin/teammates")).toBe(false);
  });
});
