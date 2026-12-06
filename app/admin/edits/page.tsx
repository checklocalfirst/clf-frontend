import { redirect } from "next/navigation";
import { reviewsHref } from "@/lib/admin/reviews";

type SearchParams = Promise<Record<string, string | string[] | undefined>>;

// Suggested text edits are reviewed on the Reviews page (PLAN §14).
export default async function AdminEditsRedirect({ searchParams }: { searchParams: SearchParams }) {
  redirect(reviewsHref("text", await searchParams));
}
