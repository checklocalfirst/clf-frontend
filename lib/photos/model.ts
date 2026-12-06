/**
 * Words and shapes for photo review, shared by the owner's photo page, the admin review
 * queue and the admin business pages (PLAN §10.2).
 *
 * Where an approved photo shows is its "placement": the main listing photo, the owner
 * portrait, or the gallery. The database keeps it in `business_photos.photo_type`
 * (`listing`, `owner`, `gallery`; admins can also use `timeline`).
 */
import type { PhotoType } from "../directory";

export type PhotoStatus = "pending" | "approved" | "rejected";
export type PhotoPlacement = "main" | "portrait" | "gallery";

/**
 * What a status is called wherever people see it: owner pages, the dashboard summary, the
 * listing wizard and admin. Clay's wording: a pending photo is "In review" (PLAN §10.3).
 */
export const PHOTO_STATUS_LABELS: Record<PhotoStatus, string> = {
  pending: "In review",
  approved: "Approved",
  rejected: "Not approved",
};

export function photoStatusLabel(status: PhotoStatus): string {
  return PHOTO_STATUS_LABELS[status];
}

/** Shown to owners who have photos in review (PLAN §10.3a: no names, no time promises). */
export const PHOTO_REVIEW_HELP =
  "Every photo is reviewed before it appears on your listing. We'll email you once it's done.";

/** Shown next to photos that were not approved. The reviewer's note is emailed, never shown on the page. */
export const NOT_APPROVED_HELP = "We've emailed you the details.";

/**
 * The status of any photo row the API returns. Reads `status` (migration 042) and falls
 * back to the older `approved` boolean for rows from before it.
 */
export function photoStatusOf(photo: unknown): PhotoStatus {
  if (typeof photo !== "object" || photo === null) return "pending";
  const p = photo as { status?: unknown; approved?: unknown };
  if (p.status === "pending" || p.status === "approved" || p.status === "rejected") return p.status;
  return p.approved === true ? "approved" : "pending";
}

export const PLACEMENT_LABELS: Record<PhotoPlacement, string> = {
  main: "Main photo",
  portrait: "Owner portrait",
  gallery: "Gallery",
};

/** In the order admins pick from. */
export const PLACEMENTS: readonly PhotoPlacement[] = ["main", "portrait", "gallery"];

/** Only one photo per business can hold these; approving a new one moves the old one to the gallery. */
export const SINGLE_PLACEMENTS: ReadonlySet<PhotoPlacement> = new Set(["main", "portrait"]);

const PLACEMENT_BY_PHOTO_TYPE: Partial<Record<PhotoType, PhotoPlacement>> = {
  listing: "main",
  owner: "portrait",
  gallery: "gallery",
};

export function placementFromPhotoType(type: PhotoType | null | undefined): PhotoPlacement | null {
  return (type && PLACEMENT_BY_PHOTO_TYPE[type]) || null;
}

/**
 * A photo as its owner sees it on /dashboard/photos. There's deliberately no review note:
 * the reviewer's note goes to the owner by email only, never on the page (PLAN §10.3).
 */
export interface OwnerPhoto {
  id: number;
  status: PhotoStatus;
  /** Where it shows once approved. Null while in review, or for admin-only types (timeline). */
  placement: PhotoPlacement | null;
  photo_type: PhotoType | null;
  /** Something the browser can show: a short-lived signed URL while private, else the public URL. */
  preview_url: string | null;
  caption: string | null;
  created_at: string | null;
}

/** "Main photo", "Owner portrait", "Gallery", "Timeline", or null when it has no place yet. */
export function placementLabel(photo: Pick<OwnerPhoto, "placement" | "photo_type">): string | null {
  if (photo.placement) return PLACEMENT_LABELS[photo.placement];
  return photo.photo_type === "timeline" ? "Timeline" : null;
}

export function countByStatus(photos: readonly unknown[]): Record<PhotoStatus, number> {
  const counts: Record<PhotoStatus, number> = { pending: 0, approved: 0, rejected: 0 };
  for (const photo of photos) counts[photoStatusOf(photo)] += 1;
  return counts;
}

/** The statuses that have photos, in display order: [["In review", 2], ["Approved", 1]]. */
export function photoStatusLines(counts: Record<PhotoStatus, number>): [label: string, count: number][] {
  return (["pending", "approved", "rejected"] as const)
    .filter((status) => counts[status] > 0)
    .map((status) => [PHOTO_STATUS_LABELS[status], counts[status]]);
}

/**
 * One line for summaries such as the dashboard home: "2 approved · 3 in review".
 * Returns "No photos yet" when there are none.
 */
export function describePhotoCounts(counts: Record<PhotoStatus, number>): string {
  const parts = [
    counts.approved && `${counts.approved} approved`,
    counts.pending && `${counts.pending} in review`,
    counts.rejected && `${counts.rejected} not approved`,
  ].filter(Boolean);
  return parts.length > 0 ? parts.join(" · ") : "No photos yet";
}

/** Alt text for a photo nobody has described: the caption if there is one. */
export function photoAltText(photo: Pick<OwnerPhoto, "caption">, fallback: string): string {
  return photo.caption?.trim() || fallback;
}
