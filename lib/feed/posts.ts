import { samplePosts } from "./samplePosts";
import { newestFirst } from "./feed";
import type { FeedPost } from "./types";

/**
 * Whether this build has the Local Feed: the page, its menu link and the home page strip.
 * Set in next.config.ts. Off on the live site until real posts can come in.
 */
export const LOCAL_FEED_ON = process.env.NEXT_PUBLIC_LOCAL_FEED === "sample";

export const FEED_PATH = "/feed";

/**
 * Every post, newest first. Only sample posts for now; when the API has a feed, fetch it
 * here and delete samplePosts.ts and public/feed-samples.
 */
export function getFeedPosts(now: number): FeedPost[] {
  return LOCAL_FEED_ON ? newestFirst(samplePosts(now)) : [];
}
