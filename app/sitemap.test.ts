import { beforeEach, describe, expect, it, vi } from "vitest";
import sitemap from "./sitemap";

const mocks = vi.hoisted(() => ({ getEnrichedBusinesses: vi.fn(), getCategories: vi.fn() }));
vi.mock("@/lib/directory", () => mocks);

const paths = async () => (await sitemap()).map((entry) => new URL(entry.url).pathname);
const gifts = { id: 3, name: "Gifts", slug: "gifts" };
const pets = { id: 16, name: "Pets", slug: "pets" };
const shop = (slug: string, categories = [gifts]) => ({ slug, updated_at: "2026-12-21T23:29:56Z", categories });

describe("sitemap", () => {
  beforeEach(() => {
    mocks.getEnrichedBusinesses.mockReset();
    mocks.getCategories.mockReset().mockResolvedValue([gifts, pets]);
  });

  it("lists every live business with the date it last changed", async () => {
    mocks.getEnrichedBusinesses.mockResolvedValue([shop("the-nest")]);
    const nest = (await sitemap()).find((entry) => entry.url.endsWith("/businesses/the-nest"));
    expect(nest?.lastModified).toBe("2026-12-21T23:29:56Z");
  });

  it("lists a category once it has enough businesses", async () => {
    mocks.getEnrichedBusinesses.mockResolvedValue([shop("a", [gifts, pets]), shop("b"), shop("c")]);
    const all = await paths();
    expect(all).toContain("/categories/gifts");
    expect(all).not.toContain("/categories/pets");
  });

  it("includes both membership pages, even when the API is down", async () => {
    mocks.getEnrichedBusinesses.mockRejectedValue(new Error("down"));
    mocks.getCategories.mockRejectedValue(new Error("down"));
    expect(await paths()).toEqual(expect.arrayContaining(["/", "/membership/businesses", "/membership/locals"]));
  });
});
