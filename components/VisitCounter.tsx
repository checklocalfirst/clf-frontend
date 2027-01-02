"use client";

import { useEffect } from "react";
import { usePathname } from "next/navigation";
import { countVisit } from "@/lib/siteVisits";
import { rememberPage } from "@/lib/visitSource";

/** Counts visits to the site (lib/siteVisits.ts), checking on every page, and notes
 * the page for lib/visitSource.ts. Renders nothing. */
export default function VisitCounter() {
  const pathname = usePathname();
  useEffect(() => {
    countVisit();
    rememberPage(pathname);
  }, [pathname]);
  return null;
}
