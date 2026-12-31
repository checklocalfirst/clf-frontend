// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { STANDARD_OFFER } from "@/lib/listing/offer";
import { readOwnerListing } from "@/lib/listing/types";
import { WizardContext } from "../wizard/WizardContext";
import CategoriesStep from "./CategoriesStep";

const mocks = vi.hoisted(() => ({
  createDiscount: vi.fn(async () => ({})),
  createServices: vi.fn(async () => ({ added: 2 })),
  updateDiscount: vi.fn(async () => ({})),
  updateListingCategories: vi.fn(async () => ({})),
  getMyDiscounts: vi.fn(),
  getMyCategories: vi.fn(async () => []),
}));
vi.mock("@/lib/business-dashboard", () => mocks);
vi.mock("@/lib/listing/owner", () => mocks);
const shop = (id: number, name: string) => ({ id, name, slug: `s${id}`, status: "approved" });
const market = { shop_business_id: null, shop_name: "Riverside Farmers Market", shop_url: null, note: "Sundays" };
const stockists = vi.hoisted(() => ({
  getMyStockists: vi.fn(),
  getMyCarriedBrands: vi.fn(),
  saveMyStockists: vi.fn(async () => ({})),
  saveMyCarriedBrands: vi.fn(async () => ({})),
}));
vi.mock("@/lib/dashboard-stockists", () => stockists);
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

async function open(offers: unknown[], raw: Record<string, unknown> = {}, linksFail = false) {
  mocks.getMyDiscounts.mockResolvedValue(offers);
  stockists.getMyStockists.mockResolvedValue({ stockists: [{ id: 1, shop: null, ...market }], shop_options: [shop(7, "The Nest"), shop(9, "Segara Coffee")] });
  stockists.getMyCarriedBrands.mockResolvedValue({ brands: [], brand_options: [shop(7, "The Nest"), shop(9, "Segara Coffee")] });
  if (linksFail) stockists.getMyStockists.mockRejectedValue(new Error("down"));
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

it("saves the brands a shop carries, and nothing when there are none", async () => {
  let finish = await open([starter]);
  press("Add my brands");
  type("Or paste your list", "Acme");
  press("Add this list");
  type("Or paste your list", "Fable"); // left in the box: still saved
  press("Continue");
  await waitFor(() => expect(finish).toHaveBeenCalled());
  expect(mocks.createServices).toHaveBeenCalledWith("t", "nest", { names: ["Acme", "Fable"], category_id: 3 });

  cleanup();
  mocks.createServices.mockClear();
  finish = await open([starter]);
  press("Continue");
  await waitFor(() => expect(finish).toHaveBeenCalled());
  expect(mocks.createServices).not.toHaveBeenCalled();
});

it("links other Check Local First businesses both ways, keeping the markets already saved", async () => {
  const finish = await open([starter]);
  fireEvent.click(await screen.findByRole("button", { name: "Link a local business" }));
  type("Local brands you carry", "9");
  type("Shops that carry your products", "7");
  press("Continue");
  await waitFor(() => expect(finish).toHaveBeenCalled());
  expect(stockists.saveMyCarriedBrands).toHaveBeenCalledWith("t", "nest", [9]);
  expect(stockists.saveMyStockists).toHaveBeenCalledWith("t", "nest", [market, { shop_business_id: 7, shop_name: "The Nest", shop_url: null, note: null }]);
});

it("saves no links when none change, and works without them when they can't be loaded", async () => {
  let finish = await open([starter]);
  fireEvent.click(await screen.findByRole("button", { name: "Link a local business" }));
  type("Local brands you carry", "9");
  press("Remove Segara Coffee");
  press("Continue");
  await waitFor(() => expect(finish).toHaveBeenCalled());

  cleanup();
  finish = await open([starter], {}, true);
  expect(screen.queryByText(/See anyone you know/)).toBeNull();
  press("Continue");
  await waitFor(() => expect(finish).toHaveBeenCalled());
  expect(stockists.saveMyCarriedBrands).not.toHaveBeenCalled();
  expect(stockists.saveMyStockists).not.toHaveBeenCalled();
});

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

  it("takes an offer without an amount as it is", async () => {
    const finish = await open([]);
    type(OFFER, "Free gift wrap");
    press("Continue");
    await waitFor(() => expect(finish).toHaveBeenCalled());
    expect(mocks.createDiscount).toHaveBeenCalledWith("t", "nest", expect.objectContaining({ description: "Free gift wrap", discount_type: "fixed", value: 0 }));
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
