import { describe, expect, it } from "vitest";
import { looksNoClicks, needBoost, type ListingActivity } from "./analytics";

const now = Date.parse("2026-12-30T20:00:00Z");
const listing = (name: string, views: number, clicks: number, live_since: string | null): ListingActivity => ({ id: name.length, name, slug: name, views, clicks, live_since });

describe("needBoost", () => {
  it("compares views for the time each has been live, and leaves out the first week", () => {
    const old = listing("Old", 20, 0, "2026-06-01T00:00:00Z");
    const recent = listing("Recent", 12, 0, "2026-12-20T20:00:00Z");
    const brandNew = listing("Brand new", 0, 0, "2026-12-28T20:00:00Z");
    expect(needBoost([recent, brandNew, old], now).map(({ name }) => name)).toEqual(["Old", "Recent"]);
  });
});

describe("looksNoClicks", () => {
  it("keeps listings with plenty of views and nothing clicked", () => {
    const rows = [listing("Few", 5, 0, null), listing("Clicked", 40, 1, null), listing("Looked", 25, 0, null), listing("Most", 60, 0, null)];
    expect(looksNoClicks(rows).map(({ name }) => name)).toEqual(["Most", "Looked"]);
  });
});
