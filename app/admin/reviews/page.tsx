import type { Metadata } from "next";
import ReviewsPage from "@/components/admin/reviews/ReviewsPage";
import { isReviewType } from "@/lib/admin/reviews";

export const metadata: Metadata = {
  title: "Reviews — Admin — Check Local First",
};

type SearchParams = Promise<Record<string, string | string[] | undefined>>;

// Everything waiting on our team (PLAN §14): new listings, photos and suggested text
// edits. /admin/photos and /admin/edits redirect here with ?type=.
export default async function AdminReviewsRoute({ searchParams }: { searchParams: SearchParams }) {
  const { type } = await searchParams;
  return <ReviewsPage initialType={isReviewType(type) ? type : "all"} />;
}
