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
  type AdminPhoto,
  type QueuedPhoto,
} from "@/lib/admin/photos";
import type { PhotoType } from "@/lib/directory";
import FileUpload from "@/components/dashboard/FileUpload";
import PhotoReviewQueue from "@/components/admin/PhotoReviewQueue";
import PhotosFromWebsite from "@/components/admin/PhotosFromWebsite";
import PhotoStatusBadge from "@/components/photos/PhotoStatusBadge";
import PhotoThumb from "@/components/photos/PhotoThumb";
import FormField from "@/components/FormField";
import Toggle from "@/components/dashboard/Toggle";
import { useConfirm } from "@/components/dashboard/ConfirmDialog";
import { useToast } from "@/components/dashboard/ToastProvider";
import { ApiError } from "@/lib/api";
import { describePhoto } from "@/lib/compressImage";
import { allSpots, isSingleSpot, photoTypeOfSpot, sameSpot, spotFromKey, spotKey, spotLabel, spotOfPhotoType, type PhotoSpot } from "@/lib/photos/model";

/** Where a photo is (approved) or asked to go (in review), as the Reviews page names it. */
function spotOfPhoto(photo: AdminPhoto): PhotoSpot | null {
  return spotOfPhotoType(photo.photo_type, photo.timeline_slot);
}

/** Only an approved photo holds a spot; one in review just asked for it (PLAN §13). */
function holdsSpot(photo: AdminPhoto, spot: PhotoSpot): boolean {
  return adminPhotoStatus(photo) === "approved" && sameSpot(spotOfPhoto(photo), spot);
}

