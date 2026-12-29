/**
 * Words and shapes for photos, shared by the owner's photo page, the listing wizard, the
 * admin review queue and the admin business pages (PLAN §10.2, §13).
 *
 * A listing has **spots** for photos, named by "placement": the main photo, the owner
 * portrait, one photo per timeline milestone (Premium), and the gallery. The database keeps
 * the placement in `business_photos.photo_type` (`listing`, `owner`, `feature`, `logo`, `timeline` +
 * `timeline_slot`, `gallery`). An approved photo is in its spot; a photo in review shows the
 * spot the owner asked for.
 */
import type { PhotoType } from "../directory";

export type PhotoStatus = "pending" | "approved" | "rejected";
export type PhotoPlacement = "main" | "portrait" | "feature" | "logo" | "gallery" | "timeline";

/** Timeline milestones (Premium), each with room for one photo. */
export const TIMELINE_SLOTS = [1, 2, 3] as const;
export type TimelineSlot = (typeof TIMELINE_SLOTS)[number];

export function isTimelineSlot(value: unknown): value is TimelineSlot {
  return value === 1 || value === 2 || value === 3;
}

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

/**
 * Shown instead of PHOTO_REVIEW_HELP to an admin who owns the business: the API puts their
 * photos straight onto the listing.
 */
export const OWN_PHOTOS_LIVE_HELP =
  "Photos you add go on your listing straight away. As an admin, you don't need to send them for review.";

/** Shown next to photos that were not approved. The reviewer's note is emailed, never shown on the page. */
export const NOT_APPROVED_HELP = "We've emailed you the details.";

/** Shown instead of NOT_APPROVED_HELP for a photo taken down without an email (wasEmailedAbout). */
export const NOT_SHOWN_HELP = "Not shown on your listing.";

/**
 * Whether the owner was emailed about a photo that wasn't approved: yes when it was declined
 * in review; no when an admin hid it before the review system or unpublished it.
 */
export function wasEmailedAbout(photo: { review_emailed?: boolean | null }): boolean {
  return photo.review_emailed !== false;
}

/** The line under one photo that wasn't approved. Only claims an email when one was sent. */
export function notApprovedHelp(photo: { review_emailed?: boolean | null }): string {
  return wasEmailedAbout(photo) ? NOT_APPROVED_HELP : NOT_SHOWN_HELP;
}

/** The line for a group of photos that weren't approved (a list or a count). Only claims emails that were sent. */
export function notApprovedGroupHelp(photos: readonly { review_emailed?: boolean | null }[]): string {
  const emailed = photos.filter(wasEmailedAbout).length;
  if (emailed === photos.length) return NOT_APPROVED_HELP;
  if (emailed === 0) return "They aren't shown on your listing.";
  return "They aren't shown on your listing. We've emailed you about the ones declined in review.";
}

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
  feature: "Feature photo",
  logo: "Logo",
  gallery: "Gallery",
  timeline: "Timeline",
};

const PLACEMENT_BY_PHOTO_TYPE: Record<PhotoType, PhotoPlacement> = {
  listing: "main",
  owner: "portrait",
  feature: "feature",
  logo: "logo",
  gallery: "gallery",
  timeline: "timeline",
};

export function placementFromPhotoType(type: PhotoType | null | undefined): PhotoPlacement | null {
  return (type && PLACEMENT_BY_PHOTO_TYPE[type]) || null;
}

/* ── Spots (PLAN §13) ─────────────────────────────────────────────────── */

/** A place on the listing for a photo. Only the timeline needs a milestone. */
export type PhotoSpot = { placement: "main" | "portrait" | "feature" | "logo" | "gallery" } | { placement: "timeline"; slot: TimelineSlot };

/** Spots that hold one photo. Putting a photo in one moves the photo that was there to the gallery. */
export type SingleSpot = Exclude<PhotoSpot, { placement: "gallery" }>;

export const MAIN_SPOT: SingleSpot = { placement: "main" };
export const PORTRAIT_SPOT: SingleSpot = { placement: "portrait" };
/** Beside "About" on a computer: the outside of the shop, or anything the owner wants to show off (API 060). */
export const FEATURE_SPOT: SingleSpot = { placement: "feature" };
/** Small and round beside the business name (API 074). Optional, and never stands in for the main photo. */
export const LOGO_SPOT: SingleSpot = { placement: "logo" };
export const GALLERY_SPOT: PhotoSpot = { placement: "gallery" };

export function milestoneSpot(slot: TimelineSlot): SingleSpot {
  return { placement: "timeline", slot };
}

