import { notFound } from "next/navigation";
import OwnerPosts from "@/components/feed/OwnerPosts";
import { LOCAL_FEED_ON } from "@/lib/feed/posts";

/** The owner's Local Feed page. Not on the live site yet. */
export default function Page() {
  if (!LOCAL_FEED_ON) notFound();
  return <OwnerPosts />;
}
