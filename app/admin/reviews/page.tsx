import { redirect } from "next/navigation";
import { isReviewType, reviewsHref } from "@/lib/admin/reviews";

type SearchParams = Promise<Record<string, string | string[] | undefined>>;

// Reviews moved to the listings board's Approve tab (one board, Tessa 2026-12-21). Old
// links and emails still land there, on the same filter, keeping any query parameters.
export default async function AdminReviewsRedirect({ searchParams }: { searchParams: SearchParams }) {
  const params = await searchParams;
  const type = typeof params.type === "string" && isReviewType(params.type) ? params.type : "all";
  redirect(reviewsHref(type, params));
}
