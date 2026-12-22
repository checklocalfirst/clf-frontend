import type { Metadata } from "next";
import { Suspense } from "react";
import SocialPlannerView from "@/components/team/social/SocialPlannerView";

export const metadata: Metadata = {
  title: "Social media planner — Admin — Check Local First",
};

// SocialPlannerView reads the query with useSearchParams, which must sit inside <Suspense>
// for the production build to prerender this route.
export default function SocialPlannerRoute() {
  return (
    <Suspense fallback={<p className="font-body text-[14px] text-[#596155]">Loading…</p>}>
      <SocialPlannerView />
    </Suspense>
  );
}