/**
 * Every spot, in the order admin pages list them. Admins can use the milestones on any
 * listing (owners only on Premium).
 */
export function allSpots(): PhotoSpot[] {
  return [MAIN_SPOT, FEATURE_SPOT, PORTRAIT_SPOT, LOGO_SPOT, GALLERY_SPOT, ...TIMELINE_SLOTS.map(milestoneSpot)];
}

const PHOTO_TYPE_BY_PLACEMENT: Record<PhotoPlacement, PhotoType> = { main: "listing", portrait: "owner", feature: "feature", logo: "logo", gallery: "gallery", timeline: "timeline" };

/** The columns the API stores a spot as: `photo_type`, and `timeline_slot` for a milestone. */
export function photoTypeOfSpot(spot: PhotoSpot): { photo_type: PhotoType; timeline_slot: TimelineSlot | null } {
  return { photo_type: PHOTO_TYPE_BY_PLACEMENT[spot.placement], timeline_slot: spot.placement === "timeline" ? spot.slot : null };
}

/** The spot a stored `photo_type` (and `timeline_slot`) stands for; null for a milestone without a slot. */
export function spotOfPhotoType(type: PhotoType, slot: number | null | undefined): PhotoSpot | null {
  return spotOf({ placement: placementFromPhotoType(type), timeline_slot: isTimelineSlot(slot) ? slot : null });
}

/** The single spots a listing has, in page order: main photo, feature photo, owner portrait, logo, then the milestones (Premium). */
export function singleSpotsFor(premium: boolean): SingleSpot[] {
  return [MAIN_SPOT, FEATURE_SPOT, PORTRAIT_SPOT, LOGO_SPOT, ...(premium ? TIMELINE_SLOTS.map(milestoneSpot) : [])];
}

export function isSingleSpot(spot: PhotoSpot): spot is SingleSpot {
  return spot.placement !== "gallery";
}

/** A stable string for a spot ("main", "timeline-2"), for keys, ids and select values. */
export function spotKey(spot: PhotoSpot): string {
  return spot.placement === "timeline" ? `timeline-${spot.slot}` : spot.placement;
}

/** The id of a spot on the photos page, so links can go straight to it (/dashboard/photos#spot-main). */
export function spotAnchor(spot: PhotoSpot): string {
  return `spot-${spotKey(spot)}`;
}

export function spotFromKey(key: string): PhotoSpot | null {
  if (key === "main" || key === "portrait" || key === "feature" || key === "logo" || key === "gallery") return { placement: key };
  const slot = Number(key.replace(/^timeline-/, ""));
  return key.startsWith("timeline-") && isTimelineSlot(slot) ? milestoneSpot(slot) : null;
}

export function sameSpot(a: PhotoSpot | null, b: PhotoSpot | null): boolean {
  return a !== null && b !== null && spotKey(a) === spotKey(b);
}

/** Where a photo is (approved) or was asked to go (in review, not approved). Null if unknown. */
export function spotOf(photo: { placement: PhotoPlacement | null; timeline_slot?: TimelineSlot | null }): PhotoSpot | null {
  if (photo.placement === "timeline") return photo.timeline_slot ? milestoneSpot(photo.timeline_slot) : null;
  return photo.placement ? { placement: photo.placement } : null;
}

/** "Main photo", "Owner portrait", "Milestone 2 photo", "Gallery". */
export function spotLabel(spot: PhotoSpot): string {
  return spot.placement === "timeline" ? `Milestone ${spot.slot} photo` : PLACEMENT_LABELS[spot.placement];
}

/** Where a photo is now, in a word or two: "Main photo", "Owner portrait", "Milestone 2", "Gallery". */
export function placeLabel(spot: PhotoSpot): string {
  return spot.placement === "timeline" ? `Milestone ${spot.slot}` : PLACEMENT_LABELS[spot.placement];
}

/** The button that picks a file for an empty spot: "Choose a main photo", "Choose a photo for milestone 2". */
export function choosePhotoLabel(spot: SingleSpot): string {
  if (spot.placement === "timeline") return `Choose a photo for milestone ${spot.slot}`;
  if (spot.placement === "feature") return "Choose a feature photo";
  if (spot.placement === "logo") return "Choose your logo";
  return spot.placement === "portrait" ? "Choose an owner portrait" : "Choose a main photo";
}

/** The button that picks a file to replace a spot's photo: "Replace the main photo", "Replace the milestone 2 photo". */
export function replacePhotoLabel(spot: SingleSpot): string {
  return `Replace the ${spotLabel(spot).toLowerCase()}`;
}

