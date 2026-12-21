// @vitest-environment jsdom
import { useEffect, useState } from "react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import WhereToFindUsPage from "./page";

const api = vi.hoisted(() => ({
  saveMyStockists: vi.fn(),
  saveMyCarriedBrands: vi.fn(),
}));

vi.mock("@/components/dashboard/BusinessContext", () => ({
  useBusiness: () => ({ business: { id: 7, slug: "blooming-meraki", name: "Blooming Meraki" } }),
}));
vi.mock("@/lib/auth", () => ({ useToken: () => "token" }));
vi.mock("@/components/dashboard/ToastProvider", () => ({ useToast: () => ({ success: () => {}, error: () => {} }) }));
vi.mock("@/lib/dashboard-stockists", () => ({
  getMyStockists: async () => ({
    stockists: [
      { id: 1, shop_business_id: 61, shop_name: "The Shoppe at Hillcrest", shop_url: null, note: null, shop: { id: 61, name: "The Shoppe at Hillcrest", slug: "hillcrest", status: "not_live" } },
    ],
    shop_options: [{ id: 3, name: "The Nest", slug: "the-nest", status: "approved" }],
  }),
  saveMyStockists: api.saveMyStockists,
  getMyCarriedBrands: async () => ({ brands: [], brand_options: [{ id: 3, name: "The Nest", slug: "the-nest", status: "approved" }] }),
  saveMyCarriedBrands: api.saveMyCarriedBrands,
}));
vi.mock("@/lib/useApiResource", () => ({
  useApiResource: <T,>(fetcher: (token: string) => Promise<T>) => {
    const [result, setResult] = useState<{ data: T | null; loading: boolean }>({ data: null, loading: true });
    useEffect(() => {
      void fetcher("token").then((data) => setResult({ data, loading: false }));
      // eslint-disable-next-line react-hooks/exhaustive-deps
    }, []);
    return { ...result, error: null, refetch: () => {}, setData: () => {} };
  },
}));

afterEach(cleanup);

describe("owner dashboard: Where to Find Us", () => {
  it("shows both parts in the owner's words, with a link that isn't live yet kept", async () => {
    render(<WhereToFindUsPage />);
    expect(screen.getByRole("heading", { name: "Where to Find Us" })).toBeTruthy();
    expect(screen.getByRole("heading", { name: "Shops, markets and pop-ups that sell your products" })).toBeTruthy();
    expect(screen.getByRole("heading", { name: "Local brands you sell" })).toBeTruthy();
    expect(await screen.findByText(/isn.t live yet, so the listing shows its name without a link/)).toBeTruthy();
  });

  it("saves the places in order, for this owner's business", async () => {
    api.saveMyStockists.mockResolvedValue({ stockists: [], shop_options: [] });
    render(<WhereToFindUsPage />);
    await screen.findByText(/isn.t live yet/);
    fireEvent.click(screen.getByRole("button", { name: "+ Add a place" }));
    const names = screen.getAllByLabelText("Name shown");
    fireEvent.change(names.at(-1)!, { target: { value: "Midtown Farmers Market" } });
    fireEvent.click(screen.getByRole("button", { name: "Save shops" }));
    await waitFor(() => expect(api.saveMyStockists).toHaveBeenCalled());
    expect(api.saveMyStockists).toHaveBeenCalledWith("token", "blooming-meraki", [
      { shop_business_id: 61, shop_name: "The Shoppe at Hillcrest", shop_url: null, note: null },
      { shop_business_id: null, shop_name: "Midtown Farmers Market", shop_url: null, note: null },
    ]);
  });

  it("adds a live brand from the list", async () => {
    api.saveMyCarriedBrands.mockResolvedValue({ brands: [{ id: 3, name: "The Nest", slug: "the-nest", status: "approved" }], brand_options: [] });
    render(<WhereToFindUsPage />);
    const select = (await screen.findByLabelText("Add a brand")) as HTMLSelectElement;
    await waitFor(() => expect(select.options.length).toBe(2));
    fireEvent.change(select, { target: { value: "3" } });
    fireEvent.click(screen.getByRole("button", { name: "+ Add" }));
    fireEvent.click(screen.getByRole("button", { name: "Save brands" }));
    await waitFor(() => expect(api.saveMyCarriedBrands).toHaveBeenCalledWith("token", "blooming-meraki", [3]));
  });
});
