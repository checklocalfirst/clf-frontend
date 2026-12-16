// @vitest-environment jsdom
// The billing page's plan and membership sections: "Cancel membership" says what it does and
// survives a reload, "Keep my membership" undoes it, and an upgrade shows the exact amount
// before charging, then reads the plan back instead of trusting the upgrade's answer.
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import type { Membership, UpgradePreview } from "@/lib/billing/membership";
import type { Business } from "@/lib/directory";
import { ApiError } from "@/lib/api";
import BillingPlan from "./BillingPlan";

const mocks = vi.hoisted(() => ({
  business: {} as Record<string, unknown>,
  setBusiness: vi.fn(),
  toast: { success: vi.fn(), error: vi.fn() },
  loadMembership: vi.fn(),
  cancelMembership: vi.fn(),
  keepMembership: vi.fn(),
  previewPremiumUpgrade: vi.fn(),
  upgradeToPremium: vi.fn(),
  waitForPlan: vi.fn(),
  getMyBusiness: vi.fn(),
  viewOwnerPlan: vi.fn(),
  saveOwnerPlan: vi.fn(),
}));

vi.mock("@/lib/auth", () => ({
  useToken: () => "owner-token",
  // useApiResource follows who is signed in.
  useAuth: () => ({ user: { user_id: "owner-1", access_token: "owner-token" } }),
}));
vi.mock("@/components/dashboard/BusinessContext", () => ({
  useBusiness: () => ({ business: mocks.business as unknown as Business, setBusiness: mocks.setBusiness, refetch: vi.fn() }),
}));
vi.mock("@/components/dashboard/ToastProvider", () => ({ useToast: () => mocks.toast }));
vi.mock("@/lib/premiumChoice", async (importOriginal) => ({
  ...(await importOriginal<object>()),
  viewOwnerPlan: mocks.viewOwnerPlan,
  saveOwnerPlan: mocks.saveOwnerPlan,
}));
vi.mock("@/lib/business-dashboard", () => ({ getMyBusiness: mocks.getMyBusiness }));
vi.mock("@/lib/billing/membership", async (importOriginal) => ({
  ...(await importOriginal<object>()),
  loadMembership: mocks.loadMembership,
  cancelMembership: mocks.cancelMembership,
  keepMembership: mocks.keepMembership,
  previewPremiumUpgrade: mocks.previewPremiumUpgrade,
  upgradeToPremium: mocks.upgradeToPremium,
  waitForPlan: mocks.waitForPlan,
}));

// 01:00 UTC on Jan 7 is still Jan 6 in Reno: the page and the email both say January 6.
const PERIOD_END = "2027-01-07T01:00:12.000Z";
const renewing = (fields: Partial<Membership> = {}): Membership => ({
  billing_status: "active",
  plan: "basic",
  current_period_end: PERIOD_END,
  cancel_at: null,
  ...fields,
});
const PREVIEW: UpgradePreview = { amount_due_cents: 2613, currency: "usd", proration_date: 1_796_605_237, current_period_end: PERIOD_END };

const PLAN_VIEW = { kind: "none", ends_on: null, choice: null, renews_on: null, prices: { premium: "$49.99", basic: "$19.99" } };

const text = () => document.body.textContent ?? "";
const button = (name: string | RegExp) => screen.getByRole("button", { name });

beforeEach(() => {
  vi.clearAllMocks();
  mocks.business = { id: 51, slug: "qa-fixbill-2", name: "QA Fixbill 2", business_tier: "basic", billing_status: "active", is_comped: false };
  mocks.loadMembership.mockResolvedValue(renewing());
  mocks.getMyBusiness.mockResolvedValue({ ...mocks.business, business_tier: "premium" });
});
afterEach(cleanup);

