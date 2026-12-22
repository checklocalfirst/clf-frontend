import { notFound } from "next/navigation";
import AdminPosts from "@/components/feed/AdminPosts";
import { LOCAL_FEED_ON } from "@/lib/feed/posts";

/** The admin's Local Feed review page. Not on the live site yet. */
export default function Page() {
  if (!LOCAL_FEED_ON) notFound();
  return <AdminPosts />;
}
