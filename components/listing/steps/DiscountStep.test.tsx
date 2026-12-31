// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import type { Discount } from "@/lib/business-dashboard";
import { readOwnerListing } from "@/lib/listing/types";
import { WizardContext, type WizardValue } from "../wizard/WizardContext";
import { STANDARD_OFFER } from "@/lib/listing/offer";
import DiscountStep from "./DiscountStep";

const mocks = vi.hoisted(() => ({
  createDiscount: vi.fn(async () => ({})),
  updateDiscount: vi.fn(async () => ({})),
  refetch: vi.fn(),
  resource: { data: null as unknown, loading: false, error: null as string | null },
}));
vi.mock("@/lib/business-dashboard", () => ({
  createDiscount: mocks.createDiscount,
  updateDiscount: mocks.updateDiscount,
  getMyDiscounts: vi.fn(),
}));
vi.mock("@/lib/useApiResource", () => ({
  useApiResource: () => ({ ...mocks.resource, refetch: mocks.refetch, setData: vi.fn() }),
}));

afterEach(() => {
  cleanup();
  vi.clearAllMocks();
});

const listing = readOwnerListing({ id: 1, slug: "example-goods", name: "Example Goods Co.", business_tier: "basic", location_types: ["storefront"] });

function renderStep() {
  const finish = vi.fn(async () => {});
  const value: WizardValue = { listing, token: "token", step: "discount", nextHref: "/dashboard/listing/photos", backHref: null, refresh: vi.fn(async () => {}), finish };
  render(
    <WizardContext.Provider value={value}>
      <DiscountStep />
    </WizardContext.Provider>
  );
  return finish;
}

const KEEP = `Keep "10% off one item"`;
const welcome = { id: 7, ...STANDARD_OFFER } as unknown as Discount;

describe("DiscountStep", () => {
  it("can't create a second offer when the offers didn't load", async () => {
    mocks.resource = { data: null, loading: false, error: "We couldn't reach Check Local First." };
    const finish = renderStep();
    expect(screen.getByRole("alert").textContent).toContain("We couldn't load your current offer.");
    expect(screen.queryByText(KEEP)).toBeNull();

    fireEvent.click(screen.getByRole("button", { name: "Try again" }));
    expect(mocks.refetch).toHaveBeenCalled();
    expect(mocks.createDiscount).not.toHaveBeenCalled();
    expect(finish).not.toHaveBeenCalled();
    expect(screen.getByRole("link", { name: "Skip for now" }).getAttribute("href")).toBe("/dashboard/listing/photos");
  });

  it("Keep changes nothing when there's already an offer", async () => {
    mocks.resource = { data: [welcome], loading: false, error: null };
    const finish = renderStep();
    fireEvent.click(screen.getByLabelText(KEEP));
    fireEvent.click(screen.getByRole("button", { name: "Continue" }));
    await waitFor(() => expect(finish).toHaveBeenCalled());
    expect(mocks.createDiscount).not.toHaveBeenCalled();
  });

  it("Keep creates the welcome offer only when the business has none", async () => {
    mocks.resource = { data: [], loading: false, error: null };
    const finish = renderStep();
    fireEvent.click(screen.getByLabelText(KEEP));
    fireEvent.click(screen.getByRole("button", { name: "Continue" }));
    await waitFor(() => expect(finish).toHaveBeenCalled());
    expect(mocks.createDiscount).toHaveBeenCalledTimes(1);
  });

  it("starts on writing their own while they only have the starter offer, and on keeping a real one", () => {
    mocks.resource = { data: [welcome], loading: false, error: null };
    renderStep();
    expect((screen.getByLabelText("Write my own") as HTMLInputElement).checked).toBe(true);
    cleanup();
    mocks.resource = { data: [{ ...welcome, code: "NEST5", description: "$5 off your first visit" }], loading: false, error: null };
    renderStep();
    expect((screen.getByLabelText('Keep "$5 off your first visit"') as HTMLInputElement).checked).toBe(true);
  });

  it("stays on screen while the offers are fetched again", () => {
    mocks.resource = { data: [welcome], loading: true, error: null };
    renderStep();
    expect(screen.getByText(KEEP)).toBeTruthy();
  });
});
