/**
 * Photo review status counts for the dashboard and the wizard's photos step. Uploading and
 * the full photo list live on /dashboard/photos (FE-B's lib/photos); this only summarises
 * GET /businesses/:slug/owner/photos.
 */

export type PhotoStatus = "pending" | "approved" | "rejected";

export interface PhotoCounts {
  pending: number;
  approved: number;
  rejected: number;
}

/** Reads `status` (migration 042), falling back to the older `approved` boolean. */
export function photoStatusOf(photo: unknown): PhotoStatus {
  if (typeof photo !== "object" || photo === null) return "pending";
  const p = photo as { status?: unknown; approved?: unknown };
  if (p.status === "pending" || p.status === "approved" || p.status === "rejected") return p.status;
  return p.approved === true ? "approved" : "pending";
}

export function countPhotoStatuses(photos: readonly unknown[]): PhotoCounts {
  const counts: PhotoCounts = { pending: 0, approved: 0, rejected: 0 };
  for (const photo of photos) counts[photoStatusOf(photo)] += 1;
  return counts;
}

/**
 * The words owners see for each status (Clay's wording, PLAN §10.3): never "waiting",
 * "pending" or "rejected". Reviewer notes are emailed, not shown in these summaries.
 */
export const PHOTO_STATUS_LABELS: Readonly<Record<PhotoStatus, string>> = {
  pending: "In review",
  approved: "Approved",
  rejected: "Not approved",
};

export const NOT_APPROVED_HELP = "We've emailed you the details.";

/** The statuses that have photos, in display order, e.g. [["In review", 2], ["Approved", 1]]. */
export function photoStatusLines(counts: PhotoCounts): [label: string, count: number][] {
  return (["pending", "approved", "rejected"] as const)
    .filter((status) => counts[status] > 0)
    .map((status) => [PHOTO_STATUS_LABELS[status], counts[status]]);
}

/** "In review: 3 · Approved: 1", or "No photos yet". */
export function describePhotoCounts(counts: PhotoCounts): string {
  const lines = photoStatusLines(counts);
  return lines.length > 0 ? lines.map(([label, n]) => `${label}: ${n}`).join(" · ") : "No photos yet";
}
