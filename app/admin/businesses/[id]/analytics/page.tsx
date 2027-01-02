"use client";

import { useAdminBusiness } from "@/components/dashboard/AdminBusinessContext";
import InsightsView from "@/components/dashboard/insights/InsightsView";
import { getAdminInsights } from "@/lib/insights";

/** The same page the owner sees. */
export default function AdminBusinessAnalyticsPage() {
  const { business } = useAdminBusiness();
  return <InsightsView slug={business.slug} load={(token, days) => getAdminInsights(token, business.id, days)} />;
}
