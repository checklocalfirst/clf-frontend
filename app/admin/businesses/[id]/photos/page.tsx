"use client";

import Link from "next/link";
import { useState } from "react";
import { useToken } from "@/lib/auth";
import { useAdminBusiness } from "@/components/dashboard/AdminBusinessContext";
import { useApiResource } from "@/lib/useApiResource";
import {
  adminPhotoStatus,
  listAdminPhotos,
  listPhotoQueue,
  uploadPhoto,
  approvePhoto,
  updatePhoto,
  deletePhoto,
  reorderAdminPhotos,
  type AdminPhoto,
  type QueuedPhoto,
} from "@/lib/admin/photos";
import { listBusinessDiscounts } from "@/lib/admin/discounts";
import { isDiscountRunning, type Discount } from "@/lib/business-dashboard";
import { offeringNames } from "@/lib/listing/offerings";
import PhotoReviewQueue from "@/components/admin/PhotoReviewQueue";
import PhotosFromWebsite from "@/components/admin/PhotosFromWebsite";
import AdminListingEditor, { arrangeAdminPhotos, type AddingPhoto } from "@/components/admin/AdminListingEditor";
import AdminPhotosOffListing from "@/components/admin/AdminPhotosOffListing";
import { useConfirm } from "@/components/dashboard/ConfirmDialog";
import { useToast } from "@/components/dashboard/ToastProvider";
import { ApiError } from "@/lib/api";
import { compressImageIfNeeded, describePhoto, MAX_UPLOAD_BYTES } from "@/lib/compressImage";
import { focalColumns, type FocalPoint } from "@/lib/photos/focus";
import { logoColumns } from "@/lib/photos/logoShape";
import { photoTypeOfSpot, spotLabel, type PhotoSpot } from "@/lib/photos/model";
import { reviewsHref } from "@/lib/admin/reviews";

/** What the API accepts (as the upload form). */
const DROPPABLE_TYPES = ["image/jpeg", "image/png", "image/webp", "image/gif"];

