import type { Metadata } from "next";
import { Suspense } from "react";
import ListingsBoardView from "@/components/team/ListingsBoardView";

export const metadata: Metadata = {
  title: "Listings board — Admin — Check Local First",
};

// ListingsBoardView reads ?tab= with useSearchParams, which must sit inside <Suspense>
// for the production build to prerender this route.
export default function ListingsBoardRoute() {
  return (
    <Suspense fallback={<p className="font-body text-[14px] text-[#596155]">Loading…</p>}>
      <ListingsBoardView />
    </Suspense>
  );
}
