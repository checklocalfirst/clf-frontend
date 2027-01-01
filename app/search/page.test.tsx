// @vitest-environment jsdom
import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({ getCategories: vi.fn(), getEnrichedBusinesses: vi.fn(), searchBusinesses: vi.fn() }));
vi.mock("@/lib/directory", async (original) => ({ ...(await original<object>()), ...mocks }));
vi.mock("@/components/Header", () => ({ default: () => null }));
vi.mock("@/components/Footer", () => ({ default: () => null }));
vi.mock("@/components/SearchBar", () => ({ default: () => null }));
vi.mock("@/components/search/NearbyControls", () => ({ default: () => null }));

vi.mock("@/lib/plexSans", () => ({ ibmPlexSans: { variable: "" } }));

import SearchPage from "./page";

/** 300 businesses, the last ones the newest. */
const businesses = Array.from({ length: 300 }, (_, i) => ({
  id: i,
  name: `Shop ${i}`,
  slug: `shop-${i}`,
  description: "A shop.",
  city: "Reno",
  state: "NV",
  created_at: new Date(Date.UTC(2026, 0, 1) + i * 60_000).toISOString(),
  primary_photo: null,
  categories: [],
  categoryNames: [],
  isNew: false,
}));

const show = async (params: Record<string, string>) => render(await SearchPage({ searchParams: Promise.resolve(params) }));
const listings = () => screen.getAllByRole("link").map((a) => a.getAttribute("href")).filter((href) => href?.startsWith("/businesses/"));

afterEach(cleanup);
beforeEach(() => {
  mocks.getCategories.mockResolvedValue([]);
  mocks.getEnrichedBusinesses.mockResolvedValue(businesses);
});

describe("search page with hundreds of businesses", () => {
  it("starts with the six newest and a link to the rest", async () => {
    await show({});
    expect(listings()).toEqual([294, 295, 296, 297, 298, 299].map((i) => `/businesses/shop-${i}`));
    expect(screen.getByRole("link", { name: "See all 300 businesses" }).getAttribute("href")).toBe("/search?all=1");
  });

  it("pages the full list, twenty at a time", async () => {
    await show({ all: "1" });
    expect(listings()).toHaveLength(20);
    expect(screen.getByRole("link", { name: "Page 2" }).getAttribute("href")).toBe("/search?all=1&page=2#results");
  });

  it("still opens an older page link", async () => {
    await show({ page: "2" });
    expect(listings()[0]).toBe("/businesses/shop-20");
  });
});