describe("Membership: cancel and keep", () => {
  it("shows the plan, its renewal date and Cancel membership (not 'Cancel Premium')", async () => {
    render(<BillingPlan />);
    await screen.findByText("Renews on January 6, 2027.");
    expect(text()).toContain("Basic · $19.99 a month");
    expect(button("Cancel membership")).toBeTruthy();
    expect(text()).not.toMatch(/Cancel Premium|reverts to Basic|\$30 difference/);
    expect(mocks.loadMembership).toHaveBeenCalledWith("owner-token", "qa-fixbill-2");
  });

  it("asks first, telling the truth: the listing stays live until the date, then it's removed", async () => {
    mocks.cancelMembership.mockResolvedValue(renewing({ cancel_at: PERIOD_END }));
    render(<BillingPlan />);
    fireEvent.click(await screen.findByRole("button", { name: "Cancel membership" }));

    expect(screen.getByText("Cancel your membership?")).toBeTruthy();
    expect(text()).toContain(
      "Your listing stays live until January 6, 2027, then it's removed from Check Local First. You can keep your membership any time before then."
    );
    expect(mocks.cancelMembership).not.toHaveBeenCalled();
    fireEvent.click(button("Go back"));
    expect(screen.queryByText("Cancel your membership?")).toBeNull();

    fireEvent.click(button("Cancel membership"));
    fireEvent.click(screen.getAllByRole("button", { name: "Cancel membership" }).at(-1)!);
    await screen.findByRole("button", { name: "Keep my membership" });
    expect(mocks.cancelMembership).toHaveBeenCalledWith("owner-token", "qa-fixbill-2");
    expect(text()).toContain("Your membership ends on January 6, 2027. Your listing stays live until then");
    expect(mocks.toast.success).toHaveBeenCalledWith("Your membership ends on January 6, 2027.");
    // A membership about to end can't be upgraded until it's kept.
    expect(screen.queryByRole("button", { name: "Upgrade to Premium" })).toBeNull();
    expect(text()).toContain("To upgrade to Premium, keep your membership first.");
  });

  it("still shows a pending cancellation after a reload (read from Stripe on load)", async () => {
    mocks.loadMembership.mockResolvedValue(renewing({ cancel_at: PERIOD_END }));
    render(<BillingPlan />);
    await screen.findByRole("button", { name: "Keep my membership" });
    expect(screen.queryByRole("button", { name: "Cancel membership" })).toBeNull();
    expect(text()).toContain("Your membership ends on January 6, 2027.");
  });

  it("Keep my membership puts it back to renewing", async () => {
    mocks.loadMembership.mockResolvedValue(renewing({ cancel_at: PERIOD_END }));
    mocks.keepMembership.mockResolvedValue(renewing());
    render(<BillingPlan />);
    fireEvent.click(await screen.findByRole("button", { name: "Keep my membership" }));
    await screen.findByText("Renews on January 6, 2027.");
    expect(mocks.keepMembership).toHaveBeenCalledWith("owner-token", "qa-fixbill-2");
    expect(mocks.toast.success).toHaveBeenCalledWith("You're keeping your membership. It renews on January 6, 2027.");
    expect(button("Cancel membership")).toBeTruthy();
  });

  it("offers a retry when the membership can't be read", async () => {
    mocks.loadMembership.mockRejectedValueOnce(new ApiError(500, "Something went wrong."));
    render(<BillingPlan />);
    fireEvent.click(await screen.findByRole("button", { name: "Try again" }));
    await screen.findByText("Renews on January 6, 2027.");
  });
});

