import { describe, expect, it } from "vitest";
import type { Insights } from "./insights";
import { tipsFor } from "./insightTips";

const quiet: Insights = {
  days: [],
  views: 0,
  actions: {},
  before: null,
  sources: {},
  searches: { since: null, shown: 0, opened: 0, top: [] },
  saved_now: 0,
  our_instagram: { stories: 0, posts: 0 },
};
/** Four weeks up to Fri Jan 1 2027, with one view a day and two on Tuesdays. */
const weeks = Array.from({ length: 28 }, (_, i) => {
  const date = new Date(Date.UTC(2027, 0, 1) - (27 - i) * 86_400_000);
  return { day: date.toISOString().slice(0, 10), views: date.getUTCDay() === 2 ? 2 : 1, actions: 0 };
});
const searches = (...top: Insights["searches"]["top"]): Insights["searches"] => ({ since: "2026-12-01", shown: 20, opened: 5, top });
const unfinished = (...keys: string[]) => ({
  completeness: { percent: 50, ready_to_submit: true, items: keys.map((key) => ({ key, label: key, done: false, required: false, href: "" })) },
});
const keys = (...args: Parameters<typeof tipsFor>) => tipsFor(...args).map(({ key }) => key);

describe("tipsFor", () => {
  it("has something to do even before the first view", () => {
    expect(keys(quiet)).toEqual(["share"]);
  });

  it("names the biggest day", () => {
    expect(tipsFor({ ...quiet, days: weeks })[0].title).toBe("Tuesday is your biggest day on Check Local First");
  });

  it("tells a search that works from one to show a photo for", () => {
    const tips = tipsFor({ ...quiet, searches: searches({ query: "lamps", shown: 8, opened: 4 }, { query: "gifts", shown: 9, opened: 1 }, { query: "rugs", shown: 2, opened: 0 }) });
    expect(tips.slice(0, 2).map(({ title }) => title)).toEqual(['People who search "lamps" are picking you', 'You came up 9 times for "gifts"']);
  });

  it("offers a discount to a listing with views, few next steps and no discount", () => {
    const looked = { ...quiet, views: 40, actions: { call_click: 2 } };
    expect(keys(looked, unfinished("discount"))).toContain("discount");
    expect(keys(looked)).toContain("fresh");
    expect(keys({ ...looked, actions: { call_click: 20 } })).toEqual(["share"]);
  });

  it("notices social media sending people", () => {
    expect(keys({ ...quiet, sources: { social: 6, search: 10 } })).toContain("social");
    expect(keys({ ...quiet, sources: { social: 1, search: 20 } })).toContain("share");
  });

  it("ends with what the listing is missing", () => {
    expect(keys(quiet, unfinished("owner_story", "photos", "keywords"))).toEqual(["share", "photos", "owner_story"]);
  });
});
