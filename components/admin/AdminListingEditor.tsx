"use client";

import { useState } from "react";
import EditableListing from "@/components/listing/edit/EditableListing";
import type { PhotoEditing, SlotAction, SlotPhoto } from "@/components/listing/edit/photoEditing";
import type { ListingSectionsProps } from "@/app/businesses/[slug]/_components/ListingSections";
import LogoFramer from "@/components/photos/LogoFramer";
import PhotoFramer, { shapesForPlacement } from "@/components/photos/PhotoFramer";
import { adminPhotoStatus, type AdminPhoto } from "@/lib/admin/photos";
import type { FocalPoint } from "@/lib/photos/focus";
import { allSpots, FEATURE_SPOT, LOGO_SPOT, MAIN_SPOT, milestoneSpot, PORTRAIT_SPOT, sameSpot, spotLabel, spotOfPhotoType, TIMELINE_SLOTS, type PhotoSpot, type SingleSpot } from "@/lib/photos/model";
import { moveBefore, nudge, sameOrder } from "@/lib/photos/reorder";

/** A photo being uploaded, shown in its place meanwhile. */
export interface AddingPhoto {
  spot: PhotoSpot;
  url: string;
  width: number | null;
  height: number | null;
}

const isApproved = (photo: AdminPhoto) => adminPhotoStatus(photo) === "approved" && Boolean(photo.photo_url);
const spotOfPhoto = (photo: AdminPhoto) => spotOfPhotoType(photo.photo_type, photo.timeline_slot);

/** The listing's photos, sorted into where each one shows. */
export function arrangeAdminPhotos(photos: readonly AdminPhoto[]) {
  const approved = photos.filter(isApproved);
  const inSpot = (spot: SingleSpot) => approved.find((photo) => sameSpot(spotOfPhoto(photo), spot)) ?? null;
  const gallery = approved
    .filter((photo) => photo.photo_type === "gallery")
    .sort((a, b) => (a.display_order ?? 0) - (b.display_order ?? 0) || a.id - b.id);
  return {
    main: inSpot(MAIN_SPOT),
    feature: inSpot(FEATURE_SPOT),
    gallery,
    portrait: inSpot(PORTRAIT_SPOT),
    logo: inSpot(LOGO_SPOT),
    milestones: TIMELINE_SLOTS.map((slot) => ({ spot: milestoneSpot(slot), photo: inSpot(milestoneSpot(slot)) })),
    // Hidden or declined, or (rarely) a timeline photo without a milestone. Photos waiting
    // for review are in the review section above the board instead.
    others: photos.filter((photo) => adminPhotoStatus(photo) !== "pending" && (!isApproved(photo) || spotOfPhoto(photo) === null)),
  };
}

/** What a photo is called on this page: where it is, or its place in the gallery. */
function nameOf(photo: AdminPhoto, galleryIds: readonly number[]): string {
  const spot = spotOfPhoto(photo);
  if (spot && spot.placement !== "gallery") return spotLabel(spot);
  const place = galleryIds.indexOf(photo.id);
  return place >= 0 ? `Gallery photo ${place + 1}` : "Photo";
}

/**
 * A business's photos on the admin page: its listing, with a place to drop each photo
 * (EditableListing). Photos go live at once. "Hide" takes one off the listing without
 * deleting it (AdminPhotosOffListing brings it back).
 */