describe("Your plan", () => {
  it("Premium (paid): Cancel membership, and Switch to Basic at the next bill after a confirm", async () => {
    mocks.business.business_tier = "premium";
    mocks.loadMembership.mockResolvedValue(renewing({ plan: "premium" }));
    mocks.viewOwnerPlan.mockResolvedValue({ ...PLAN_VIEW, kind: "paid", renews_on: "2027-01-06" });
    mocks.saveOwnerPlan.mockResolvedValue({ ...PLAN_VIEW, kind: "switching", ends_on: "2027-01-05", choice: "basic" });
    render(<BillingPlan />);
    await screen.findByText("Renews on January 6, 2027.");
    expect(text()).toContain("Premium · $49.99 a month");
    fireEvent.click(await screen.findByRole("button", { name: "Switch to Basic" }));
    const dialog = await screen.findByRole("dialog");
    expect(dialog.textContent).toContain("You keep Premium until your next bill on January 6, 2027.");
    fireEvent.click(within(dialog).getByRole("button", { name: "Switch to Basic" }));
    await screen.findByText(/You're switching to Basic. You keep Premium until January 5, 2027/);
    expect(mocks.saveOwnerPlan).toHaveBeenCalledWith("owner-token", "qa-fixbill-2", "basic");
    expect(screen.queryByRole("button", { name: "Upgrade to Premium" })).toBeNull();
  });

  it("Premium (free, ending): Keep Premium is picked unless they choose Basic", async () => {
    mocks.business.business_tier = "premium";
    // The API reports free Premium as Premium even though Stripe bills Basic.
    mocks.loadMembership.mockResolvedValue(renewing({ plan: "premium" }));
    mocks.viewOwnerPlan.mockResolvedValue({ ...PLAN_VIEW, kind: "free", ends_on: "2027-03-14" });
    mocks.saveOwnerPlan.mockResolvedValue({ ...PLAN_VIEW, kind: "free", ends_on: "2027-03-14", choice: "basic" });
    render(<BillingPlan />);
    const keep = await screen.findByRole("button", { name: "Keep Premium ($49.99 a month)" });
    expect(keep.getAttribute("aria-pressed")).toBe("true");
    expect(text()).toContain("Your free Premium lasts until March 14, 2027.");
    fireEvent.click(button("Switch to Basic ($19.99 a month)"));
    await screen.findByText("After March 14, 2027 your plan is Basic, $19.99 a month.");
  });

  it("shows nothing before the first payment (the card section handles that)", () => {
    mocks.business.billing_status = "awaiting_payment";
    const { container } = render(<BillingPlan />);
    expect(container.textContent).toBe("");
    expect(mocks.loadMembership).not.toHaveBeenCalled();
  });

  it("catches the dashboard up when Stripe already bills a plan it didn't know about", async () => {
    mocks.loadMembership.mockResolvedValue(renewing({ plan: "premium" }));
    render(<BillingPlan />);
    await waitFor(() => expect(mocks.setBusiness).toHaveBeenCalledWith(expect.objectContaining({ business_tier: "premium" })));
    expect(text()).toContain("Premium · $49.99 a month");
  });
});

describe("Upgrade to Premium", () => {
  it("shows the exact amount due today before charging, then reads the plan back", async () => {
    mocks.previewPremiumUpgrade.mockResolvedValue(PREVIEW);
    mocks.upgradeToPremium.mockResolvedValue(undefined);
    let confirmPlan: (membership: Membership) => void = () => {};
    mocks.waitForPlan.mockReturnValue(new Promise<Membership>((resolve) => (confirmPlan = resolve)));
    render(<BillingPlan />);

    fireEvent.click(await screen.findByRole("button", { name: "Upgrade to Premium" }));
    await screen.findByText("Upgrade to Premium?");
    expect(text()).toContain(
      "You'll be charged $26.13 today, the prorated difference for the rest of this billing period. Your membership then renews as Premium on January 6, 2027."
    );
    expect(mocks.upgradeToPremium).not.toHaveBeenCalled();

    fireEvent.click(button("Pay $26.13 and upgrade"));
    const notice = await screen.findByText(/Payment received\. Premium turns on in a moment\./);
    // The Upgrade button that had focus is gone: focus is on the notice, not lost.
    await waitFor(() => expect(document.activeElement).toBe(notice.parentElement));
    expect(mocks.upgradeToPremium).toHaveBeenCalledWith("owner-token", "qa-fixbill-2", PREVIEW.proration_date);
    expect(mocks.waitForPlan).toHaveBeenCalledWith("owner-token", "qa-fixbill-2", "premium");
    // Never the upgrade's own answer: only a real business goes back into the dashboard.
    expect(mocks.setBusiness).not.toHaveBeenCalled();

    confirmPlan(renewing({ plan: "premium" }));
    await waitFor(() => expect(mocks.toast.success).toHaveBeenCalledWith("You're on Premium."));
    expect(mocks.setBusiness).toHaveBeenCalledWith(expect.objectContaining({ slug: "qa-fixbill-2", name: "QA Fixbill 2", business_tier: "premium" }));
    expect(screen.queryByText(/Payment received/)).toBeNull();
    // The notice that had focus went too: focus moves to the plan line, which now says Premium.
    expect(document.activeElement?.tagName).toBe("P");
    expect(document.activeElement?.textContent).toContain("Premium · ");
  });

  it("keeps the button focused while checking the price, and 'Not now' hands focus back to it", async () => {
    let answer: (preview: UpgradePreview) => void = () => {};
    mocks.previewPremiumUpgrade.mockReturnValue(new Promise<UpgradePreview>((resolve) => (answer = resolve)));
    render(<BillingPlan />);
    const upgrade = await screen.findByRole("button", { name: "Upgrade to Premium" });
    upgrade.focus();
    fireEvent.click(upgrade);

    // Not `disabled`, which would drop focus; a second press does nothing.
    expect(upgrade.textContent).toBe("Checking the price…");
    expect(upgrade.hasAttribute("disabled")).toBe(false);
    expect(upgrade.getAttribute("aria-disabled")).toBe("true");
    fireEvent.click(upgrade);
    expect(mocks.previewPremiumUpgrade).toHaveBeenCalledTimes(1);

    answer(PREVIEW);
    await screen.findByText("Upgrade to Premium?");
    fireEvent.click(button("Not now"));
    expect(screen.queryByRole("dialog")).toBeNull();
    expect(document.activeElement).toBe(screen.getByRole("button", { name: "Upgrade to Premium" }));
  });

  it("says plainly when nothing is due today (a promotion covers it), and never 'Payment received'", async () => {
    mocks.previewPremiumUpgrade.mockResolvedValue({ ...PREVIEW, amount_due_cents: 0 });
    mocks.upgradeToPremium.mockResolvedValue(undefined);
    mocks.waitForPlan.mockReturnValue(new Promise<Membership>(() => {})); // still reading the plan back
    render(<BillingPlan />);
    fireEvent.click(await screen.findByRole("button", { name: "Upgrade to Premium" }));
    await screen.findByText("Upgrade to Premium?");
    expect(text()).toContain("Nothing is due today. Your membership then renews as Premium on January 6, 2027.");

    fireEvent.click(within(screen.getByRole("dialog")).getByRole("button", { name: "Upgrade to Premium" }));
    expect((await screen.findByRole("status")).textContent).toBe("Premium turns on in a moment.");
    expect(text()).not.toContain("Payment received");
  });

  it("drops the message as soon as the plan reads Premium, even before the dashboard reloads", async () => {
    mocks.previewPremiumUpgrade.mockResolvedValue(PREVIEW);
    mocks.upgradeToPremium.mockResolvedValue(undefined);
    mocks.waitForPlan.mockResolvedValue(renewing({ plan: "premium" }));
    mocks.getMyBusiness.mockReturnValue(new Promise(() => {})); // the dashboard reload never finishes
    render(<BillingPlan />);
    fireEvent.click(await screen.findByRole("button", { name: "Upgrade to Premium" }));
    fireEvent.click(await screen.findByRole("button", { name: "Pay $26.13 and upgrade" }));
    await waitFor(() => expect(text()).toContain("Premium · "));
    expect(screen.queryByText(/turns on in a moment/)).toBeNull();
  });

  it("without a preview, says it's prorated and at most $30.00, and charges from now", async () => {
    mocks.previewPremiumUpgrade.mockRejectedValue(new ApiError(500, "Something went wrong."));
    mocks.upgradeToPremium.mockResolvedValue(undefined);
    mocks.waitForPlan.mockResolvedValue(renewing({ plan: "premium" }));
    render(<BillingPlan />);
    fireEvent.click(await screen.findByRole("button", { name: "Upgrade to Premium" }));
    await screen.findByText("Upgrade to Premium?");
    expect(text()).toContain("prorated difference between Basic and Premium for the rest of this billing period today, up to $30.00");
    fireEvent.click(button("Upgrade and pay"));
    await waitFor(() => expect(mocks.upgradeToPremium).toHaveBeenCalledWith("owner-token", "qa-fixbill-2", undefined));
  });

  it("a declined card: says nothing was charged and stays on Basic", async () => {
    mocks.previewPremiumUpgrade.mockResolvedValue(PREVIEW);
    mocks.upgradeToPremium.mockRejectedValue(new ApiError(402, "Upgrade payment failed: Your card was declined.", { code: "PAYMENT_FAILED" }));
    render(<BillingPlan />);
    fireEvent.click(await screen.findByRole("button", { name: "Upgrade to Premium" }));
    fireEvent.click(await screen.findByRole("button", { name: "Pay $26.13 and upgrade" }));
    await waitFor(() =>
      expect(mocks.toast.error).toHaveBeenCalledWith("Your card was declined, so nothing was charged. Update your card, then try again.")
    );
    expect(screen.queryByText(/Payment received/)).toBeNull();
    expect(mocks.waitForPlan).not.toHaveBeenCalled();
    expect(text()).toContain("Basic · $19.99 a month");
  });

  it("if the plan still reads Basic after every try, keeps the payment message and suggests a refresh", async () => {
    mocks.previewPremiumUpgrade.mockResolvedValue(PREVIEW);
    mocks.upgradeToPremium.mockResolvedValue(undefined);
    mocks.waitForPlan.mockResolvedValue(null);
    render(<BillingPlan />);
    fireEvent.click(await screen.findByRole("button", { name: "Upgrade to Premium" }));
    fireEvent.click(await screen.findByRole("button", { name: "Pay $26.13 and upgrade" }));
    await screen.findByText(/If this page still says Basic, refresh it\./);
    expect(mocks.setBusiness).not.toHaveBeenCalled();
  });
});
