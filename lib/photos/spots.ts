/**
 * How an owner's photos fill their listing's spots (PLAN §13). Pure functions, so the photos
 * page, the wizard and their tests all agree on what goes where.
 *
 * Each photo appears once on the page: in its spot (approved), in a spot as the "new photo in
 * review" (the newest upload aimed at it), in the gallery, or in the lists of other photos in
 * review and not approved.
 */
import {
  isSingleSpot,
  photoStatusLabel,
  sameSpot,
  spotLabel,
  spotOf,
  GALLERY_SPOT,
  type OwnerPhoto,
  type PhotoSpot,
  type SingleSpot,
} from "./model";

export interface SpotState {
  spot: SingleSpot;
  /** The approved photo in this spot. */
  photo: OwnerPhoto | null;
  /**
   * The newest upload aimed at this spot that's still in review. When the spot is empty and
   * nothing is in review for it, the newest that wasn't approved, so the owner sees why.
   */
  request: OwnerPhoto | null;
}

export interface PhotoArrangement {
  spots: SpotState[];
  /** Approved gallery photos, plus approved photos whose spot this listing doesn't show (a timeline photo after leaving Premium). */
  gallery: OwnerPhoto[];
  /** In review, and not already shown in a spot. */
  inReview: OwnerPhoto[];
  /** Not approved, and not already shown in a spot. */
  notApproved: OwnerPhoto[];
}

function newestFirst(a: OwnerPhoto, b: OwnerPhoto): number {
  return (b.created_at ?? "").localeCompare(a.created_at ?? "") || b.id - a.id;
}

export function arrangePhotos(photos: readonly OwnerPhoto[], spots: readonly SingleSpot[]): PhotoArrangement {
  const shown = new Set<number>();
  const aimedAt = (spot: SingleSpot, status: OwnerPhoto["status"]) =>
    photos.filter((p) => p.status === status && sameSpot(spotOf(p), spot)).sort(newestFirst);

  const states = spots.map((spot): SpotState => {
    const photo = aimedAt(spot, "approved")[0] ?? null;
    const request = aimedAt(spot, "pending")[0] ?? (photo ? null : (aimedAt(spot, "rejected")[0] ?? null));
    for (const p of [photo, request]) if (p) shown.add(p.id);
    return { spot, photo, request };
  });

  const rest = photos.filter((p) => !shown.has(p.id));
  return {
    spots: states,
    gallery: rest.filter((p) => p.status === "approved"),
    inReview: rest.filter((p) => p.status === "pending"),
    notApproved: rest.filter((p) => p.status === "rejected"),
  };
}

/**
 * A name for each photo on the page, for its alt text and its buttons ("Move …", "Delete …"),
 * that tells photos apart even when several were uploaded the same day: the caption when it
 * has one; otherwise the spot it's in ("Main photo", "Milestone 1 photo"), the spot it was
 * sent for ("Main photo (in review)"), or its place in its list ("Gallery photo 2",
 * "Photo 1 in review", "Photo 3 not approved").
 */
export function photoNames(arrangement: PhotoArrangement): Map<number, string> {
  const names = new Map<number, string>();
  const name = (photo: OwnerPhoto, fallback: string) => names.set(photo.id, photo.caption?.trim() || fallback);
  for (const { spot, photo, request } of arrangement.spots) {
    if (photo) name(photo, spotLabel(spot));
    if (request) name(request, `${spotLabel(spot)} (${photoStatusLabel(request.status).toLowerCase()})`);
  }
  arrangement.gallery.forEach((photo, i) => name(photo, `Gallery photo ${i + 1}`));
  arrangement.inReview.forEach((photo, i) => name(photo, `Photo ${i + 1} in review`));
  arrangement.notApproved.forEach((photo, i) => name(photo, `Photo ${i + 1} not approved`));
  return names;
}

/** Where an approved photo can be moved: every spot it isn't in. Photos in review or not approved can't move. */
export function moveTargets(photo: OwnerPhoto, spots: readonly SingleSpot[]): PhotoSpot[] {
  if (photo.status !== "approved") return [];
  const here = spotOf(photo);
  return [...spots, GALLERY_SPOT].filter((spot) => !sameSpot(spot, here));
}

/**
 * The photo list after the API moved `photoId` to `to`. Mirrors the database's rule
 * (migration 052): the approved photo that held a single spot moves to the gallery. A
 * replaced logo is taken down instead, without an email (074).
 */
export function applyMove(photos: readonly OwnerPhoto[], photoId: number, to: PhotoSpot): OwnerPhoto[] {
  const columns = to.placement === "timeline" ? { placement: to.placement, timeline_slot: to.slot } : { placement: to.placement, timeline_slot: null };
  return photos.map((p) => {
    if (p.id === photoId) return { ...p, ...columns };
    if (isSingleSpot(to) && p.status === "approved" && sameSpot(spotOf(p), to)) {
      if (to.placement === "logo") return { ...p, status: "rejected", review_emailed: false };
      return { ...p, placement: "gallery", timeline_slot: null };
    }
    return p;
  });
}
