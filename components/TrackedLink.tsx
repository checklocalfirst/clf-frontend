"use client";

import type { AnchorHTMLAttributes } from "react";
import { trackBusinessEvent } from "@/lib/directory";
import type { AnalyticsEventType } from "@/lib/business-dashboard";
import { useIsListingPreview } from "@/components/listing/ListingPreview";

interface TrackedLinkProps extends AnchorHTMLAttributes<HTMLAnchorElement> {
  slug: string;
  event: AnalyticsEventType;
}

/**
 * Plain `<a>` that fires a fire-and-forget analytics event on click without blocking navigation.
 * The owner's own preview of their listing counts nothing.
 */
export default function TrackedLink({ slug, event, onClick, ...rest }: TrackedLinkProps) {
  const preview = useIsListingPreview();
  return (
    <a
      {...rest}
      onClick={(e) => {
        if (!preview) trackBusinessEvent(slug, event);
        onClick?.(e);
      }}
    />
  );
}