export default function AdminListingEditor({
  listing,
  offerings,
  discount,
  photos,
  adding,
  uploading,
  onMoveToSpot,
  onReorder,
  onFocus,
  onHide,
  onDelete,
  onFiles,
}: Pick<ListingSectionsProps, "listing" | "offerings" | "discount"> & {
  photos: readonly AdminPhoto[];
  adding: AddingPhoto | null;
  uploading: boolean;
  /** Puts an approved photo in a spot (the one there moves to the gallery, API 052). */
  onMoveToSpot: (photo: AdminPhoto, spot: PhotoSpot) => Promise<void>;
  /** Puts the gallery in this order. `moved` is a photo dragged in from a spot, which has to become a gallery photo first. */
  onReorder: (ids: number[], moved?: AdminPhoto) => Promise<void>;
  /** Saves where the frames center a photo (null = the middle). Throws when it fails. */
  onFocus: (photo: AdminPhoto, point: FocalPoint | null) => Promise<void>;
  onHide: (photo: AdminPhoto) => void;
  onDelete: (photo: AdminPhoto) => void;
  /** Photo files dropped on a spot, or in the gallery before the photo now at `beforeIndex`. */
  onFiles: (files: File[], spot: PhotoSpot, beforeIndex?: number) => void;
}) {
  const arranged = arrangeAdminPhotos(photos);
  const ids = arranged.gallery.map((photo) => photo.id);
  const [adjusting, setAdjusting] = useState<AdminPhoto | null>(null);
  const adjustingSrc = adjusting ? (adjusting.full_url ?? adjusting.photo_url ?? adjusting.preview_url) : null;
  const byId = (id: number) => photos.find((photo) => photo.id === id && isApproved(photo));

  function savedPhoto(photo: AdminPhoto): SlotPhoto {
    const name = nameOf(photo, ids);
    const place = ids.indexOf(photo.id);
    const action = (label: string, run: () => void, disabled = false, spoken = `${label} ${name}`): SlotAction => ({ label, name: spoken, run, disabled });
    return {
      key: `photo-${photo.id}`,
      id: photo.id,
      name,
      card: {
        url: photo.photo_url ?? "",
        width: photo.width ?? null,
        height: photo.height ?? null,
        blur_data_url: photo.blur_data_url ?? null,
        focal_x: photo.focal_x,
        focal_y: photo.focal_y,
        focal_zoom: photo.focal_zoom,
      },
      state: "live",
      actions: [
        action("Adjust", () => setAdjusting(photo)),
        ...(place >= 0
          ? [
              action("← Earlier", () => void onReorder(nudge(ids, photo.id, -1)), place === 0, `Move ${name} earlier`),
              action("Later →", () => void onReorder(nudge(ids, photo.id, 1)), place === ids.length - 1, `Move ${name} later`),
            ]
          : []),
        action("Hide", () => onHide(photo)),
        action("Delete", () => onDelete(photo)),
      ],
      moves: allSpots().filter((spot) => !sameSpot(spot, spotOfPhoto(photo))),
    };
  }

  const addingPhoto = (photo: AddingPhoto): SlotPhoto => ({
    key: photo.url,
    id: null,
    name: spotLabel(photo.spot),
    card: { url: photo.url, width: photo.width, height: photo.height, blur_data_url: null },
    state: "sending",
    actions: [],
    moves: [],
  });

  const inSpot = (spot: SingleSpot): AdminPhoto | null =>
    spot.placement === "timeline" ? arranged.milestones[spot.slot - 1].photo : arranged[spot.placement as "main" | "feature" | "portrait" | "logo"];

  const editing: PhotoEditing = {
    at(spot) {
      if (adding && sameSpot(adding.spot, spot)) return { photo: addingPhoto(adding) };
      const photo = inSpot(spot);
      return { photo: photo && savedPhoto(photo) };
    },
    gallery: [...arranged.gallery.map(savedPhoto), ...(adding?.spot.placement === "gallery" ? [addingPhoto(adding)] : [])],
    canAdd: () => !uploading,
    add: onFiles,
    move(id, to) {
      const photo = byId(id);
      if (photo && !sameSpot(spotOfPhoto(photo), to)) void onMoveToSpot(photo, to);
    },
    moveInGallery(id, beforeIndex) {
      const photo = byId(id);
      if (!photo) return;
      const next = moveBefore(ids, id, beforeIndex);
      const inGallery = photo.photo_type === "gallery";
      if (!inGallery || !sameOrder(next, ids)) void onReorder(next, inGallery ? undefined : photo);
    },
  };

  return (
    <>
      <EditableListing editing={editing} examples listing={listing} offerings={offerings} discount={discount} />
      {adjusting && adjustingSrc && adjusting.photo_type === "logo" && (
        <LogoFramer src={adjustingSrc} photo={adjusting} onSave={(point) => onFocus(adjusting, point)} onClose={() => setAdjusting(null)} />
      )}
      {adjusting && adjustingSrc && adjusting.photo_type !== "logo" && (
        <PhotoFramer
          src={adjustingSrc}
          name={nameOf(adjusting, ids)}
          photo={adjusting}
          shapes={shapesForPlacement(adjusting.photo_type === "gallery" && adjusting.id === ids[0] && !arranged.main ? "main" : adjusting.photo_type)}
          onSave={(point) => onFocus(adjusting, point)}
          onClose={() => setAdjusting(null)}
        />
      )}
    </>
  );
}
