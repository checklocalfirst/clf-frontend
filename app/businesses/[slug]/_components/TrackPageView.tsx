"use client";

import { useEffect, useRef } from "react";
import { trackBusinessEvent } from "@/lib/directory";
import { viewSource } from "@/lib/visitSource";

/**
 * Counts a page_view for the listing, once per visit, from the visitor's browser.
 * The listing page is cached and only rebuilt on the server about once a minute
 * (ISR, see page.tsx), so the server can't count visits any more. Renders nothing.
 * Tracking never throws or delays anything (trackBusinessEvent swallows failures).
 */
export default function TrackPageView({ slug }: { slug: string }) {
  const trackedSlug = useRef<string | null>(null);

  useEffect(() => {
    // React runs effects twice in development; count each listing once.
    if (trackedSlug.current === slug) return;
    trackedSlug.current = slug;
    void trackBusinessEvent(slug, "page_view", viewSource());
  }, [slug]);

  return null;
}
