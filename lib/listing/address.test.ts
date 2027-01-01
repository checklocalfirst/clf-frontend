import { describe, expect, it } from "vitest";
import { cardPlace, cityState, ownLabel, placeLine, streetAddress } from "./address";

const storefront = {
  address: "123 Main St",
  city: "Reno",
  state: "NV",
  zip: "89501",
  neighborhood: "Midtown",
  location_types: ["storefront"],
};
const onlineOnly = { address: null, city: null, state: null, zip: null, neighborhood: null, location_types: ["online"] };

describe("cityState", () => {
  it.each([
    [{ city: "Reno", state: "NV" }, "Reno, NV"],
    [{ city: "Reno", state: null }, "Reno"],
    [{ city: null, state: "NV" }, "NV"],
    [{ city: null, state: null }, ""],
    [{ city: "  ", state: undefined }, ""],
    [{ city: "RENO", state: "Nv" }, "Reno, NV"],
    [{ city: "SUN VALLEY", state: "NV" }, "Sun Valley, NV"],
  ])("%j → %j", (input, expected) => {
    expect(cityState(input)).toBe(expected);
  });
});

describe("streetAddress", () => {
  it("joins the parts there are", () => {
    expect(streetAddress(storefront)).toBe("123 Main St, Reno, NV 89501");
    expect(streetAddress({ ...storefront, zip: null })).toBe("123 Main St, Reno, NV");
    expect(streetAddress({ ...storefront, city: null })).toBe("123 Main St, NV 89501");
  });

  it("is null without a street, and for an online-only business", () => {
    expect(streetAddress({ ...storefront, address: null })).toBeNull();
    expect(streetAddress({ ...storefront, address: " " })).toBeNull();
    expect(streetAddress(onlineOnly)).toBeNull();
    // An older online-only row that still has a street keeps it off the page.
    expect(streetAddress({ ...storefront, location_types: ["online"] })).toBeNull();
  });

  it("never prints null", () => {
    expect(streetAddress({ address: "1 A St", city: null, state: null, zip: null })).toBe("1 A St");
  });
});

describe("placeLine", () => {
  it("shows the city and state, with the neighborhood when asked", () => {
    expect(placeLine(storefront)).toBe("Reno, NV");
    expect(placeLine(storefront, { withNeighborhood: true })).toBe("Midtown · Reno, NV");
  });

  it("says Online for an online-only business", () => {
    expect(placeLine(onlineOnly)).toBe("Online");
    expect(placeLine({ ...onlineOnly, city: "Reno", state: "NV" })).toBe("Online · Reno, NV");
  });

  it("is null when nothing is known, so the line can be left out", () => {
    expect(placeLine({ city: null, state: null, location_types: ["market"] })).toBeNull();
    expect(placeLine({ city: null, state: null })).toBeNull();
  });

  it("never prints null", () => {
    for (const b of [onlineOnly, { city: null, state: "NV" }, { city: "Reno", state: null, neighborhood: null }]) {
      expect(placeLine(b, { withNeighborhood: true }) ?? "").not.toMatch(/null|undefined/);
    }
  });
});

describe("ownLabel", () => {
  const shop = { address: "141 E Pueblo St", city: "RENO", state: "Nv", zip: "89502" };

  it("keeps a label that says something new", () => {
    expect(ownLabel({ ...shop, address_label: " At Plumas Commons " })).toBe("At Plumas Commons");
  });

  it("drops one that repeats the city or the street", () => {
    for (const address_label of ["Reno", "reno, nv", "141 E. Pueblo St", "141 E Pueblo St, Reno, NV 89502", " ", null]) {
      expect(ownLabel({ ...shop, address_label })).toBeNull();
    }
  });
});

describe("cardPlace", () => {
  it("is one line: the city, without the owner's address label", () => {
    expect(cardPlace({ ...storefront, address_label: "At Plumas Commons" })).toBe("Reno, NV");
    expect(cardPlace({ ...onlineOnly, address_label: "South Reno" })).toBe("Online");
  });

  it("falls back to the label when there is no city", () => {
    expect(cardPlace({ city: null, state: null, location_types: ["market"], address_label: " Online and at pop-ups " })).toBe("Online and at pop-ups");
    expect(cardPlace({ city: null, state: null, address_label: " " })).toBeNull();
  });
});
