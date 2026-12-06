import { redirect } from "next/navigation";
import { reviewsHref } from "@/lib/admin/reviews";

type SearchParams = Promise<Record<string, string | string[] | undefined>>;

// Photo review moved to the Reviews page (PLAN §14). Old links and the "photos waiting"
// email still land on the photos filter there, keeping any query parameters.
export default async function AdminPhotoReviewRedirect({ searchParams }: { searchParams: SearchParams }) {
  redirect(reviewsHref("photos", await searchParams));
}
