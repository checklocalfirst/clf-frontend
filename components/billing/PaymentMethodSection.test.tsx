// @vitest-environment jsdom
// Which card section the billing page shows for each billing state.
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { cleanup, render, screen } from "@testing-library/react";
import type { Business } from "@/lib/directory";
import PaymentMethodSection from "./PaymentMethodSection";

const mocks = vi.hoisted(() => ({ business: {} as Record<string, unknown>, setBusiness: vi.fn() }));

vi.mock("@/lib/auth", () => ({ useToken: () => "owner-token" }));
vi.mock("@/components/dashboard/BusinessContext", () => ({
  useBusiness: () => ({ business: mocks.business as unknown as Business, setBusiness: mocks.setBusiness }),
}));
vi.mock("./UpdateCard", () => ({
  default: ({ billingStatus, onSaved }: { billingStatus: string; onSaved: (status: string) => void }) => (
    <section aria-label="Update card">
      {billingStatus}
      <button type="button" onClick={() => onSaved("active")}>
        saved
      </button>
    </section>
  ),
}));

beforeEach(() => {
  mocks.business = { slug: "nest", name: "Nest Goods", billing_status: "active", is_comped: false };
});
afterEach(cleanup);

describe("PaymentMethodSection", () => {
  it("offers Update card to a healthy or past-due owner, and records the new status", () => {
    render(<PaymentMethodSection />);
    expect(screen.getByRole("region", { name: "Update card" }).textContent).toContain("active");
    cleanup();
    mocks.business.billing_status = "past_due";
    render(<PaymentMethodSection />);
    expect(screen.getByRole("region", { name: "Update card" }).textContent).toContain("past_due");
    screen.getByRole("button", { name: "saved" }).click();
    expect(mocks.setBusiness).toHaveBeenCalledWith(expect.objectContaining({ slug: "nest", billing_status: "active" }));
  });

  it("shows nothing for a complimentary or ended plan", () => {
    mocks.business.is_comped = true;
    const comped = render(<PaymentMethodSection />);
    expect(comped.container.textContent).toBe("");
    cleanup();
    mocks.business = { ...mocks.business, is_comped: false, billing_status: "canceled" };
    const ended = render(<PaymentMethodSection />);
    expect(ended.container.textContent).toBe("");
  });

  it("sends an owner who hasn't paid yet to finish signing up", () => {
    mocks.business.billing_status = "awaiting_payment";
    render(<PaymentMethodSection />);
    expect(screen.queryByRole("region", { name: "Update card" })).toBeNull();
    expect(screen.getByRole("link", { name: "Finish payment" }).getAttribute("href")).toBe("/signup?type=business");
  });
});
