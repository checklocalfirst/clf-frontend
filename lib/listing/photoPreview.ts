/**
 * What the live "How it will look" preview shows while someone adds photos: the listing's
 * photos with the just-picked ones already in their place.
 */
import type { Photo } from "@/lib/directory";
import { isSingleSpot, photoTypeOfSpot, spotOf, type OwnerPhoto, type PhotoSpot } from "@/lib/photos/model";
import { previewPhotos } from "./preview";

/** A photo that's been picked but not sent yet. Size as picked, when it could be read. */
export interface DraftPhoto {
  url: string;
  width: number | null;
  height: number | null;
}

/**
 * `photos` as they'd be with `drafts` in `spot`. As when saving: a photo that takes a filled
 * place moves the old one to the gallery (a replaced logo is taken down), and new gallery
 * photos go last. Drafts get negative ids, so they never match a saved photo.
 */
export function withDrafts(photos: readonly Photo[], spot: PhotoSpot, drafts: readonly DraftPhoto[], businessId: number): Photo[] {
  if (drafts.length === 0) return [...photos];
  const { photo_type, timeline_slot } = photoTypeOfSpot(spot);
  const single = isSingleSpot(spot);
  const isHere = (p: Photo) => single && p.photo_type === photo_type && (p.timeline_slot ?? null) === timeline_slot;
  const kept = photos.filter((p) => !isHere(p));
  const replaced = photo_type === "logo" ? [] : photos.filter(isHere).map((p): Photo => ({ ...p, photo_type: "gallery", timeline_slot: null }));
  const lowestId = Math.min(0, ...photos.map((p) => p.id));
  const added = (single ? drafts.slice(0, 1) : drafts).map(
    (draft, i): Photo => ({
      id: lowestId - 1 - i,
      business_id: businessId,
      photo_url: draft.url,
      photo_type,
      timeline_slot,
      display_order: 0,
      approved: true,
      created_at: "",
      width: draft.width,
      height: draft.height,
    })
  );
  return [...kept, ...replaced, ...added].map((p, display_order) => ({ ...p, display_order }));
}

/** The owner's photos for the preview: the approved ones, plus those in review where they were sent to go. */
export function ownerPhotosForPreview(ownerPhotos: readonly OwnerPhoto[], businessId: number): Photo[] {
  const pending = ownerPhotos
    .filter((p) => p.status === "pending")
    .sort((a, b) => (a.created_at ?? "").localeCompare(b.created_at ?? ""));
  return pending.reduce((photos, p) => {
    const spot = spotOf(p);
    const url = p.full_url ?? p.preview_url;
    return spot && url ? withDrafts(photos, spot, [{ url, width: p.width ?? null, height: p.height ?? null }], businessId) : photos;
  }, previewPhotos([], ownerPhotos, businessId));
}

interface ListingText {
  business_tier?: string | null;
  about_owner?: string | null;
  timeline_year_1?: unknown;
  timeline_year_2?: unknown;
  timeline_year_3?: unknown;
  timeline_description_1?: string | null;
  timeline_description_2?: string | null;
  timeline_description_3?: string | null;
}

/** Why a photo in this place wouldn't show on the listing yet, or null when it does. */
export function notShownYet(listing: ListingText, spot: PhotoSpot): string | null {
  if (spot.placement === "portrait" && !listing.about_owner?.trim()) {
    return "This photo shows once the Meet the Owner story is written.";
  }
  if (spot.placement === "timeline") {
    if (listing.business_tier !== "premium") return "Timeline photos show on Premium listings.";
    if (!listing[`timeline_year_${spot.slot}`] || !listing[`timeline_description_${spot.slot}`]) {
      return `This photo shows once milestone ${spot.slot} has a year and a description.`;
    }
  }
  return null;
}
