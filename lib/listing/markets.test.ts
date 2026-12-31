import { describe, expect, it } from "vitest";
import { EMPTY_MARKETS, MARKET_CHOICES, MARKETS_VARY, marketPlaces, marketProblems, OTHER_MARKET } from "./markets";

const OWN = { name: "Makers Market", address: "1 Main St, Sparks", when: "First Saturdays, 10 to 2" };

describe("signup's markets", () => {
  it("fill in where and when for a market we know", () => {
    expect(marketPlaces({ ...EMPTY_MARKETS, picked: ["Riverside Farmers Market"] })).toEqual([
      { shop_business_id: null, shop_name: "Riverside Farmers Market", shop_url: null, note: "Idlewild Park, near the ponds, 1900 Idlewild Dr, Reno · Sundays, 9 AM to 1 PM" },
    ]);
  });

  it("take one typed in, and places that change", () => {
    const places = marketPlaces({ picked: [OTHER_MARKET, MARKETS_VARY], ...OWN });
    expect(places.map((p) => p.shop_name)).toEqual(["Makers Market", "Local pop-ups"]);
    expect(places[0].note).toBe("1 Main St, Sparks · First Saturdays, 10 to 2");
  });

  it("need at least one, and all of a typed one", () => {
    expect(Object.keys(marketProblems(EMPTY_MARKETS))).toEqual(["markets"]);
    expect(Object.keys(marketProblems({ ...EMPTY_MARKETS, picked: [OTHER_MARKET] }))).toEqual(["market_name", "market_address", "market_when"]);
    expect(marketProblems({ ...EMPTY_MARKETS, picked: [MARKETS_VARY] })).toEqual({});
  });

  it("fit the API's limits", () => {
    for (const p of marketPlaces({ ...EMPTY_MARKETS, picked: [...MARKET_CHOICES] })) {
      expect(p.note?.length).toBeLessThanOrEqual(120);
    }
  });
});
