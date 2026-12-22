import { describe, expect, it } from "vitest";
import { feedCategories, newestFirst, postsInCategory, timeAgo } from "./feed";
import type { FeedPost } from "./types";

const NOW = Date.parse("2026-12-22T20:00:00Z");
const food = { name: "Food & Drink", slug: "food-and-drink" };
const art = { name: "Art & Design", slug: "art-and-design" };

const post = (id: string, postedAt: string, categories = [food]): FeedPost => ({
  id,
  author: { name: id, href: `/businesses/${id}`, place: null, categories },
  caption: "",
  photos: [{ url: "/x.webp", alt: "" }],
  postedAt,
});

const posts = [
  post("older", "2026-12-20T10:00:00Z", [food, art]),
  post("newest", "2026-12-22T10:00:00Z"),
  post("clf", "2026-12-21T10:00:00Z", []),
];

describe("the Local Feed", () => {
  it("is in date order and nothing else", () => {
    expect(newestFirst(posts).map((p) => p.id)).toEqual(["newest", "clf", "older"]);
  });

  it("filters by any of a business's categories, and shows everything with no filter", () => {
    expect(postsInCategory(posts, "art-and-design").map((p) => p.id)).toEqual(["older"]);
    expect(postsInCategory(posts, null)).toHaveLength(3);
  });

  it("offers each category with a post once, A to Z", () => {
    expect(feedCategories(posts)).toEqual([art, food]);
  });

  it("says how long ago in words, then leaves older posts to their date", () => {
    expect(timeAgo("2026-12-22T19:59:40Z", NOW)).toBe("Just now");
    expect(timeAgo("2026-12-22T19:59:00Z", NOW)).toBe("1 minute ago");
    expect(timeAgo("2026-12-22T17:00:00Z", NOW)).toBe("3 hours ago");
    expect(timeAgo("2026-12-21T20:00:00Z", NOW)).toBe("1 day ago");
    expect(timeAgo("2026-12-15T20:00:00Z", NOW)).toBeNull();
    expect(timeAgo("not a date", NOW)).toBeNull();
  });
});
