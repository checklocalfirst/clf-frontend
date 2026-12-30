// @vitest-environment jsdom
import { cleanup, render, screen, within } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";
import type { OwnerListing } from "@/lib/listing/types";
import StepList from "./StepList";

afterEach(cleanup);

const item = (key: string, done: boolean, required = true) => ({ key, label: key, hint: "", done, required, href: "" });

function listing(done: string[], extra: Record<string, unknown> = {}) {
  const keys = ["basics", "owner_story", "category", "contact", "location", "hours", "links", "photos"];
  const items = keys.map((k) => item(k, done.includes(k), !["owner_story", "hours", "links", "photos"].includes(k)));
  return {
    status: "pending",
    billing_status: "awaiting_payment",
    business_tier: "basic",
    listing_submitted_at: null,
    completeness: { percent: 0, ready_to_submit: items.every((i) => i.done || !i.required), items },
    ...extra,
  } as unknown as OwnerListing;
}

const rows = () => screen.getAllByRole("listitem", { hidden: true }).map((li) => (li.textContent ?? "").replace(/\s+/g, " "));
const link = (name: string | RegExp) => screen.queryByRole("link", { name, hidden: true });

describe("All parts of your listing", () => {
  it("lists the eight sign-up steps in order, with a check on what's done", () => {
    render(<StepList current="about" listing={listing(["contact", "location", "hours"])} />);
    const list = rows();
    expect(list).toHaveLength(8);
    expect(list.map((r) => r.startsWith("✓"))).toEqual([true, true, false, false, false, false, false, false]);
    expect(list[2]).toMatch(/^3Website and social/);
    expect(list[3]).toMatch(/^4About you and your business.*You're here/);
    expect(screen.getByText(/2 done, 6 to go/)).toBeTruthy();
  });

  it("opens the plan only once everything it needs is filled in", () => {
    const { rerender } = render(<StepList current="photos" listing={listing(["contact", "location", "hours", "basics"])} />);
    expect(link("Plan and card")).toBeNull();
    rerender(<StepList current="photos" listing={listing(["contact", "location", "hours", "basics", "owner_story", "category"])} />);
    expect(link("Plan and card")?.getAttribute("href")).toBe("/signup?type=business");
  });

  it("shows each part on its own once the listing is submitted, without Submit", () => {
    render(<StepList current="hours" listing={listing(["hours"], { listing_submitted_at: "2026-12-30T00:00:00Z" })} />);
    const nav = within(screen.getByRole("navigation", { hidden: true }));
    expect(nav.getAllByRole("link", { hidden: true }).map((a) => a.textContent)).toEqual([
      "Business and address", "Contact details", "Hours (done)", "Website and social", "About your business", "Meet the owner",
      "Categories", "Member discount", "Photos", "Keywords",
    ]);
  });
});
