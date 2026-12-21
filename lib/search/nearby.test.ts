import { describe, expect, it } from "vitest";
import { AREAS, DEFAULT_MILES, parseNearby, roundPoint, splitNearMe } from "./nearby";
import { searchHref } from "./paging";

describe("nearby search", () => {
  it("reads a shared location, a picked area and a distance from the URL", () => {
    expect(parseNearby({ lat: "39.5", lng: "-119.8" })).toEqual({ lat: 39.5, lng: -119.8, miles: DEFAULT_MILES });
    expect(parseNearby({ near: "sparks", within: "5" })).toMatchObject({ miles: 5, area: { name: "Sparks" } });
  });

  it("ignores places and distances that make no sense", () => {
    for (const params of [{}, { lat: "39.5" }, { lat: "abc", lng: "1" }, { lat: "95", lng: "0" }, { near: "atlantis" }]) {
      expect(parseNearby(params)).toBeUndefined();
    }
    expect(parseNearby({ near: "sparks", within: "9999" })?.miles).toBe(DEFAULT_MILES);
  });

  it("survives a round trip through every kind of search link", () => {
    for (const nearby of [parseNearby({ near: "sparks", within: "5" }), parseNearby({ lat: "39.514", lng: "-119.804" })]) {
      const url = new URL(searchHref({ q: "tea", nearby, page: 2 }), "https://x.test");
      expect(parseNearby(Object.fromEntries(url.searchParams))).toEqual(nearby);
    }
  });

  it("blurs a device's location to about a block", () => {
    expect(roundPoint({ lat: 39.5142371, lng: -119.8042199 })).toEqual({ lat: 39.514, lng: -119.804 });
  });

  it.each([
    ["coffee near me", "coffee", true],
    ["Yoga Nearby", "Yoga", true],
    ["near me", "", true],
    ["linear metal", "linear metal", false],
    ["nearby farms eggs", "nearby farms eggs", false],
  ])("splits %j", (typed, q, nearMe) => {
    expect(splitNearMe(typed)).toEqual({ q, nearMe });
  });

  it("has unique area links", () => {
    expect(new Set(AREAS.map((a) => a.slug)).size).toBe(AREAS.length);
  });
});
