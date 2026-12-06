// @vitest-environment jsdom
import { afterEach, describe, expect, it } from "vitest";
import { cleanup, render, screen, within } from "@testing-library/react";
import type { Completeness } from "@/lib/listing/types";
import CompletenessChecklist, { itemStatus } from "./CompletenessChecklist";

afterEach(cleanup);

const completeness: Completeness = {
  percent: 50,
  ready_to_submit: false,
  items: [
    { key: "basics", label: "About your business", done: true, required: true, href: "/dashboard/listing/about" },
    {
      key: "category",
      label: "Categories",
      done: false,
      required: true,
      hint: "Choose at least one category so shoppers can find you.",
      href: "/dashboard/listing/categories",
    },
    // The API points the address at the contact step; this website edits it in "business".
    { key: "location", label: "Address", done: true, required: true, href: "/dashboard/listing/contact" },
    { key: "hours", label: "Hours", done: false, required: false, href: "/dashboard/listing/hours" },
    { key: "photos", label: "Photos", done: false, required: false, state: "pending_review", href: "/dashboard/listing/photos" },
  ],
};

// Each label appears twice: as the item, and hidden in its "Edit <label>" link.
const row = (label: string) => screen.getAllByText(label)[0].closest("li") as HTMLElement;

describe("CompletenessChecklist", () => {
  it("shows each item's status in the owner's words", () => {
    render(<CompletenessChecklist listing={{ completeness, business_tier: "basic" }} />);
    expect(within(row("About your business")).getByText("Done")).toBeTruthy();
    expect(within(row("Categories")).getByText("Needed")).toBeTruthy();
    expect(within(row("Hours")).getByText("Optional")).toBeTruthy();
    // Photos waiting for the team are "In review", never "pending".
    expect(within(row("Photos")).getByText("In review")).toBeTruthy();
    expect(screen.queryByText(/pending/i)).toBeNull();
  });

  it("explains what's missing under unfinished items", () => {
    render(<CompletenessChecklist listing={{ completeness, business_tier: "basic" }} />);
    expect(within(row("Categories")).getByText("Choose at least one category so shoppers can find you.")).toBeTruthy();
  });

  it("links every item to the wizard step that fixes it", () => {
    render(<CompletenessChecklist listing={{ completeness, business_tier: "basic" }} />);
    const edit = (label: string) => within(row(label)).getByRole("link").getAttribute("href");
    expect(edit("Categories")).toBe("/dashboard/listing/categories");
    expect(edit("Address")).toBe("/dashboard/listing/business");
    expect(within(row("Categories")).getByRole("link").textContent).toBe("Edit Categories");
  });

  it("lists the steps when the API doesn't send completeness yet", () => {
    render(<CompletenessChecklist listing={{ completeness: null, business_tier: "basic" }} />);
    expect(row("Business and address")).toBeTruthy();
    expect(row("Photos")).toBeTruthy();
    // Basic listings have no timeline step.
    expect(screen.queryByText("Timeline")).toBeNull();
  });

  it("maps statuses", () => {
    expect(itemStatus({ done: true, required: true })).toBe("Done");
    expect(itemStatus({ done: false, required: true })).toBe("Needed");
    expect(itemStatus({ done: false, required: false })).toBe("Optional");
    expect(itemStatus({ done: false, required: false, state: "pending_review" })).toBe("In review");
  });
});
