import type { Metadata } from "next";
import { notFound } from "next/navigation";
import Footer from "@/components/Footer";
import Header from "@/components/Header";
import LocalFeed from "@/components/feed/LocalFeed";
import { FEED_PATH, getFeed, LOCAL_FEED_ON } from "@/lib/feed/posts";
import { DEFAULT_OG_IMAGE } from "@/lib/site";

const TITLE = "Local Feed";
const DESCRIPTION =
  "The newest photos from locally owned businesses around Reno, in the order they were posted. No account needed.";

export const metadata: Metadata = {
  title: TITLE,
  description: DESCRIPTION,
  alternates: { canonical: FEED_PATH },
  openGraph: { title: TITLE, description: DESCRIPTION, type: "website", images: [DEFAULT_OG_IMAGE] },
  // Sample posts are not something search engines should list.
  robots: { index: false, follow: false },
};

export const revalidate = 60;

/** /feed: posts from local businesses, newest first, that anyone can scroll without an account. */
export default async function FeedPage() {
  if (!LOCAL_FEED_ON) notFound();
  // One clock for the whole page, so "2 hours ago" reads the same on the server and in the
  // browser. The page is rebuilt every minute, so it stays right.
  // eslint-disable-next-line react-hooks/purity -- a server component, rendered once per build
  const now = Date.now();
  const { posts, hasMore } = await getFeed(now);
  return (
    <>
      <Header />
      <LocalFeed posts={posts} hasMore={hasMore} now={now} />
      <Footer />
    </>
  );
}