/** One short line saying where a spot's photo appears (PLAN §13; §10.3a copy rules). */
export function spotHelp(spot: PhotoSpot): string {
  switch (spot.placement) {
    case "main":
      return "The first photo people see: on your card in search and at the top of your listing.";
    case "portrait":
      return 'A photo of you, shown next to "Meet the owner".';
    case "feature":
      return 'Shown next to "About": the outside of your shop, or anything else you want to show off. Until you choose one, your first gallery photo shows there.';
    case "logo":
      return "Optional. If you have a logo, it shows in a small circle beside your business name.";
    case "timeline":
      return `Shown with milestone ${spot.slot} of your story.`;
    case "gallery":
      return "At least 5 photos of your space, your products and your work. 10 or more is ideal.";
  }
}

/** What the button that puts an approved photo in `spot` says. */
export function moveLabel(spot: PhotoSpot): string {
  switch (spot.placement) {
    case "main":
      return "Use as main photo";
    case "portrait":
      return "Use as owner portrait";
    case "feature":
      return "Use as feature photo";
    case "logo":
      return "Use as logo";
    case "timeline":
      return `Use for milestone ${spot.slot}`;
    case "gallery":
      return "Move to gallery";
  }
}

/**
 * A photo as its owner sees it on /dashboard/photos. There's deliberately no review note:
 * the reviewer's note goes to the owner by email only, never on the page (PLAN §10.3).
 */
export interface OwnerPhoto {
  id: number;
  status: PhotoStatus;
  /** Where it is once approved; while in review (or not approved), where the owner asked for it to go. */
  placement: PhotoPlacement | null;
  /** The milestone when placement is "timeline", otherwise null. */
  timeline_slot: TimelineSlot | null;
  photo_type: PhotoType | null;
  /** Something the browser can show: a short-lived signed URL while private, else the public URL. */
  preview_url: string | null;
  /**
   * The photo itself (preview_url is often the 480 px thumbnail). Only when the API sends
   * it; older APIs leave it out.
   */
  full_url?: string | null;
  caption: string | null;
  created_at: string | null;
  /**
   * Not approved only: whether the owner was emailed why. False for photos taken down
   * without review (hidden before the review system, or unpublished by an admin). Older
   * APIs leave it out, which reads as emailed, as before.
   */
  review_emailed?: boolean | null;
  /** Size in pixels when known (API 051), for framing the photo before it loads. */
  width?: number | null;
  height?: number | null;
  /** Where a cropping frame centers the photo, 0-100 (API 056); null or absent = the middle. */
  focal_x?: number | null;
  focal_y?: number | null;
  focal_zoom?: number | null;
}

/** "Main photo", "Owner portrait", "Milestone 2 photo", "Gallery", or null when it has no place yet. */
export function placementLabel(photo: Pick<OwnerPhoto, "placement" | "timeline_slot">): string | null {
  const spot = spotOf(photo);
  return spot ? spotLabel(spot) : photo.placement === "timeline" ? PLACEMENT_LABELS.timeline : null;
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

/**
 * What happened to a batch of uploads, announced under the uploader. `published` counts
 * the uploaded photos that went straight onto the listing: an admin's own business skips
 * review.
 */
export function uploadResultMessage({ uploaded, failed, published = 0 }: { uploaded: number; failed: number; published?: number }): string {
  const parts: string[] = [];
  const inReview = uploaded - published;
  if (published > 0) parts.push(`${countLabel(published, "photo", "photos")} added to your listing.`);
  if (inReview > 0) {
    parts.push(
      `${countLabel(inReview, "photo", "photos")} sent. ${inReview === 1 ? "It's" : "They're"} in review now, and we'll email you once it's done.`
    );
  }
  if (failed > 0) {
    parts.push(`${countLabel(failed, "photo", "photos")} couldn't be uploaded. The message under each one says why.`);
  }
  return parts.join(" ");
}

/**
 * What the gallery says when it has no photos on the listing. Photos in review are listed
 * further down the page, so say so rather than suggest there are none at all.
 */
export function galleryEmptyMessage(inReview: number): string {
  if (inReview === 0) return "No gallery photos yet.";
  return `No gallery photos on your listing yet. ${countLabel(inReview, "photo is", "photos are")} in review below.`;
}

/** "1 photo", "3 photos". */
export function countLabel(n: number, one: string, many: string): string {
  return `${n} ${n === 1 ? one : many}`;
}
