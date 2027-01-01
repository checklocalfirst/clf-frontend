"use client";

import { useBusiness } from "@/components/dashboard/BusinessContext";
import InsightsView from "@/components/dashboard/insights/InsightsView";
import InsightTips from "@/components/dashboard/insights/InsightTips";
import { getInsights } from "@/lib/insights";
import { readOwnerListing } from "@/lib/listing/types";
import "@/components/listing/signup-look.css";

export default function AnalyticsPage() {
  const { business } = useBusiness();
  return (
    <div className="signup-look">
      <InsightsView
        of={business.slug}
        load={(token, days) => getInsights(token, business.slug, days)}
        tips={<InsightTips listing={readOwnerListing(business)} />}
      />
    </div>
  );
}
