"use client";

import PhotoStatusBadge from "@/components/photos/PhotoStatusBadge";
import PhotoThumb from "@/components/photos/PhotoThumb";
import { adminPhotoStatus, type AdminPhoto } from "@/lib/admin/photos";
import { arrangeAdminPhotos } from "./AdminListingEditor";

const buttonCls = "font-display text-[11px] font-bold uppercase transition-colors cursor-pointer";

/** Hidden and declined photos of a business, folded away: put one back on the listing, or delete it. */
export default function AdminPhotosOffListing({
  photos,
  onApproveToggle,
  onDelete,
}: {
  photos: readonly AdminPhoto[];
  onApproveToggle: (photo: AdminPhoto, approved: boolean) => void;
  onDelete: (photo: AdminPhoto) => void;
}) {
  const { others } = arrangeAdminPhotos(photos);
  if (others.length === 0) return null;
  return (
    <details>
      <summary className="cursor-pointer font-body text-[14px] font-semibold text-[#2c4a34] underline">Not on the listing ({others.length})</summary>
      <ul className="mt-4 grid grid-cols-2 gap-4 sm:grid-cols-3 md:grid-cols-4">
        {others.map((photo, i) => (
          <li key={photo.id} className="flex flex-col gap-2 rounded-[12px] border border-[#dbe0d9] bg-white p-3">
            <PhotoThumb src={photo.preview_url ?? photo.photo_url} alt={`Photo ${i + 1} not on the listing`} sizes="240px" />
            <PhotoStatusBadge status={adminPhotoStatus(photo)} />
            {adminPhotoStatus(photo) === "rejected" && photo.review_note && (
              <p className="font-body text-[12px] text-[#596155]">
                {photo.photo_url ? "Note" : "Note sent to the owner"}: {photo.review_note}
              </p>
            )}
            <div className="mt-auto flex gap-4">
              {photo.photo_url && !photo.approved && (
                <button type="button" onClick={() => onApproveToggle(photo, true)} aria-label={`Show photo ${i + 1} on the listing`} className={`${buttonCls} text-[#2c4a34] hover:text-[#253022]`}>
                  Show on listing
                </button>
              )}
              <button type="button" onClick={() => onDelete(photo)} aria-label={`Delete photo ${i + 1} not on the listing`} className={`${buttonCls} text-[#596155] hover:text-red-700`}>
                Delete
              </button>
            </div>
          </li>
        ))}
      </ul>
    </details>
  );
}