export default function AdminBusinessPhotosPage() {
  const token = useToken();
  const { business } = useAdminBusiness();
  const toast = useToast();
  const confirm = useConfirm();

  const {
    data: photos,
    loading,
    error,
    setData: setPhotos,
    refetch: refetchPhotos,
  } = useApiResource<AdminPhoto[]>((t) => listAdminPhotos(t, business.id), [business.id]);

  // Owner uploads waiting for review. The queue endpoint covers every business; this tab
  // shows only this one's, with the same review controls as the Reviews page.
  const { data: queue, error: queueError, setData: setQueue } = useApiResource<QueuedPhoto[]>(listPhotoQueue);
  const inReview = queue?.filter((p) => p.business.id === business.id) ?? [];
  // Keep the section (and its "Saved" summary) on screen after the last photo is reviewed.
  const [reviewedHere, setReviewedHere] = useState(false);

  function handleReviewed(ids: number[]) {
    setReviewedHere(true);
    setQueue((prev) => prev?.filter((p) => !ids.includes(p.id)) ?? null);
    refetchPhotos(); // approved photos now have a public URL and a placement
  }

  // The offer across the top of the listing, for the preview. It does without if this fails.
  const { data: discounts } = useApiResource<Discount[]>((t) => listBusinessDiscounts(t, business.id).catch(() => []), [business.id]);

  const [uploading, setUploading] = useState(false);
  /** The photo being uploaded, shown in its place meanwhile. */
  const [adding, setAdding] = useState<AddingPhoto | null>(null);

  /**
   * Photo files dropped on, or picked for, a place on the listing: uploaded into it (one
   * photo; a spot holds one), or into the gallery, at the end or where they were dropped.
   * Large photos are shrunk first.
   */
  async function addFiles(files: File[], spot: PhotoSpot, beforeIndex?: number): Promise<void> {
    if (!token) return;
    const images = files.filter((file) => DROPPABLE_TYPES.includes(file.type));
    if (images.length === 0) {
      toast.error("That isn't a photo this page can use. Drop a JPEG, PNG, WebP or GIF image.");
      return;
    }
    const single = spot.placement !== "gallery";
    if (single && images.length > 1) toast.error(`A ${spotLabel(spot).toLowerCase()} holds one photo, so only the first one was added.`);
    const { photo_type, timeline_slot } = photoTypeOfSpot(spot);

    setUploading(true);
    const added: number[] = [];
    try {
      for (const original of single ? images.slice(0, 1) : images) {
        let url: string | null = null;
        try {
          const file = original.size > MAX_UPLOAD_BYTES ? await compressImageIfNeeded(original) : original;
          const details = await describePhoto(file);
          url = URL.createObjectURL(file);
          setAdding({ spot, url, width: details?.width ?? null, height: details?.height ?? null });
          const order = photo_type === "gallery" ? nextGalleryOrder() + added.length : undefined;
          const photo = await uploadPhoto(token, business.id, file, photo_type, order, timeline_slot ?? undefined, details);
          added.push(photo.id);
          setPhotos((prev) => [...(prev ?? []), photo]);
        } catch (err) {
          toast.error(`${original.name}: ${err instanceof ApiError || err instanceof Error ? err.message : "upload failed."}`);
        } finally {
          setAdding(null);
          if (url) URL.revokeObjectURL(url);
        }
      }
      if (added.length === 0) return;
      // Dropped between gallery photos: put the new ones there, not at the end.
      if (!single && beforeIndex !== undefined) {
        const galleryIds = arrangeAdminPhotos(photos ?? []).gallery.map((p) => p.id);
        if (beforeIndex < galleryIds.length) {
          const order = [...galleryIds.slice(0, beforeIndex), ...added, ...galleryIds.slice(beforeIndex)];
          setPhotos(await reorderAdminPhotos(token, business.id, order));
        }
      }
      // A photo already in that spot moved to the gallery (API migration 052): show where it is now.
      refetchPhotos();
      toast.success(added.length === 1 ? "Photo added." : `${added.length} photos added.`);
    } catch (err) {
      toast.error(err instanceof ApiError ? err.message : "Couldn't finish adding the photos. Reload the page to see what was saved.");
      refetchPhotos();
    } finally {
      setUploading(false);
    }
  }

  /** One past the last gallery photo's order number. */
  function nextGalleryOrder(): number {
    const { gallery } = arrangeAdminPhotos(photos ?? []);
    return gallery.reduce((last, photo) => Math.max(last, (photo.display_order ?? 0) + 1), 0);
  }

  /**
   * Puts the gallery in this order: on screen at once, then saved. A photo dragged in from a
   * spot becomes a gallery photo first. If saving fails, the page reloads the real order.
   */
  async function handleReorder(ids: number[], moved?: AdminPhoto) {
    if (!token) return;
    const position = new Map(ids.map((id, index) => [id, index]));
    setPhotos((prev) =>
      (prev ?? []).map((p) => {
        const index = position.get(p.id);
        if (index === undefined) return p;
        return { ...p, display_order: index, ...(moved?.id === p.id ? { photo_type: "gallery" as const, timeline_slot: null } : {}) };
      })
    );
    try {
      if (moved) await updatePhoto(token, moved.id, { photo_type: "gallery" });
      setPhotos(await reorderAdminPhotos(token, business.id, ids));
      toast.success(moved ? "Moved to the gallery." : "Gallery order saved.");
    } catch (err) {
      toast.error(err instanceof ApiError ? err.message : "Couldn't save the new order. Reload the page and try again.");
      refetchPhotos();
    }
  }

  /** Saves where the listing's frames center a photo. Throws on failure so the Adjust window stays open. */
  async function handleFocus(photo: AdminPhoto, point: FocalPoint | null) {
    if (!token) return;
    const logo = photo.photo_type === "logo";
    try {
      const updated = await updatePhoto(token, photo.id, logo ? logoColumns(point) : focalColumns(point));
      setPhotos((prev) => (prev ?? []).map((p) => (p.id === photo.id ? { ...p, ...updated } : p)));
      toast.success(
        logo ? "Saved. The listing now shows the logo this way." : point ? "Saved. The listing now shows this part of the photo." : "Saved. The photo is centered again."
      );
    } catch (err) {
      toast.error(err instanceof ApiError ? err.message : "Couldn't save. Try again.");
      throw err;
    }
  }

  async function handleTypeChange(photo: AdminPhoto, spot: PhotoSpot) {
    if (!token) return;
    const { photo_type, timeline_slot } = photoTypeOfSpot(spot);
    try {
      const updated = await updatePhoto(token, photo.id, timeline_slot ? { photo_type, timeline_slot } : { photo_type });
      setPhotos((prev) => (prev ?? []).map((p) => (p.id === photo.id ? updated : p)));
      // A photo already in that spot moved to the gallery (API migration 052).
      refetchPhotos();
      toast.success(`Moved to ${spotLabel(spot).toLowerCase()}.`);
    } catch (err) {
      toast.error(err instanceof ApiError ? err.message : "Couldn't update photo.");
    }
  }

  async function setApproved(photo: AdminPhoto, approved: boolean) {
    if (!token) return;
    const updated = await approvePhoto(token, photo.id, approved);
    setPhotos((prev) => prev?.map((p) => (p.id === photo.id ? updated : p)) ?? null);
  }

  /** Turning a live photo off takes it off the public listing at once, so it asks first. */
  async function handleApproveToggle(photo: AdminPhoto, approved: boolean) {
    if (!approved) {
      confirm.ask({
        title: "Hide this photo?",
        body: "It stops showing on the public listing right away. You can turn it back on here.",
        confirmLabel: "Hide photo",
        danger: true,
        onConfirm: () => setApproved(photo, false),
      });
      return;
    }
    try {
      await setApproved(photo, true);
    } catch (err) {
      toast.error(err instanceof ApiError ? err.message : "Couldn't update photo.");
    }
  }

  function handleDelete(photo: AdminPhoto) {
    confirm.ask({
      title: "Delete this photo?",
      body: "This removes it from the business's public listing permanently.",
      confirmLabel: "Delete",
      onConfirm: async () => {
        if (!token) return;
        await deletePhoto(token, photo.id);
        setPhotos((prev) => prev?.filter((p) => p.id !== photo.id) ?? null);
        toast.success("Photo deleted.");
      },
    });
  }

  return (
    <div className="flex flex-col gap-6">
      <div>
        <h3 className="font-display font-bold text-[18px] text-[#423926]">Photos</h3>
        <p className="font-body text-[13px] text-[#596155]">
          This is the listing. Drop each photo right where it goes, or{" "}
          <a href="#from-website-heading" className="font-semibold text-[#2c4a34] underline">
            add photos from a website
          </a>
          .
        </p>
      </div>

      {(inReview.length > 0 || reviewedHere) && (
        <section aria-labelledby="in-review-heading" className="flex flex-col gap-3">
          <h4 id="in-review-heading" className="font-display font-bold text-[16px] text-[#423926]">
            In review ({inReview.length})
          </h4>
          <p className="font-body text-[13px] text-[#596155]">
            Uploaded by the owner and private until approved. Decisions here work like those on the{" "}
            <Link href={reviewsHref("photos")} className="font-semibold text-[#2c4a34] underline">
              Approve tab on the listings board
            </Link>
            .
          </p>
          <PhotoReviewQueue
            photos={inReview}
            onReviewed={handleReviewed}
            showBusiness={false}
            emptyMessage="Nothing else from this business is waiting for review."
          />
        </section>
      )}
      {queueError && (
        <p className="font-body text-[13px] text-amber-800">Couldn&apos;t load photos waiting for review: {queueError}</p>
      )}

      {loading && !photos && <p className="font-body text-[14px] text-[#596155]">Loading photos…</p>}
      {error && <p className="font-body text-[14px] text-red-600">{error}</p>}
      {photos && (
        <AdminListingEditor
          listing={business}
          offerings={offeringNames(business.services)}
          discount={discounts?.find((d) => isDiscountRunning(d)) ?? null}
          photos={photos}
          adding={adding}
          uploading={uploading}
          onMoveToSpot={handleTypeChange}
          onReorder={handleReorder}
          onFocus={handleFocus}
          onHide={(photo) => void handleApproveToggle(photo, false)}
          onDelete={handleDelete}
          onFiles={(files, spot, beforeIndex) => void addFiles(files, spot, beforeIndex)}
        />
      )}

      <PhotosFromWebsite
        token={token}
        businessId={business.id}
        existingPhotos={(photos ?? []).filter((photo) => adminPhotoStatus(photo) === "approved")}
        onAdded={(photo) => setPhotos((prev) => [...(prev ?? []), photo])}
        onDone={({ added, failed }) => {
          // A photo that took a main or owner spot moved the old one to the gallery (API migration 052).
          refetchPhotos();
          if (added > 0) toast.success(added === 1 ? "1 photo added." : `${added} photos added.`);
          if (failed > 0 && added === 0) toast.error("No photos were added. See why under Add photos from a website.");
        }}
      />

      {photos && (
        <AdminPhotosOffListing photos={photos} onApproveToggle={handleApproveToggle} onDelete={handleDelete} />
      )}

      {confirm.dialog}
    </div>
  );
}