function PhotoTypeEditor({
  photo,
  allPhotos,
  onSave,
}: {
  photo: AdminPhoto;
  allPhotos: AdminPhoto[];
  onSave: (photo: AdminPhoto, spot: PhotoSpot) => Promise<void>;
}) {
  const current = spotOfPhoto(photo);
  const [pendingKey, setPendingKey] = useState(current ? spotKey(current) : "gallery");
  const [saving, setSaving] = useState(false);

  // Keep local selection in sync once a save round-trips and the saved row changes underneath us.
  // Adjusting state during render (instead of in an effect) avoids an extra cascading render.
  const [syncedKey, setSyncedKey] = useState(current ? spotKey(current) : null);
  const currentKey = current ? spotKey(current) : null;
  if (currentKey !== syncedKey) {
    setSyncedKey(currentKey);
    setPendingKey(currentKey ?? "gallery");
  }

  const pending = spotFromKey(pendingKey);
  const changed = pending !== null && pendingKey !== currentKey;
  // Moving into a taken single spot sends its photo to the gallery (API migration 052); nothing is deleted.
  const occupied = pending !== null && isSingleSpot(pending) && allPhotos.some((p) => p.id !== photo.id && holdsSpot(p, pending));

  async function handleSave() {
    if (!pending) return;
    setSaving(true);
    try {
      await onSave(photo, pending);
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="flex flex-col gap-2">
      <FormField label="Spot" id={`photo-spot-${photo.id}`} as="select" value={pendingKey} onChange={(e) => setPendingKey(e.target.value)}>
        {allSpots().map((spot) => (
          <option key={spotKey(spot)} value={spotKey(spot)}>
            {spotLabel(spot)}
          </option>
        ))}
      </FormField>
      {changed && occupied && (
        <p className="font-body text-[11px] text-amber-700">
          This business already has a {spotLabel(pending).toLowerCase()}. Saving moves that one to the gallery.
        </p>
      )}
      {changed && (
        <button
          type="button"
          onClick={handleSave}
          disabled={saving}
          className="self-start font-display font-bold text-[11px] text-[#2c4a34] uppercase hover:text-[#253022] transition-colors cursor-pointer disabled:opacity-60"
        >
          {saving ? "Saving..." : "Save"}
        </button>
      )}
    </div>
  );
}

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

  const [uploading, setUploading] = useState(false);

  /** True once the photo is saved, so the form empties itself (no duplicate on a second click). */
  async function handleUpload(file: File, photoType: PhotoType, displayOrder?: number, timelineSlot?: 1 | 2 | 3): Promise<boolean> {
    if (!token) return false;
    setUploading(true);
    try {
      // Size, thumbnail and blur preview (null if this browser can't make them).
      const details = await describePhoto(file);
      const photo = await uploadPhoto(token, business.id, file, photoType, displayOrder, timelineSlot, details);
      setPhotos((prev) => [...(prev ?? []), photo]);
      // A photo already in that spot moved to the gallery (API migration 052): show where it is now.
      refetchPhotos();
      toast.success("Photo uploaded.");
      return true;
    } catch (err) {
      toast.error(err instanceof ApiError ? err.message : "Upload failed.");
      return false;
    } finally {
      setUploading(false);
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
    <div className="flex flex-col gap-6 max-w-[720px]">
      <h3 className="font-display font-bold text-[18px] text-[#423926]">Photos</h3>

      {(inReview.length > 0 || reviewedHere) && (
        <section aria-labelledby="in-review-heading" className="flex flex-col gap-3">
          <h4 id="in-review-heading" className="font-display font-bold text-[16px] text-[#423926]">
            In review ({inReview.length})
          </h4>
          <p className="font-body text-[13px] text-[#596155]">
            Uploaded by the owner and private until approved. Decisions here work like those on the{" "}
            <Link href="/admin/reviews?type=photos" className="font-semibold text-[#2c4a34] underline">
              Reviews page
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

      <FileUpload
        onUpload={handleUpload}
        uploading={uploading}
        existingPhotos={(photos ?? []).filter((photo) => adminPhotoStatus(photo) === "approved")}
      />

      {loading && <p className="font-body text-[14px] text-[#596155]">Loading photos…</p>}
      {error && <p className="font-body text-[14px] text-red-600">{error}</p>}

      <div className="grid grid-cols-2 sm:grid-cols-3 gap-4">
        {photos?.map((photo) => {
          const status = adminPhotoStatus(photo);
          return (
            <div key={photo.id} className="flex flex-col gap-2 bg-white border border-[#dbe0d9] rounded-[12px] p-3">
              {/* An admin upload's small thumbnail when there is one, else the photo itself
                  (always, while private: API photoLinks). Three across in a 720px column from sm. */}
              <PhotoThumb
                src={photo.preview_url ?? photo.photo_url}
                alt=""
                sizes="(min-width: 640px) 230px, 50vw"
                className="aspect-square rounded-[8px]"
              />
              <PhotoStatusBadge status={status} />
              {status === "rejected" && photo.review_note && (
                // Declined in review: the note was emailed. A photo hidden by an admin (it keeps its
                // public file, e.g. "Hidden before the review system") was never emailed about.
                <p className="font-body text-[12px] text-[#596155]">
                  {photo.photo_url ? "Note" : "Note sent to the owner"}: {photo.review_note}
                </p>
              )}
              {photo.photo_url ? (
                <>
                  <PhotoTypeEditor photo={photo} allPhotos={photos ?? []} onSave={handleTypeChange} />
                  <div className="flex items-center justify-between">
                    <span className="font-body text-[12px] text-[#596155]">Approved</span>
                    <Toggle checked={photo.approved} onChange={(next) => handleApproveToggle(photo, next)} />
                  </div>
                </>
              ) : (
                status === "pending" && (
                  <p className="font-body text-[12px] text-[#596155]">Approve or decline it under In review, above.</p>
                )
              )}
              <button
                type="button"
                onClick={() => handleDelete(photo)}
                className="font-display font-bold text-[11px] text-[#b7a78c] uppercase hover:text-red-600 transition-colors cursor-pointer"
              >
                Delete
              </button>
            </div>
          );
        })}
      </div>

      {confirm.dialog}
    </div>
  );
}
