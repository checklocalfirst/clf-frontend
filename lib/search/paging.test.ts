import { describe, expect, it } from "vitest";
import { pageWindow, paginate, parsePage, resultCountLabel, searchHref } from "./paging";

describe("search paging", () => {
  it("reads ?page= as a whole number from 1, defaulting to 1", () => {
    expect(parsePage("3")).toBe(3);
    for (const raw of [undefined, "", "0", "-2", "1.5", "abc"]) expect(parsePage(raw)).toBe(1);
  });

  it("pages a whole list like the API pages /search", () => {
    const items = Array.from({ length: 45 }, (_, i) => i);
    expect(paginate(items, 1)).toEqual({ data: items.slice(0, 20), pagination: { page: 1, limit: 20, total: 45, totalPages: 3 } });
    expect(paginate(items, 3).data).toEqual([40, 41, 42, 43, 44]);
    expect(paginate([], 1).pagination).toEqual({ page: 1, limit: 20, total: 0, totalPages: 0 });
  });

  it("links the first, last and nearby pages, with gaps for the rest", () => {
    expect(pageWindow(1, 1)).toEqual([1]);
    expect(pageWindow(1, 3)).toEqual([1, 2, 3]);
    expect(pageWindow(5, 12)).toEqual([1, "gap", 4, 5, 6, "gap", 12]);
    expect(pageWindow(1, 12)).toEqual([1, 2, "gap", 12]);
    expect(pageWindow(12, 12)).toEqual([1, "gap", 11, 12]);
    // One skipped page shows as itself, not as a gap.
    expect(pageWindow(4, 6)).toEqual([1, 2, 3, 4, 5, 6]);
  });

  it("says result or results", () => {
    expect(resultCountLabel(1)).toBe("1 result");
    expect(resultCountLabel(0)).toBe("0 results");
    expect(resultCountLabel(21)).toBe("21 results");
  });

  it("builds /search URLs with only what is set", () => {
    expect(searchHref({})).toBe("/search");
    expect(searchHref({ q: "yoga & tea", page: 1 })).toBe("/search?q=yoga+%26+tea");
    expect(searchHref({ q: "leash", category: "pets", page: 2 })).toBe("/search?q=leash&category=pets&page=2");
    expect(searchHref({ q: "tea", nearby: { lat: 39.5, lng: -119.8, miles: 30 }, page: 3 })).toBe("/search?q=tea&lat=39.5&lng=-119.8&page=3");
    expect(searchHref({ all: true, page: 2 })).toBe("/search?all=1&page=2");
    expect(searchHref({ all: true, q: "tea" })).toBe("/search?q=tea");
  });

  it("sends a category on its own to its own page, and keeps /search for anything narrower", () => {
    expect(searchHref({ category: "pets" })).toBe("/categories/pets");
    expect(searchHref({ category: "pets", nearby: { lat: 39.5, lng: -119.8, miles: 30 } })).toContain("/search?category=pets&");
  });
});
