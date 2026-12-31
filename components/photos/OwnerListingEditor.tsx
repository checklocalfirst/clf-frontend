"use client";

import { useBusiness } from "@/components/dashboard/BusinessContext";
import { useToast } from "@/components/dashboard/ToastProvider";
import EditableListing from "@/components/listing/edit/EditableListing";
import type { PhotoEditing, SlotAction, SlotPhoto } from "@/components/listing/edit/photoEditing";
import { getMyDiscounts, getMyServices, isDiscountRunning, type Discount } from "@/lib/business-dashboard";
import type { Service } from "@/lib/directory";
import { exampleWords } from "@/components/listing/edit/exampleWords";
import { isBuilding } from "@/lib/listing/steps";
import { offeringNames } from "@/lib/listing/offerings";
import { readOwnerListing } from "@/lib/listing/types";
import {
  countLabel,
  FEATURE_SPOT,
  GALLERY_SPOT,
  isSingleSpot,
  LOGO_SPOT,
  MAIN_SPOT,
  milestoneSpot,
  notApprovedHelp,
  PORTRAIT_SPOT,
  spotKey,
  spotLabel,
  spotOf,
  type OwnerPhoto,
  type PhotoSpot,
} from "@/lib/photos/model";
import { MAX_PENDING_PHOTOS } from "@/lib/photos/ownerPhotos";
import { moveBefore, nudge, sameOrder } from "@/lib/photos/reorder";
import { moveTargets } from "@/lib/photos/spots";
import type { UploadItem } from "@/lib/photos/useUploadQueue";
import { useApiResource } from "@/lib/useApiResource";
import { OwnerPhotoCard } from "./OwnerPhotoCards";
import { useOwnerUploads, type OwnerUploads } from "./OwnerPhotoUploader";
import { usePhotoSpots } from "./PhotoSpotsProvider";

const action = (label: string, photoName: string, run: () => void, disabled = false): SlotAction => ({ label, name: `${label} ${photoName}`, run, disabled });

/** A picked file on its way: sending, waiting for a decision (it's small), or not usable. */
function pickedPhoto(item: UploadItem, uploads: OwnerUploads, placeName: string): SlotPhoto {
  const { queue } = uploads;
  const url = isSingleSpot(uploads.spot) ? item.fullUrl : item.previewUrl;
  const failed = item.state === "failed" || item.state === "blocked";
  const held = item.state === "ready" && item.warning !== null;
  const percent = Math.round(item.progress * 100);
  return {
    key: item.key,
    id: null,
    name: isSingleSpot(uploads.spot) ? placeName : item.name,
    card: url ? { url, width: item.details?.width ?? null, height: item.details?.height ?? null, blur_data_url: null } : null,
    state: failed ? "failed" : held ? "held" : "sending",
    note: failed ? item.error : held ? "This one is small, so it may look blurry." : item.state === "uploading" && percent > 0 ? `Adding… ${percent}%` : null,
    actions: [
      ...(held ? [action("Use it anyway", item.name, () => void uploads.retry(item.key))] : []),
      ...(item.state === "failed" ? [action("Try again", item.name, () => void uploads.retry(item.key))] : []),
      ...(held || failed ? [action("Remove", item.name, () => queue.remove(item.key))] : []),
    ],
    moves: [],
  };
}

/**
 * The owner's photos page and the photos step of sign-up: their own listing, with a place to
 * drop each photo (EditableListing). Photos are sent for review as soon as they're dropped,
 * and show in place, marked "In review". Needs a PhotoSpotsProvider around it.
 */
