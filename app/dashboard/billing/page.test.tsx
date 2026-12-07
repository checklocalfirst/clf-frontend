// @vitest-environment jsdom
// The billing page: what deleting the business says and does. (The card section has its
// own tests in components/billing.)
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
vi.mock("@/lib/business-dashboard", () => ({ deleteMyBusiness: mocks.deleteMyBusiness }));
vi.mock("@/components/billing/PaymentMethodSection", () => ({ default: () => <section aria-label="Update card" /> }));
vi.mock("@/components/billing/BillingPlan", () => ({ default: () => <section aria-label="Your plan" /> }));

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

describe("billing page: the card section", () => {
  it("comes first, so a failed payment is the first thing an owner sees", () => {
    renderPage();
    const card = screen.getByRole("region", { name: "Update card" });
    const plan = screen.getByRole("region", { name: "Your plan" });
    expect(card.compareDocumentPosition(plan) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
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
