import { describe, expect, it } from "vitest";
import { addressNeeds, isOnlineOnly, toggleLocationType } from "./location";

describe("toggleLocationType", () => {
  it("adds and removes chips in the chips' own order", () => {
    expect(toggleLocationType(["market"], "storefront")).toEqual(["storefront", "market"]);
    expect(toggleLocationType(["storefront", "market"], "storefront")).toEqual(["market"]);
  });

  it("makes Online only exclusive, so the address disappears", () => {
    const next = toggleLocationType(["storefront", "appointment"], "online");
    expect(next).toEqual(["online"]);
    expect(isOnlineOnly(next)).toBe(true);
    expect(addressNeeds(next)).toEqual({ street: "hidden", cityState: "hidden", zip: "hidden" });
  });

  it("drops Online only when another way is chosen", () => {
    expect(toggleLocationType(["online"], "market")).toEqual(["market"]);
  });
});
