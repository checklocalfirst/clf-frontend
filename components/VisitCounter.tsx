"use client";

import { useEffect } from "react";
import { usePathname } from "next/navigation";
import { countVisit } from "@/lib/siteVisits";

/** Counts visits to the site (lib/siteVisits.ts), checking on every page. Renders nothing. */
export default function VisitCounter() {
  const pathname = usePathname();
  useEffect(() => countVisit(), [pathname]);
  return null;
}
