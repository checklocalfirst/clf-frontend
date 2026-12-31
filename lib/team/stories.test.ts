import { describe, expect, it } from "vitest";
import type { SocialBusiness } from "./socialPlanner";
import { reshareTurns, storiesByDay, storyGoal, type SocialStory } from "./stories";

const shop = (id: number, instagram_url: string | null = `https://instagram.com/shop${id}`): SocialBusiness => ({
  id, name: `Shop ${id}`, slug: `shop-${id}`, city: null, neighborhood: null, address_label: null, description: null, about_owner: null, instagram_url, premium: true, last_featured: null, features: 0, photos: [],
});
let nextId = 1;
const story = (story_date: string, business_id: number | null): SocialStory => ({ id: nextId++, story_date, kind: "reshare", business_id, post_id: null });
const TODAY = "2026-12-22";

describe("reshareTurns", () => {
  const shops = [shop(1), shop(2), shop(3), shop(4, null)];

  it("starts with whoever has waited longest, and keeps businesses with no Instagram link", () => {
    const turns = reshareTurns(shops, [story("2026-12-20", 1), story("2026-12-10", 1), story("2026-12-15", 2)], TODAY);
    expect(turns.map(({ business, last }) => [business.id, last])).toEqual([[3, null], [4, null], [2, "2026-12-15"], [1, "2026-12-20"]]);
    expect(turns.slice(0, 2).map(({ handle }) => handle)).toEqual(["shop3", null]);
  });

  it("holds still while someone ticks today's off", () => {
    expect(reshareTurns(shops, [story(TODAY, 1)], TODAY)).toEqual(reshareTurns(shops, [], TODAY));
  });
});

it("counts the past week, today last", () => {
  const week = storiesByDay([story(TODAY, 1), story(TODAY, null), story("2026-12-16", 1), story("2026-12-15", 1)], TODAY);
  expect(week.map(({ count }) => count)).toEqual([1, 0, 0, 0, 0, 0, 2]);
  expect(week[0].day).toBe("2026-12-16");
});

it("says how the day is going", () => {
  expect(storyGoal(4)).toBe("1 more to reach 5.");
  expect(storyGoal(5)).toContain("The goal is met.");
  expect(storyGoal(14)).toBe(storyGoal(5));
});
