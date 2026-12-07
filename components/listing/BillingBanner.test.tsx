// @vitest-environment jsdom
import { afterEach, describe, expect, it } from "vitest";
import { cleanup, render, screen } from "@testing-library/react";
import BillingBanner from "./BillingBanner";

afterEach(cleanup);

describe("BillingBanner", () => {
  it("sends a past-due owner straight to the card form", () => {
    render(<BillingBanner status="past_due" />);
    expect(screen.getByRole("link", { name: "Update card" }).getAttribute("href")).toBe("/dashboard/billing?update=card");
  });

  it("shows nothing when billing is fine", () => {
    const { container } = render(<BillingBanner status="active" />);
    expect(container.textContent).toBe("");
  });
});
