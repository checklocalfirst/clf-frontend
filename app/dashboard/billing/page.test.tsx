// @vitest-environment jsdom
// The billing page: where "Update card" shows, and what deleting the business says and does.
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { ToastProvider } from "@/components/dashboard/ToastProvider";
import type { Business } from "@/lib/directory";
import BillingPage from "./page";

const mocks = vi.hoisted(() => ({
  router: { push: vi.fn(), replace: vi.fn() },
  logout: vi.fn(),
  refetch: vi.fn(),
  setBusiness: vi.fn(),
  deleteMyBusiness: vi.fn(),
  accountType: "business" as "business" | "admin",
  business: {} as Record<string, unknown>,
}));

vi.mock("next/navigation", () => ({ useRouter: () => mocks.router, useSearchParams: () => new URLSearchParams() }));
vi.mock("@/lib/auth", () => ({
  useToken: () => "owner-token",
  useAuth: () => ({ user: { accountType: mocks.accountType }, logout: mocks.logout }),
}));
vi.mock("@/components/dashboard/BusinessContext", () => ({
  useBusiness: () => ({ business: mocks.business as unknown as Business, setBusiness: mocks.setBusiness, refetch: mocks.refetch }),
}));
vi.mock("@/lib/business-dashboard", () => ({
  deleteMyBusiness: mocks.deleteMyBusiness,
  upgradeBusinessTier: vi.fn(),
  cancelBusinessTier: vi.fn(),
}));
vi.mock("./UpdateCard", () => ({
  default: ({ billingStatus }: { billingStatus: string }) => <section aria-label="Update card">{billingStatus}</section>,
}));

beforeEach(() => {
  mocks.accountType = "business";
  mocks.business = { slug: "nest", name: "Nest Goods", business_tier: "basic", billing_status: "active", is_comped: false };
  mocks.deleteMyBusiness.mockResolvedValue({ account_deleted: true });
});
afterEach(() => {
  cleanup();
  vi.clearAllMocks();
});

const renderPage = () =>
  render(
    <ToastProvider>
      <BillingPage />
    </ToastProvider>
  );

async function deleteBusiness() {
  fireEvent.click(screen.getByRole("button", { name: "Delete Business" }));
  fireEvent.click(await screen.findByRole("button", { name: "Delete Everything" }));
  await waitFor(() => expect(mocks.deleteMyBusiness).toHaveBeenCalledWith("owner-token", "nest"));
}

describe("billing page: Update card", () => {
  it("puts it first for a past-due owner", () => {
    mocks.business.billing_status = "past_due";
    renderPage();
    const card = screen.getByRole("region", { name: "Update card" });
    const plan = screen.getByText("Current Plan");
    expect(card.compareDocumentPosition(plan) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
  });

  it("offers it to a healthy owner, but not on a complimentary or ended plan", () => {
    renderPage();
    expect(screen.getByRole("region", { name: "Update card" })).toBeTruthy();
    cleanup();
    mocks.business.is_comped = true;
    renderPage();
    expect(screen.queryByRole("region", { name: "Update card" })).toBeNull();
    cleanup();
    mocks.business = { ...mocks.business, is_comped: false, billing_status: "canceled" };
    renderPage();
    expect(screen.queryByRole("region", { name: "Update card" })).toBeNull();
  });

  it("sends an owner who hasn't paid yet to finish signing up", () => {
    mocks.business.billing_status = "awaiting_payment";
    renderPage();
    expect(screen.queryByRole("region", { name: "Update card" })).toBeNull();
    expect(screen.getByRole("link", { name: "Finish payment" }).getAttribute("href")).toBe("/signup?type=business");
  });
});

describe("billing page: deleting the business", () => {
  it("says the login goes too, and signs the owner out when it did", async () => {
    renderPage();
    expect(screen.getAllByText(/Your login is deleted too, unless you own another business\./).length).toBeGreaterThan(0);
    await deleteBusiness();
    await waitFor(() => expect(mocks.router.push).toHaveBeenCalledWith("/"));
    expect(mocks.logout).toHaveBeenCalled();
  });

  it("tells an admin their login stays, and takes them back to admin still signed in", async () => {
    mocks.accountType = "admin";
    mocks.deleteMyBusiness.mockResolvedValue({ account_deleted: false });
    renderPage();
    expect(screen.getAllByText(/Your admin login stays\./).length).toBeGreaterThan(0);
    await deleteBusiness();
    await waitFor(() => expect(mocks.router.push).toHaveBeenCalledWith("/admin"));
    expect(mocks.logout).not.toHaveBeenCalled();
  });

  it("keeps an owner of another business signed in and reloads the dashboard", async () => {
    mocks.deleteMyBusiness.mockResolvedValue({ account_deleted: false });
    renderPage();
    await deleteBusiness();
    await waitFor(() => expect(mocks.router.push).toHaveBeenCalledWith("/dashboard"));
    expect(mocks.refetch).toHaveBeenCalled();
    expect(mocks.logout).not.toHaveBeenCalled();
  });
});
