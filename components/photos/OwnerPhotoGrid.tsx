"use client";

import { placementLabel, photoAltText, type OwnerPhoto, type PhotoStatus } from "@/lib/photos/model";
import PhotoStatusBadge from "./PhotoStatusBadge";
import PhotoThumb from "./PhotoThumb";

const SECTIONS: { status: PhotoStatus; title: string; description: string }[] = [
  {
    status: "pending",
    title: "In review",
    description: "Every photo is reviewed before it appears on your listing. We'll email you once it's done.",
  },
  {
    status: "approved",
    title: "Approved",
    description: "These are on your listing.",
  },
  {
    status: "rejected",
    title: "Not approved",
    description: "You can delete these, and upload a new photo whenever you're ready.",
  },
];

function uploadedOn(photo: OwnerPhoto): string | null {
  return photo.created_at ? new Date(photo.created_at).toLocaleDateString(undefined, { dateStyle: "medium" }) : null;
}

function PhotoCard({ photo, onDelete }: { photo: OwnerPhoto; onDelete: (photo: OwnerPhoto) => void }) {
  const date = uploadedOn(photo);
  const alt = photoAltText(photo, date ? `Photo uploaded ${date}` : "Your photo");
  const placement = photo.status === "approved" ? placementLabel(photo) : null;

  return (
    <li className="flex flex-col gap-2 rounded-[12px] border border-[#dbe0d9] bg-white p-3">
      <PhotoThumb src={photo.preview_url} alt={alt} sizes="(min-width: 768px) 25vw, (min-width: 640px) 33vw, 50vw" />
      <PhotoStatusBadge status={photo.status} />
      {placement && <p className="font-body text-[12px] font-semibold text-[#2c4a34]">Shown as: {placement}</p>}
      {photo.caption && <p className="font-body text-[13px] text-[#423926]">{photo.caption}</p>}
      {/* The reviewer's note is emailed, not shown here (PLAN §10.3). */}
      {photo.status === "rejected" && (
        <p className="font-body text-[13px] text-red-700">We&apos;ve emailed you the details.</p>
      )}
      {date && <p className="font-body text-[12px] text-[#596155]">Uploaded {date}</p>}
      <button
        type="button"
        onClick={() => onDelete(photo)}
        aria-label={`Delete ${alt}`}
        className="mt-auto self-start font-display text-[11px] font-bold uppercase text-[#596155] transition-colors hover:text-red-700 cursor-pointer"
      >
        Delete
      </button>
    </li>
  );
}

/** The owner's photos, grouped by status: In review, Approved, Not approved. Empty groups are left out. */
export default function OwnerPhotoGrid({
  photos,
  onDelete,
}: {
  photos: readonly OwnerPhoto[];
  onDelete: (photo: OwnerPhoto) => void;
}) {
  if (photos.length === 0) {
    return (
      <div className="rounded-[16px] border border-[#dbe0d9] bg-white p-8 text-center">
        <p className="font-body text-[14px] text-[#596155]">
          No photos yet. Add a few above: listings with photos stand out.
        </p>
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-8">
      {SECTIONS.map(({ status, title, description }) => {
        const group = photos.filter((photo) => photo.status === status);
        if (group.length === 0) return null;
        const headingId = `photos-${status}`;
        return (
          <section key={status} aria-labelledby={headingId} className="flex flex-col gap-3">
            <div>
              <h3 id={headingId} className="font-display text-[18px] font-bold text-[#423926]">
                {title} ({group.length})
              </h3>
              <p className="font-body text-[13px] text-[#596155]">{description}</p>
            </div>
            <ul className="grid grid-cols-2 gap-4 sm:grid-cols-3 md:grid-cols-4">
              {group.map((photo) => (
                <PhotoCard key={photo.id} photo={photo} onDelete={onDelete} />
              ))}
            </ul>
          </section>
        );
      })}
    </div>
  );
}
