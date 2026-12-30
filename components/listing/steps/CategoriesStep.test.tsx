// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { STANDARD_OFFER } from "@/lib/listing/offer";
import { readOwnerListing } from "@/lib/listing/types";
import { WizardContext } from "../wizard/WizardContext";
import CategoriesStep from "./CategoriesStep";

const mocks = vi.hoisted(() => ({
  createDiscount: vi.fn(async () => ({})),
  updateDiscount: vi.fn(async () => ({})),
  updateListingCategories: vi.fn(async () => ({})),
  getMyDiscounts: vi.fn(),
  getMyCategories: vi.fn(async () => []),
}));
vi.mock("@/lib/business-dashboard", () => mocks);
vi.mock("@/lib/listing/owner", () => mocks);
vi.mock("@/lib/directory", async (original) => ({
  ...(await original<object>()),
  getCategories: async () => [{ id: 3, name: "Gifts & Specialty", slug: "gifts" }],
}));
vi.mock("@/lib/auth", () => ({ useAuth: () => ({ user: { user_id: "u1", access_token: "t" }, loading: false }), useToken: () => "t" }));

afterEach(() => {
  cleanup();
  vi.clearAllMocks();
});

const starter = { id: 7, ...STANDARD_OFFER };
const OFFER = "What would you like to offer? (optional)";
const type = (label: string, value: string) => fireEvent.change(screen.getByLabelText(label), { target: { value } });
const press = (name: RegExp | string) => fireEvent.click(screen.getByRole("button", { name }));

async function open(offers: unknown[], raw: Record<string, unknown> = {}) {
  mocks.getMyDiscounts.mockResolvedValue(offers);
  const finish = vi.fn(async () => {});
  const listing = readOwnerListing({ slug: "nest", status: "pending", ...raw });
  render(
    <WizardContext.Provider value={{ listing, token: "t", step: "categories", nextHref: "/next", backHref: null, refresh: async () => {}, finish }}>
      <CategoriesStep />
    </WizardContext.Provider>
  );
  fireEvent.click(await screen.findByRole("button", { name: /Gifts & Specialty/ }));
  return finish;
}

describe("the member discount, on a new listing's category step", () => {
  it("left blank, stays the starter offer, or creates it when there's none", async () => {
    let finish = await open([starter]);
    expect((screen.getByLabelText(OFFER) as HTMLInputElement).value).toBe("");
    press("Continue");
    await waitFor(() => expect(finish).toHaveBeenCalled());
    expect(mocks.updateDiscount).not.toHaveBeenCalled();
    expect(mocks.createDiscount).not.toHaveBeenCalled();

    cleanup();
    finish = await open([]);
    press("Continue");
    await waitFor(() => expect(finish).toHaveBeenCalled());
    expect(mocks.createDiscount).toHaveBeenCalledWith("t", "nest", STANDARD_OFFER);
  });

  it("replaces the starter offer", async () => {
    const finish = await open([starter]);
    type(OFFER, "$5 off your first visit");
    press("Continue");
    await waitFor(() => expect(finish).toHaveBeenCalled());
    expect(mocks.updateDiscount).toHaveBeenCalledWith("t", "nest", 7, {
      description: "$5 off your first visit", discount_type: "fixed", value: 5, active: true, code: "WELCOME",
    });
    expect(mocks.createDiscount).not.toHaveBeenCalled();
    expect(mocks.updateListingCategories).toHaveBeenCalled();
  });

  it("asks what an offer without an amount is worth", async () => {
    const finish = await open([]);
    type(OFFER, "Free gift wrap");
    press("Continue");
    await screen.findAllByText(/about how many dollars it's worth/);
    type("About how many dollars is that worth?", "4");
    press("Continue");
    await waitFor(() => expect(finish).toHaveBeenCalled());
    expect(mocks.createDiscount).toHaveBeenCalledWith("t", "nest", expect.objectContaining({ description: "Free gift wrap", discount_type: "fixed", value: 4 }));
  });

  it("leaves an offer they already wrote alone", async () => {
    const finish = await open([{ ...starter, code: "WELCOME", description: "Free gift wrap" }]);
    expect((screen.getByLabelText(OFFER) as HTMLInputElement).value).toBe("Free gift wrap");
    press("Continue");
    await waitFor(() => expect(finish).toHaveBeenCalled());
    expect(mocks.updateDiscount).not.toHaveBeenCalled();
  });

  it("isn't on the page once the listing has been submitted", async () => {
    const finish = await open([starter], { listing_submitted_at: "2026-12-30T00:00:00Z" });
    expect(screen.queryByLabelText(OFFER)).toBeNull();
    press("Continue");
    await waitFor(() => expect(finish).toHaveBeenCalled());
    expect(mocks.getMyDiscounts).not.toHaveBeenCalled();
  });
});
