"use client";

import { useCallback } from "react";
import { useConfirm } from "@/components/dashboard/ConfirmDialog";
import { useToast } from "@/components/dashboard/ToastProvider";
import { useToken } from "@/lib/auth";
import { countByStatus, type OwnerPhoto } from "@/lib/photos/model";
import { deleteOwnerPhoto, listOwnerPhotos } from "@/lib/photos/ownerPhotos";
import { useApiResource } from "@/lib/useApiResource";
import OwnerPhotoGrid from "./OwnerPhotoGrid";
import OwnerPhotoUploader from "./OwnerPhotoUploader";
import PhotoTips from "./PhotoTips";

const DELETE_BODY: Record<OwnerPhoto["status"], string> = {
  pending: "It won't be reviewed, and you can't undo this.",
  approved: "It comes off your public listing straight away, and you can't undo this.",
  rejected: "You can't undo this.",
};

/**
 * The owner's photo page (/dashboard/photos): upload to the review queue, see what's in
 * review, approved (with placement) or not approved (details are emailed), and delete.
 * Copy follows PLAN §10.3a: never name a person, never promise a time.
 */
export default function OwnerPhotosManager({ slug }: { slug: string }) {
  const token = useToken();
  const toast = useToast();
  const confirm = useConfirm();
  const { data: photos, loading, error, setData: setPhotos } = useApiResource<OwnerPhoto[]>(
    (t) => listOwnerPhotos(t, slug),
    [slug]
  );

  const handleUploaded = useCallback(
    (photo: OwnerPhoto) => setPhotos((prev) => [photo, ...(prev ?? [])]),
    [setPhotos]
  );

  function handleDelete(photo: OwnerPhoto) {
    confirm.ask({
      title: "Delete this photo?",
      body: DELETE_BODY[photo.status],
      confirmLabel: "Delete",
      onConfirm: async () => {
        if (!token) return;
        await deleteOwnerPhoto(token, slug, photo.id);
        setPhotos((prev) => prev?.filter((p) => p.id !== photo.id) ?? null);
        toast.success("Photo deleted.");
      },
    });
  }

  return (
    <div className="flex flex-col gap-8">
      <div>
        <h2 className="font-display text-[24px] font-bold text-[#423926]">Photos</h2>
        <p className="mt-1 font-body text-[14px] text-[#596155]">
          Every photo is reviewed before it appears on your listing. We&apos;ll email you once it&apos;s done.
        </p>
      </div>

      <section aria-labelledby="add-photos" className="flex flex-col gap-3">
        <h3 id="add-photos" className="font-display text-[18px] font-bold text-[#423926]">
          Add photos
        </h3>
        <OwnerPhotoUploader
          slug={slug}
          pendingCount={photos ? countByStatus(photos).pending : 0}
          onUploaded={handleUploaded}
        />
      </section>

      <PhotoTips />

      {/* The grid's own headings (In review, Approved, Not approved) label each group. */}
      <div className="flex flex-col gap-4">
        {loading && !photos && <p className="font-body text-[14px] text-[#596155]">Loading your photos…</p>}
        {error && (
          <p role="alert" className="font-body text-[14px] text-red-700">
            {error}
          </p>
        )}
        {photos && <OwnerPhotoGrid photos={photos} onDelete={handleDelete} />}
      </div>

      {confirm.dialog}
    </div>
  );
}
