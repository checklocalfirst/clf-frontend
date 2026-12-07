// @vitest-environment jsdom
// /account/membership: after paying, the page waits for Stripe instead of offering Premium
// again (QA, Dec 6: a second tab then paid twice); a cancellation shows after a reload with
// "Keep my membership"; the card form says what is charged and has a way back.
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { act, cleanup, fireEvent, render, screen } from "@testing-library/react";
import type { ReactNode } from "react";
import { ToastProvider } from "@/components/dashboard/ToastProvider";
import { ApiError } from "@/lib/api";
import type { PremiumMembership, StripeIntent } from "@/lib/premium";
import MembershipPage from "./page";
import { POLL_INTERVAL_MS, POLL_LIMIT } from "./_components/usePremiumMembership";

const mocks = vi.hoisted(() => ({
  syncPremium: vi.fn(),
  startPremiumUpgrade: vi.fn(),
  cancelPremium: vi.fn(),
  keepPremium: vi.fn(),
  replace: vi.fn(),
}));

vi.mock("@/lib/auth", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@/lib/auth")>()),
  useToken: () => "member-token",
}));
vi.mock("next/navigation", () => ({
  useRouter: () => ({ replace: mocks.replace, push: vi.fn() }),
  usePathname: () => "/account/membership",
}));
vi.mock("@/lib/premium", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@/lib/premium")>()),
  syncPremium: mocks.syncPremium,
  startPremiumUpgrade: mocks.startPremiumUpgrade,
  cancelPremium: mocks.cancelPremium,
  keepPremium: mocks.keepPremium,
}));
// Stripe's card form: shows what the page puts above the pay button, and "pays" on click.
vi.mock("@/components/StripeCheckout", () => ({
  default: ({ beforeSubmit, onSuccess }: { beforeSubmit?: ReactNode; onSuccess: () => void }) => (
    <div data-testid="card-form">
      {beforeSubmit}
      <button type="button" onClick={onSuccess}>
        Pay
      </button>
    </div>
  ),
}));

const FREE: PremiumMembership = { is_premium: false, complimentary: false, current_period_end: null, cancel_at: null };
const PREMIUM: PremiumMembership = { is_premium: true, complimentary: false, current_period_end: "2027-01-07T08:00:00.000Z", cancel_at: null };
const ENDING: PremiumMembership = { ...PREMIUM, cancel_at: "2027-01-07T08:00:00.000Z" };
const INTENT: StripeIntent = { client_secret: "pi_secret", mode: "payment", customer_id: "cus_m", amount_due_cents: 1000, price_cents: 1000 };

function renderPage() {
  return render(
    <ToastProvider>
      <MembershipPage />
    </ToastProvider>
  );
}

const button = (name: RegExp | string) => screen.getByRole("button", { name });

beforeEach(() => {
  mocks.syncPremium.mockResolvedValue(FREE);
  mocks.startPremiumUpgrade.mockResolvedValue(INTENT);
  window.history.replaceState(null, "", "/account/membership");
});

afterEach(() => {
  cleanup();
  vi.useRealTimers();
});

