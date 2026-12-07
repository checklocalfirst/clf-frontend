"use client";

import { SpeedInsights as VercelSpeedInsights } from "@vercel/speed-insights/next";
import { withoutQueryOrHash } from "@/lib/speedInsights";

/**
 * Real-visitor page speed (load time, layout shift, responsiveness) for the Speed
 * Insights tab in Vercel. No cookies. The layout renders it on the live site only.
 */
export default function SpeedInsights() {
  return <VercelSpeedInsights beforeSend={withoutQueryOrHash} />;
}
