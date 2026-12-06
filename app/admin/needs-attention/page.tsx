import type { Metadata } from "next";
import { Suspense } from "react";
import NeedsAttentionView from "@/components/admin/NeedsAttentionView";

export const metadata: Metadata = {
  title: "Needs attention — Admin — Check Local First",
};

// NeedsAttentionView reads ?tab= with useSearchParams, which must sit inside <Suspense>
// for the production build to prerender this route.
export default function AdminNeedsAttentionRoute() {
  return (
    <Suspense fallback={<p className="font-body text-[14px] text-[#596155]">Loading…</p>}>
      <NeedsAttentionView />
    </Suspense>
  );
}
