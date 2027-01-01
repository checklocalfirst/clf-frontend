import type { Category } from "@/lib/directory";

/** One photo in a post. Always shown in a 4:5 frame, the tallest shape Instagram allows. */
export interface FeedPhoto {
  url: string;
  /** What the photo shows, for people who can't see it. */
  alt: string;
}

/** Who posted: a business with a live listing, or Check Local First itself. */
export interface FeedAuthor {
  name: string;
  /** The listing's address, or the Instagram profile for Check Local First. */
  href: string;
  /** A short line under the name, e.g. "Midtown". Null leaves it out. */
  place: string | null;
  /** The listing's categories, primary first. Empty for Check Local First. */
  categories: Pick<Category, "name" | "slug">[];
}

export interface FeedPost {
  id: string;
  author: FeedAuthor;
  caption: string;
  /** One or more, in the order to swipe through them. */
  photos: FeedPhoto[];
  /** ISO time it was posted. The feed is always in this order, newest first. */
  postedAt: string;
  /** A made-up post for the preview, labelled as one. */
  sample?: boolean;
}
