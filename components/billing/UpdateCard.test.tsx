// @vitest-environment jsdom
// "Update card": the API calls and the card form are faked; the fake form's button stands
// for Stripe confirming the SetupIntent.
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { ApiError } from "@/lib/api";
import type { CardUpdateResult } from "@/lib/billing/business";
import UpdateCard, { describeCard, savedMessage } from "./UpdateCard";

const mocks = vi.hoisted(() => ({
  search: new URLSearchParams(),
  startCardUpdate: vi.fn(),
  finishCardUpdate: vi.fn(),
  checkoutProps: [] as Record<string, unknown>[],
}));

vi.mock("next/navigation", () => ({ useSearchParams: () => mocks.search }));
vi.mock("@/lib/billing/business", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@/lib/billing/business")>()),
  startCardUpdate: mocks.startCardUpdate,
  finishCardUpdate: mocks.finishCardUpdate,
}));
vi.mock("@/components/StripeCheckout", () => ({
  default: (props: { submitLabel: string; onSuccess: (id: string | null) => void }) => {
    mocks.checkoutProps.push(props);
    return (
      <button type="button" onClick={() => props.onSuccess("seti_new")}>
        {props.submitLabel}
      </button>
    );
  },
}));

const paid: CardUpdateResult = {
  billing_status: "active",
  plan: "basic",
  current_period_end: "2027-01-06T00:00:00.000Z",
  paid_invoice: true,
  card: { brand: "visa", last4: "4242" },
};
const DECLINED = "Your card was saved, but the $19.99 payment didn't go through. Your card was declined. Please try a different card.";

beforeEach(() => {
  mocks.search = new URLSearchParams();
  mocks.checkoutProps = [];
  mocks.startCardUpdate.mockResolvedValue({ client_secret: "seti_secret", setup_intent_id: "seti_new" });
  mocks.finishCardUpdate.mockResolvedValue(paid);
});
afterEach(cleanup);

function renderCard(billingStatus: "active" | "past_due" = "past_due") {
  const onSaved = vi.fn();
  render(<UpdateCard token="owner-token" businessSlug="nest" billingStatus={billingStatus} onSaved={onSaved} />);
  return onSaved;
}

describe("UpdateCard", () => {
  it("for a past-due owner: new card, the due payment goes through, the listing is active again", async () => {
    const onSaved = renderCard("past_due");
    expect(screen.getByRole("heading", { name: "Update your card" })).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: "Update card" }));
    fireEvent.click(await screen.findByRole("button", { name: "Save card and pay" }));

    expect(await screen.findByText("Card saved: Visa ending 4242. Your payment went through and your listing is active.")).toBeTruthy();
    expect(mocks.startCardUpdate).toHaveBeenCalledWith("owner-token", "nest");
    expect(mocks.finishCardUpdate).toHaveBeenCalledWith("owner-token", "nest", "seti_new");
    expect(mocks.checkoutProps[0]).toMatchObject({ mode: "setup", clientSecret: "seti_secret" });
    expect(onSaved).toHaveBeenCalledWith("active");
  });

  it("opens the card form straight away from the banner or email link (?update=card)", async () => {
    mocks.search = new URLSearchParams("update=card");
    renderCard("past_due");
    expect(await screen.findByRole("button", { name: "Save card and pay" })).toBeTruthy();
    expect(mocks.startCardUpdate).toHaveBeenCalledTimes(1);
  });

  it("brings the result into view and focuses it (the card form above it is gone)", async () => {
    const scrolled = vi.fn();
    window.HTMLElement.prototype.scrollIntoView = scrolled;
    renderCard("past_due");
    fireEvent.click(screen.getByRole("button", { name: "Update card" }));
    fireEvent.click(await screen.findByRole("button", { name: "Save card and pay" }));
    const message = await screen.findByText(/Your payment went through/);
    expect(document.activeElement?.contains(message)).toBe(true);
    expect(scrolled).toHaveBeenCalled();
  });

  it("when the new card is declined, says so and offers another card", async () => {
    mocks.finishCardUpdate.mockRejectedValueOnce(new ApiError(402, DECLINED, { code: "PAYMENT_FAILED" }));
    const onSaved = renderCard("past_due");
    fireEvent.click(screen.getByRole("button", { name: "Update card" }));
    fireEvent.click(await screen.findByRole("button", { name: "Save card and pay" }));

    expect(await screen.findByText(DECLINED)).toBeTruthy();
    expect(onSaved).not.toHaveBeenCalled();
    fireEvent.click(screen.getByRole("button", { name: "Try another card" }));
    fireEvent.click(await screen.findByRole("button", { name: "Save card and pay" }));
    expect(await screen.findByText(/Your payment went through/)).toBeTruthy();
    expect(mocks.startCardUpdate).toHaveBeenCalledTimes(2); // a fresh SetupIntent for the other card
  });

  it("when saving fails for another reason, Try again saves the same card without asking for it again", async () => {
    mocks.finishCardUpdate.mockRejectedValueOnce(new ApiError(503, "We couldn't reach the server. Please try again."));
    renderCard("active");
    fireEvent.click(screen.getByRole("button", { name: "Update card" }));
    fireEvent.click(await screen.findByRole("button", { name: "Save card" }));

    expect(await screen.findByText("We couldn't reach the server. Please try again.")).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: "Try again" }));
    expect(await screen.findByText(/Card saved: Visa ending 4242/)).toBeTruthy();
    expect(mocks.startCardUpdate).toHaveBeenCalledTimes(1);
    expect(mocks.finishCardUpdate.mock.calls.map((call) => call[2])).toEqual(["seti_new", "seti_new"]);
  });

  it("shows why the form can't open (e.g. no plan to bill) and lets the owner try again", async () => {
    mocks.startCardUpdate.mockRejectedValueOnce(
      new ApiError(409, "This plan has ended, so there is no card to update.", { code: "NO_ACTIVE_PLAN" })
    );
    renderCard("active");
    fireEvent.click(screen.getByRole("button", { name: "Update card" }));
    expect(await screen.findByText("This plan has ended, so there is no card to update.")).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: "Try again" }));
    expect(await screen.findByRole("button", { name: "Save card" })).toBeTruthy();
  });

  it("lets a healthy owner change their card, and close the form", async () => {
    renderCard("active");
    expect(screen.getByRole("heading", { name: "Payment card" })).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: "Update card" }));
    await screen.findByRole("button", { name: "Save card" });
    fireEvent.click(screen.getByRole("button", { name: "Cancel" }));
    expect(screen.getByRole("button", { name: "Update card" })).toBeTruthy();
  });
});

describe("what the owner is told", () => {
  it("names the card", () => {
    expect(describeCard({ brand: "amex", last4: "0005" })).toBe("American Express ending 0005");
    expect(describeCard({ brand: "link", last4: "1234" })).toBe("Link ending 1234");
    expect(describeCard(null)).toBeNull();
  });

  it("says what happens next", () => {
    expect(savedMessage({ ...paid, paid_invoice: false })).toBe("Card saved: Visa ending 4242. Your plan is billed to this card from now on.");
    expect(savedMessage({ ...paid, paid_invoice: false, billing_status: "past_due", card: null })).toBe(
      "Card saved. Your listing becomes active again once the payment goes through."
    );
  });
});
