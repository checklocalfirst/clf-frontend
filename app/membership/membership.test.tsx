// @vitest-environment jsdom
// The membership pages: the top button reaches the plans, each plan's button keeps the
// choice, and nothing about a business that has left (or a made-up offer) is shown.
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { readPlanIntent } from "@/lib/billing/planIntent";
import BusinessMembershipPage from "./businesses/page";
import LocalsMembershipPage from "./locals/page";

const api = vi.hoisted(() => ({ getBusinesses: vi.fn(), getPublicListing: vi.fn(), getPublicDiscounts: vi.fn() }));

vi.mock("@/lib/scriptFont", () => ({ satisfy: { className: "script" } }));
vi.mock("@/lib/directory", () => ({ getBusinesses: api.getBusinesses }));
vi.mock("@/lib/listing/public", () => ({ getPublicListing: api.getPublicListing }));
vi.mock("@/lib/business-dashboard", () => ({ getPublicDiscounts: api.getPublicDiscounts }));
vi.mock("@/lib/auth", () => ({ useAuth: () => ({ user: null }) }));
vi.mock("@/components/Header", () => ({ default: () => null }));
vi.mock("@/components/Footer", () => ({ default: () => null }));

beforeEach(() => {
  sessionStorage.clear();
  api.getBusinesses.mockResolvedValue([]);
  api.getPublicListing.mockImplementation(async (slug: string) => ({ slug, name: slug, primary_photo: { url: "/x.jpg" } }));
  api.getPublicDiscounts.mockResolvedValue([{ id: 1, description: "15% off" }]);
});
afterEach(cleanup);

const href = (name: string | RegExp) => screen.getByRole("link", { name }).getAttribute("href");

describe("the business membership page", () => {
  it("jumps from the top button to the plans", async () => {
    const { container } = render(await BusinessMembershipPage());
    expect(href(/Sign up now/)).toBe("#plans");
    expect(container.querySelector("#plans")?.textContent).toContain("Sign up for Basic");
  });

  it("remembers which plan's button was pressed", async () => {
    render(await BusinessMembershipPage());
    const basic = screen.getByRole("link", { name: "Sign up for Basic" });
    expect(basic.getAttribute("href")).toBe("/signup?type=business");
    fireEvent.click(basic);
    expect(readPlanIntent()).toBe("basic");
  });

  it("leaves out a business that's no longer listed", async () => {
    api.getBusinesses.mockResolvedValue([{ slug: "the-waste-less-shop" }]);
    render(await BusinessMembershipPage());
    expect(screen.getAllByRole("link", { name: "The Waste Less Shop" }).length).toBeGreaterThan(0);
    expect(screen.queryByRole("link", { name: "Black Hole Body Piercing" })).toBeNull();
  });
});

describe("the shopper membership page", () => {
  it("jumps to the plans, and takes a paying member on to pay after signup", async () => {
    const { container } = render(await LocalsMembershipPage());
    expect(href(/See memberships/)).toBe("#plans");
    expect(container.querySelector("#plans")).toBeTruthy();
    expect(href("Become a member")).toBe("/signup?next=%2Faccount%2Fmembership");
    expect(href("Create a free account")).toBe("/signup");
  });

  it("links the top photos to their businesses", async () => {
    render(await LocalsMembershipPage());
    expect(href("The Radish Hotel")).toBe("/businesses/the-radish-hotel");
    expect(href("Sierra Water Gardens")).toBe("/businesses/sierra-water");
    expect(href("Little Lupine Bakery")).toBe("/businesses/little-lupine-bakery");
  });

  it("shows the offers on the listings, and no offers section when the API is down", async () => {
    render(await LocalsMembershipPage());
    expect(screen.getAllByText("15% off")).toHaveLength(6);
    cleanup();
    api.getPublicListing.mockRejectedValue(new Error("down"));
    render(await LocalsMembershipPage());
    expect(screen.queryByText("A Little Thank You for Showing Up")).toBeNull();
  });

  it("shortens an offer only while the listing still says the same thing", async () => {
    api.getPublicDiscounts.mockResolvedValue([{ id: 1, description: "Redeem $5 off a new piercing!" }]);
    render(await LocalsMembershipPage());
    expect(screen.getAllByText("$5 off a new piercing")).toHaveLength(1);
    expect(screen.getAllByText("Redeem $5 off a new piercing!")).toHaveLength(5);
  });
});