describe("/account/membership", () => {
  it("offers Premium to a member who doesn't have it", async () => {
    renderPage();
    expect(await screen.findByText("$10/month")).toBeTruthy();
    expect(mocks.syncPremium).toHaveBeenCalledWith("member-token");
  });

  it("the card form says what is charged today, and Back returns to the offer", async () => {
    renderPage();
    fireEvent.click(await screen.findByRole("button", { name: /upgrade to premium/i }));
    expect(await screen.findByText("$10/month, billed today.")).toBeTruthy();
    fireEvent.click(button("Back"));
    expect(screen.queryByTestId("card-form")).toBeNull();
    expect(screen.getByText("$10/month")).toBeTruthy();
  });

  it("after paying, shows the payment was received and polls until Premium, never offering it again", async () => {
    vi.useFakeTimers({ shouldAdvanceTime: true });
    renderPage();
    fireEvent.click(await screen.findByRole("button", { name: /upgrade to premium/i }));
    const pay = await screen.findByRole("button", { name: "Pay" });
    // Stripe hasn't caught up for the first two reads.
    mocks.syncPremium.mockResolvedValueOnce(FREE).mockResolvedValueOnce(FREE).mockResolvedValue(PREMIUM);
    fireEvent.click(pay);
    expect(await screen.findByText("Payment received. Activating your membership…")).toBeTruthy();
    expect(screen.queryByRole("button", { name: /upgrade to premium/i })).toBeNull();

    await act(async () => {
      await vi.advanceTimersByTimeAsync(POLL_INTERVAL_MS * 2);
    });
    expect(await screen.findByText("You're a Premium member.")).toBeTruthy();
    expect(screen.getByText("Welcome to Premium!")).toBeTruthy();
    expect(screen.queryByRole("button", { name: /upgrade to premium/i })).toBeNull();
  });

  it("after paying, brings the notice into view and focuses it, so it is seen and read out", async () => {
    const scrollIntoView = vi.fn();
    Element.prototype.scrollIntoView = scrollIntoView;
    try {
      renderPage();
      fireEvent.click(await screen.findByRole("button", { name: /upgrade to premium/i }));
      fireEvent.click(await screen.findByRole("button", { name: "Pay" }));
      const notice = await screen.findByRole("status");
      expect(notice.textContent).toBe("Payment received. Activating your membership…");
      expect(document.activeElement).toBe(notice.parentElement);
      expect(notice.parentElement?.tabIndex).toBe(-1);
      // jsdom can't ask about motion, so it counts as reduced: no animation.
      expect(scrollIntoView).toHaveBeenCalledWith({ block: "center", behavior: "instant" });
    } finally {
      delete (Element.prototype as Partial<Element>).scrollIntoView;
    }
  });

  it("says so, with a way to check again, if activation takes longer than usual", async () => {
    vi.useFakeTimers({ shouldAdvanceTime: true });
    renderPage();
    fireEvent.click(await screen.findByRole("button", { name: /upgrade to premium/i }));
    fireEvent.click(await screen.findByRole("button", { name: "Pay" }));
    await act(async () => {
      await vi.advanceTimersByTimeAsync(POLL_INTERVAL_MS * POLL_LIMIT);
    });
    expect(await screen.findByText("Payment received. We're still activating your membership.")).toBeTruthy();
    expect(screen.queryByRole("button", { name: /upgrade to premium/i })).toBeNull();

    mocks.syncPremium.mockResolvedValue(PREMIUM);
    fireEvent.click(button("Check again"));
    expect(await screen.findByText("You're a Premium member.")).toBeTruthy();
  });

  it("a second tab shows the membership when it gets focus, instead of its stale card form", async () => {
    renderPage();
    fireEvent.click(await screen.findByRole("button", { name: /upgrade to premium/i }));
    await screen.findByTestId("card-form");

    mocks.syncPremium.mockResolvedValue(PREMIUM);
    await act(async () => {
      window.dispatchEvent(new Event("focus"));
    });
    expect(await screen.findByText("You're a Premium member.")).toBeTruthy();
    expect(screen.queryByTestId("card-form")).toBeNull();
  });

  it("answers 'already Premium' from checkout by showing the membership", async () => {
    mocks.startPremiumUpgrade.mockRejectedValue(new ApiError(409, "You already have Premium.", { code: "ALREADY_ACTIVE" }));
    renderPage();
    const upgrade = await screen.findByRole("button", { name: /upgrade to premium/i });
    mocks.syncPremium.mockResolvedValue(PREMIUM);
    fireEvent.click(upgrade);
    expect(await screen.findByText("You're a Premium member.")).toBeTruthy();
    expect(screen.queryByRole("alert")).toBeNull();
  });

  it("puts a bad coupon code on the coupon field", async () => {
    mocks.startPremiumUpgrade.mockRejectedValue(
      new ApiError(400, "That code isn't valid or has expired.", { code: "INVALID_COUPON", fields: { coupon_code: "That code isn't valid or has expired." } })
    );
    renderPage();
    fireEvent.click(await screen.findByRole("button", { name: /have a coupon code/i }));
    fireEvent.change(screen.getByLabelText("Have a coupon code?"), { target: { value: "NOPE" } });
    fireEvent.click(button(/upgrade to premium/i));
    expect(await screen.findAllByText("That code isn't valid or has expired.")).not.toHaveLength(0);
    expect(mocks.startPremiumUpgrade).toHaveBeenCalledWith("member-token", "NOPE");
  });

  it("shows a cancellation after a reload, with the date in words and Keep my membership", async () => {
    mocks.syncPremium.mockResolvedValue(ENDING);
    mocks.keepPremium.mockResolvedValue(PREMIUM);
    renderPage();
    expect(await screen.findByText(/Your Premium membership ends on January 7, 2027\./)).toBeTruthy();
    expect(screen.queryByRole("button", { name: /cancel membership/i })).toBeNull();

    fireEvent.click(button("Keep my membership"));
    expect(await screen.findByText("Renews on January 7, 2027.")).toBeTruthy();
    expect(mocks.keepPremium).toHaveBeenCalledWith("member-token");
    expect(screen.getByText("You're keeping your membership. It renews on January 7, 2027.")).toBeTruthy();
    expect(button(/cancel membership/i)).toBeTruthy();
  });

  it("cancel asks first, then shows when Premium ends", async () => {
    mocks.syncPremium.mockResolvedValue(PREMIUM);
    mocks.cancelPremium.mockResolvedValue(ENDING);
    renderPage();
    fireEvent.click(await screen.findByRole("button", { name: /cancel membership/i }));
    expect(screen.getByText("Cancel your membership?")).toBeTruthy();
    expect(screen.getByText(/You keep Premium until January 7, 2027, then your account goes back to free/)).toBeTruthy();
    const [, confirmButton] = screen.getAllByRole("button", { name: /cancel membership/i });
    fireEvent.click(confirmButton!);
    expect(await screen.findByRole("button", { name: "Keep my membership" })).toBeTruthy();
    expect(screen.getByText("Your membership ends on January 7, 2027.")).toBeTruthy();
    expect(mocks.cancelPremium).toHaveBeenCalledTimes(1);
  });

  it("a complimentary member has nothing to cancel", async () => {
    mocks.syncPremium.mockResolvedValue({ ...FREE, is_premium: true, complimentary: true });
    renderPage();
    expect(await screen.findByText(/complimentary/)).toBeTruthy();
    expect(screen.queryByRole("button", { name: /cancel membership/i })).toBeNull();
  });

  it("back from a payment method that redirects, it activates and cleans the URL", async () => {
    window.history.replaceState(null, "", "/account/membership?payment_intent=pi_1&redirect_status=succeeded");
    mocks.syncPremium.mockResolvedValueOnce(FREE).mockResolvedValue(PREMIUM);
    renderPage();
    expect(await screen.findByText("You're a Premium member.")).toBeTruthy();
    expect(mocks.replace).toHaveBeenCalledWith("/account/membership");
  });

  it("explains a load failure and can try again", async () => {
    mocks.syncPremium.mockRejectedValueOnce(new ApiError(502, "We couldn't reach our payment provider."));
    renderPage();
    expect(await screen.findByText("We couldn't reach our payment provider.")).toBeTruthy();
    fireEvent.click(button("Try again"));
    expect(await screen.findByText("$10/month")).toBeTruthy();
  });
});