export default function OwnerListingEditor() {
  const { business } = useBusiness();
  const toast = useToast();
  const spots = usePhotoSpots();
  const { arrangement, photos, loading, error, move, remove, adjust, reorderGallery, nameOf, pendingCount, skipsReview } = spots;

  // Optional, like on the public page: the listing still shows without them.
  const { data: discounts } = useApiResource<Discount[]>((token) => getMyDiscounts(token, business.slug).catch(() => []), [business.slug]);
  const { data: services } = useApiResource<Service[]>((token) => getMyServices(token, business.slug).catch(() => []), [business.slug]);

  const auto = { autoSend: true };
  const gallery = useOwnerUploads(undefined, auto);
  const logo = useOwnerUploads(LOGO_SPOT, auto);
  const main = useOwnerUploads(MAIN_SPOT, auto);
  const feature = useOwnerUploads(FEATURE_SPOT, auto);
  const portrait = useOwnerUploads(PORTRAIT_SPOT, auto);
  const milestone1 = useOwnerUploads(milestoneSpot(1), auto);
  const milestone2 = useOwnerUploads(milestoneSpot(2), auto);
  const milestone3 = useOwnerUploads(milestoneSpot(3), auto);
  const all = [gallery, logo, main, feature, portrait, milestone1, milestone2, milestone3];
  const uploadsFor = (spot: PhotoSpot) => all.find((uploads) => spotKey(uploads.spot) === spotKey(spot))!;

  if (error && !arrangement) {
    return (
      <p role="alert" className="font-body text-[14px] text-red-700">
        {error}
      </p>
    );
  }
  if (!arrangement) return loading ? <p className="font-body text-[14px] text-[#596155]">Loading your listing…</p> : null;

  const liveGallery = arrangement.gallery;
  const ids = liveGallery.map((p) => p.id);
  const photoById = (id: number) => photos?.find((p) => p.id === id && p.status === "approved");

  function savedPhoto(photo: OwnerPhoto): SlotPhoto {
    const name = nameOf(photo);
    const url = photo.full_url ?? photo.preview_url;
    const live = photo.status === "approved";
    const place = ids.indexOf(photo.id);
    return {
      key: `photo-${photo.id}`,
      id: photo.id,
      name,
      card: url
        ? { url, width: photo.width ?? null, height: photo.height ?? null, blur_data_url: null, focal_x: photo.focal_x, focal_y: photo.focal_y, focal_zoom: photo.focal_zoom }
        : null,
      state: live ? "live" : "review",
      actions: [
        ...(live ? [action("Adjust", name, () => adjust(photo))] : []),
        ...(place >= 0
          ? [
              { ...action("← Earlier", name, () => void reorderGallery(nudge(ids, photo.id, -1)), place === 0), name: `Move ${name} earlier` },
              { ...action("Later →", name, () => void reorderGallery(nudge(ids, photo.id, 1)), place === ids.length - 1), name: `Move ${name} later` },
            ]
          : []),
        action("Delete", name, () => remove(photo)),
      ],
      moves: live ? moveTargets(photo, spots.spots) : [],
    };
  }

  const editing: PhotoEditing = {
    at(spot) {
      const uploads = uploadsFor(spot);
      const [item] = uploads.queue.items;
      if (item) return { photo: pickedPhoto(item, uploads, spotLabel(spot)) };
      const state = arrangement.spots.find((s) => spotKey(s.spot) === spotKey(spot));
      const request = state?.request ?? null;
      if (request?.status === "pending") return { photo: savedPhoto(request) };
      if (state?.photo) return { photo: savedPhoto(state.photo) };
      return { photo: null, note: request ? `Your last photo wasn't approved. ${notApprovedHelp(request)}` : null };
    },
    gallery: [
      ...liveGallery.map(savedPhoto),
      ...arrangement.inReview.filter((p) => p.placement === "gallery" || p.placement === null).map(savedPhoto),
      ...gallery.queue.items.map((item) => pickedPhoto(item, gallery, item.name)),
    ],
    canAdd: (spot) => !uploadsFor(spot).queue.uploading,
    add(files, spot) {
      const waiting = all.reduce((n, uploads) => n + uploads.queue.sendableCount + uploads.queue.preparingCount, 0);
      const room = skipsReview ? files.length : Math.max(0, MAX_PENDING_PHOTOS - pendingCount - waiting);
      if (room < files.length && !isSingleSpot(spot)) {
        toast.error(`Up to ${MAX_PENDING_PHOTOS} photos can be in review at a time, so ${countLabel(files.length - room, "photo wasn't", "photos weren't")} added. Add more once these are reviewed.`);
      }
      const fits = isSingleSpot(spot) ? files : files.slice(0, room);
      if (fits.length > 0) uploadsFor(spot).addFiles(fits);
    },
    move(id, to) {
      const photo = photoById(id);
      if (photo) void move(photo, to);
    },
    moveInGallery(id, beforeIndex) {
      const photo = photoById(id);
      if (!photo) return;
      const inGallery = ids.includes(id);
      const next = moveBefore(ids, id, beforeIndex);
      if (!inGallery || !sameOrder(next, ids)) void reorderGallery(next, inGallery ? undefined : photo);
    },
  };

  // Photos the listing has no place for: declined ones, and older ones sent for a filled place.
  const elsewhere = [...arrangement.inReview.filter((p) => p.placement !== null && isSingleSpot(spotOf(p) ?? GALLERY_SPOT)), ...arrangement.notApproved];

  return (
    <div className="flex flex-col gap-4">
      <EditableListing
        editing={editing}
        examples
        words={isBuilding(readOwnerListing(business)) ? exampleWords(business) : undefined}
        listing={business}
        offerings={offeringNames(services ?? [])}
        discount={(discounts ?? []).find((d) => isDiscountRunning(d)) ?? null}
      />
      {elsewhere.length > 0 && (
        <details>
          <summary className="cursor-pointer font-body text-[13px] text-[#596155] underline">
            {countLabel(elsewhere.length, "photo isn't", "photos aren't")} on your listing
          </summary>
          <ul className="mt-3 grid grid-cols-2 gap-4 sm:grid-cols-3 md:grid-cols-4">
            {elsewhere.map((photo) => (
              <OwnerPhotoCard key={photo.id} photo={photo} />
            ))}
          </ul>
        </details>
      )}
    </div>
  );
}
