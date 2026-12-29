/**
 * The owner's private preview of their listing (/dashboard/me). It renders the public page's
 * own sections (ListingSections); these work out what to feed them, and what to say while
 * the listing isn't live.
 */
import type { BusinessStatus, Photo, PhotoType } from "@/lib/directory";
import type { OwnerPhoto, PhotoPlacement } from "@/lib/photos/model";
import type { ChangesRequested } from "./types";

const PHOTO_TYPE_BY_PLACEMENT: Record<PhotoPlacement, PhotoType> = {
  main: "listing",
  portrait: "owner",
  feature: "feature",
  logo: "logo",
  gallery: "gallery",
  timeline: "timeline",
};

/**
 * The photos the preview shows, in the public page's shape and order. A live listing's are
 * its public photos: exactly what customers see, full size, with stored size and blur.
 * Before it's live there are none, so it's the owner's approved photos, each in the spot it
 * was approved for, full size when the API sends `full_url` (else the preview image).
 */
export function previewPhotos(publicPhotos: readonly Photo[], ownerPhotos: readonly OwnerPhoto[], businessId: number): Photo[] {
  const live = publicPhotos.filter((p) => p.approved).sort((a, b) => a.display_order - b.display_order);
  if (live.length > 0) return live;

  return ownerPhotos.flatMap((p, index): Photo[] => {
    const url = p.full_url ?? p.preview_url;
    const type = p.placement ? PHOTO_TYPE_BY_PLACEMENT[p.placement] : p.photo_type;
    if (p.status !== "approved" || !url || !type) return [];
    return [
      {
        id: p.id,
        business_id: businessId,
        photo_url: url,
        photo_type: type,
        timeline_slot: type === "timeline" ? p.timeline_slot : null,
        display_order: index,
        approved: true,
        created_at: p.created_at ?? "",
        width: p.width ?? null,
        height: p.height ?? null,
        focal_x: p.focal_x ?? null,
        focal_y: p.focal_y ?? null,
        focal_zoom: p.focal_zoom ?? null,
      },
    ];
  });
}

/**
 * Why the listing isn't on the site, in the dashboard's words (and the copy rules: no
 * names, no promised times). Null once it's live.
 */
export function notLiveNote(listing: {
  status: BusinessStatus;
  listing_submitted_at?: string | null;
  changes_requested?: ChangesRequested | null;
}): string | null {
  switch (listing.status) {
    case "approved":
      return null;
    case "pending":
      if (listing.listing_submitted_at) return "Not live yet: in review. We'll email you when it's approved.";
      return listing.changes_requested
        ? "Not live yet: changes requested. See the note from our team."
        : "Not live yet: not submitted. Finish your listing and submit it for review.";
    case "suspended":
      return "Paused: your listing is hidden from shoppers.";
    case "rejected":
      return "Not live: your listing wasn't approved. Email our team and we'll help you get it ready.";
  }
}
