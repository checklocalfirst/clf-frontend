import { BUSINESS_TIME_ZONE } from "./hours";

// One formatter, reused: building an Intl.DateTimeFormat is comparatively slow.
const MEDIUM_DATE = new Intl.DateTimeFormat("en-US", { dateStyle: "medium", timeZone: BUSINESS_TIME_ZONE });

/**
 * A date in the site's style, "Dec 7, 2026", on Reno's calendar (like the rest of the site),
 * so it doesn't depend on the viewer's device. "" for a missing or unreadable date.
 */
export function formatDate(iso: string | null | undefined): string {
  const date = iso ? new Date(iso) : null;
  return date && !Number.isNaN(date.getTime()) ? MEDIUM_DATE.format(date) : "";
}
