// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from "vitest";
import { cleanup, render, screen } from "@testing-library/react";
import CategoryPage, { generateMetadata } from "./page";

const mocks = vi.hoisted(() => ({ getEnrichedBusinesses: vi.fn(), getCategories: vi.fn() }));
vi.mock("@/lib/directory", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@/lib/directory")>()),
  ...mocks,
}));
// Page chrome that needs a router or session; not what these tests are about.
vi.mock("@/lib/plexSans", () => ({ ibmPlexSans: { variable: "" } }));
vi.mock("@/components/Header", () => ({ default: () => null }));
vi.mock("@/components/Footer", () => ({ default: () => null }));
vi.mock("@/components/SearchBar", () => ({ default: () => null }));
vi.mock("@/components/search/NearbyControls", () => ({ default: () => null }));
vi.mock("@/components/search/CategoryNav", () => ({ default: () => null }));

afterEach(cleanup);

const gifts = { id: 3, name: "Gifts & Specialty", slug: "gifts-and-specialty" };
const pets = { id: 16, name: "Pets", slug: "pets" };
const params = (slug: string) => ({ params: Promise.resolve({ slug }) });

function shop(name: string, categories: Array<typeof gifts>) {
  return { name, slug: name.toLowerCase(), description: "A shop.", city: "Reno", state: "NV", primary_photo: null, isNew: false, categories, categoryNames: categories.map((c) => c.name) };
}

function setUp() {
  mocks.getCategories.mockResolvedValue([gifts, pets]);
  mocks.getEnrichedBusinesses.mockResolvedValue([shop("Juniper", [gifts]), shop("Sage", [gifts, pets]), shop("Willow", [gifts])]);
}

describe("category page", () => {
  it("lists only that category's businesses, linked to their listings", async () => {
    setUp();
    render(await CategoryPage(params("pets")));
    expect(screen.getByRole("heading", { level: 1 }).textContent).toBe("Pets in Reno & Nearby");
    expect(screen.getAllByRole("link").map((a) => a.getAttribute("href"))).toEqual([
      "/businesses/sage",
      "/membership/businesses", // "Join as a business", at the bottom of the page
    ]);
  });

  it("is its own page for search engines, unless it has too few businesses", async () => {
    setUp();
    const full = await generateMetadata(params("gifts-and-specialty"));
    expect(full.title).toBe("Gifts & Specialty in Reno & Nearby");
    expect(full.alternates?.canonical).toBe("/categories/gifts-and-specialty");
    expect(full.robots).toBeUndefined();
    expect((await generateMetadata(params("pets"))).robots).toEqual({ index: false, follow: true });
  });

  it("is a 404 for a category that doesn't exist", async () => {
    setUp();
    await expect(CategoryPage(params("nope"))).rejects.toThrow(/404|NOT_FOUND/);
  });
});
