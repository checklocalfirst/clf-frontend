/**
 * The rules of the Local Feed: newest first, everyone treated the same. There is
 * deliberately no ranking, boosting or "suggested" anything here, and Premium businesses
 * get no head start. Keep it that way: it's what the page promises people.
 */
import type { FeedPost } from "./types";

export interface FeedCategory {
  name: string;
  slug: string;
}

export function newestFirst(posts: readonly FeedPost[]): FeedPost[] {
  return [...posts].sort((a, b) => Date.parse(b.postedAt) - Date.parse(a.postedAt));
}

/** Posts by businesses in a category; every post when `slug` is null. */
export function postsInCategory(posts: readonly FeedPost[], slug: string | null): FeedPost[] {
  return slug === null ? [...posts] : posts.filter((p) => p.author.categories.some((c) => c.slug === slug));
}

/** The categories that have at least one post, A to Z, so no filter leads to an empty page. */
export function feedCategories(posts: readonly FeedPost[]): FeedCategory[] {
  const bySlug = new Map<string, FeedCategory>();
  for (const post of posts) {
    for (const { name, slug } of post.author.categories) bySlug.set(slug, { name, slug });
  }
  return [...bySlug.values()].sort((a, b) => a.name.localeCompare(b.name));
}

const MINUTE = 60_000;
const HOUR = 60 * MINUTE;
const DAY = 24 * HOUR;

const count = (n: number, unit: string) => `${n} ${unit}${n === 1 ? "" : "s"} ago`;

/**
 * "2 hours ago", "3 days ago"; null once a post is over a week old, when the caller shows
 * its date instead. `now` is passed in so the server and the browser agree on the words.
 */
export function timeAgo(postedAt: string, now: number): string | null {
  const age = now - Date.parse(postedAt);
  if (Number.isNaN(age) || age >= 7 * DAY) return null;
  if (age < MINUTE) return "Just now";
  if (age < HOUR) return count(Math.floor(age / MINUTE), "minute");
  if (age < DAY) return count(Math.floor(age / HOUR), "hour");
  return count(Math.floor(age / DAY), "day");
}
