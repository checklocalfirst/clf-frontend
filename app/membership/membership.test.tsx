// @vitest-environment jsdom
// The business membership page: the top button reaches the plans, each plan's button keeps the
// choice, and nothing about a business that has left is shown.
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { readPlanIntent } from "@/lib/billing/planIntent";
import BusinessMembershipPage from "./businesses/page";

const api = vi.hoisted(() => ({ getBusinesses: vi.fn() }));

vi.mock("@/lib/directory", () => ({ getBusinesses: api.getBusinesses }));
vi.mock("@/lib/auth", () => ({ useAuth: () => ({ user: null }) }));
vi.mock("@/components/Header", () => ({ default: () => null }));
vi.mock("@/components/Footer", () => ({ default: () => null }));

beforeEach(() => {
  sessionStorage.clear();
  api.getBusinesses.mockResolvedValue([]);
});
afterEach(cleanup);

const href = (name: RegExp) => screen.getByRole("link", { name }).getAttribute("href");

describe("the business membership page", () => {
  it("jumps from the top button to the plans", async () => {
    const { container } = render(await BusinessMembershipPage());
    expect(href(/Choose your plan/)).toBe("#plans");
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
