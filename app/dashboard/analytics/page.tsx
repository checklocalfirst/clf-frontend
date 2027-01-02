"use client";

import { useBusiness } from "@/components/dashboard/BusinessContext";
import InsightsView from "@/components/dashboard/insights/InsightsView";
import { getInsights } from "@/lib/insights";
import { readOwnerListing } from "@/lib/listing/types";
import "@/components/listing/signup-look.css";

export default function AnalyticsPage() {
  const { business } = useBusiness();
  return (
    <div className="signup-look">
      <InsightsView
        slug={business.slug}
        load={(token, days) => getInsights(token, business.slug, days)}
        listing={readOwnerListing(business)}
      />
    </div>
  );
}
