import { apiFetch } from "@/lib/api";
import type { Category } from "@/lib/directory";
import { placeLine, type AddressParts } from "@/lib/listing/address";
import { PUBLIC_READ } from "@/lib/publicCache";
import { newestFirst } from "./feed";
import { samplePosts } from "./samplePosts";
import type { FeedPost } from "./types";

/**
 * Whether this build has the Local Feed: the page, its menu links, the home page strip, and
 * the owner and admin pages behind it. Set in next.config.ts. Off on the live site.
 */
export const LOCAL_FEED_ON = process.env.NEXT_PUBLIC_LOCAL_FEED === "sample";

export const FEED_PATH = "/feed";

/** One post as GET /feed sends it. Newest first, live posts of live listings only. */
export interface FeedPostResponse {
  id: number;
  caption: string | null;
  posted_at: string;
  photos: { url: string; alt_text: string | null }[];
  business: Pick<AddressParts, "city" | "state" | "neighborhood" | "location_types"> & {
    name: string;
    slug: string;
    categories: Pick<Category, "name" | "slug">[];
  };
}

export function toFeedPost({ id, caption, posted_at, photos, business }: FeedPostResponse): FeedPost {
  return {
    // Also the post's anchor on the page, so not a bare number.
    id: `post-${id}`,
    author: {
      name: business.name,
      href: `/businesses/${business.slug}`,
      place: placeLine(business, { withNeighborhood: true }),
      categories: business.categories.map(({ name, slug }) => ({ name, slug })),
    },
    caption: caption ?? "",
    photos: photos.map((photo) => ({ url: photo.url, alt: photo.alt_text ?? `Photo from ${business.name}` })),
    postedAt: posted_at,
  };
}

export interface Feed {
  posts: FeedPost[];
  /** True when there are older posts than the ones here. */
  hasMore: boolean;
}

/**
 * The feed, newest first: businesses' real posts, with the samples mixed in while this is a
 * preview. If the API can't be reached, the page still renders, and catches up within a minute.
 */
export async function getFeed(now: number): Promise<Feed> {
  if (!LOCAL_FEED_ON) return { posts: [], hasMore: false };
  const real = await apiFetch<{ posts: FeedPostResponse[]; has_more: boolean }>("/feed", PUBLIC_READ).catch(() => ({ posts: [], has_more: false }));
  return { posts: newestFirst([...real.posts.map(toFeedPost), ...samplePosts(now)]), hasMore: real.has_more };
}
