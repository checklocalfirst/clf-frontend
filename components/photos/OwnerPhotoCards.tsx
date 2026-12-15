"use client";

import type { ReactNode } from "react";
import { focusStyle } from "@/lib/photos/focus";
import { notApprovedHelp, placementLabel, type OwnerPhoto } from "@/lib/photos/model";
import { photoDragProps } from "@/lib/photos/usePhotoDrop";
import PhotoMoveMenu, { photoActionCls } from "./PhotoMoveMenu";
import PhotoStatusBadge from "./PhotoStatusBadge";
import { usePhotoSpots } from "./PhotoSpotsProvider";
import PhotoThumb from "./PhotoThumb";

function uploadedOn(photo: OwnerPhoto): string | null {
  return photo.created_at ? new Date(photo.created_at).toLocaleDateString(undefined, { dateStyle: "medium" }) : null;
}

/** Where a card says the photo is (approved) or was sent for (in review). The gallery goes without saying. */
function spotLine(photo: OwnerPhoto): string | null {
  const label = photo.placement === "gallery" ? null : placementLabel(photo);
  if (!label) return null;
  if (photo.status === "approved") return `Shown as: ${label}`;
  return photo.status === "pending" ? `Sent for: ${label}` : null;
}

/**
 * One of the owner's photos, with Move (approved photos, which can also be dragged onto a
 * spot) and Delete. The reviewer's note is emailed, never shown here (PLAN §10.3).
 */
export function OwnerPhotoCard({ photo, as: Tag = "li", extra }: { photo: OwnerPhoto; as?: "li" | "div"; extra?: ReactNode }) {
  const { remove, nameOf, adjust } = usePhotoSpots();
  const date = uploadedOn(photo);
  const name = nameOf(photo);
  const line = spotLine(photo);
  const approved = photo.status === "approved";

  return (
    <Tag
      {...(approved ? photoDragProps(photo.id) : {})}
      className={`flex flex-col gap-2 rounded-[12px] border border-[#dbe0d9] bg-white p-3 ${approved ? "cursor-grab active:cursor-grabbing" : ""}`}
    >
      <PhotoThumb src={photo.preview_url} alt={name} sizes="(min-width: 768px) 25vw, (min-width: 640px) 33vw, 50vw" framing={focusStyle(photo)} />
      <PhotoStatusBadge status={photo.status} />
      {line && <p className="font-body text-[12px] font-semibold text-[#2c4a34]">{line}</p>}
      {photo.caption && <p className="font-body text-[13px] text-[#423926]">{photo.caption}</p>}
      {photo.status === "rejected" && <p className="font-body text-[13px] text-red-700">{notApprovedHelp(photo)}</p>}
      {date && <p className="font-body text-[12px] text-[#596155]">Uploaded {date}</p>}
      <div className="mt-auto flex flex-col gap-2">
        {extra}
        {approved && (
          <button type="button" onClick={() => adjust(photo)} aria-label={`Adjust ${name}`} className="self-start rounded-[6px] border border-[#2c4a34] px-2 py-[3px] font-display font-bold text-[11px] uppercase text-[#2c4a34] hover:bg-[#f0f5ee] transition-colors cursor-pointer">
            Adjust: zoom and move
          </button>
        )}
        {approved && <PhotoMoveMenu photo={photo} photoName={name} />}
        <button
          type="button"
          onClick={() => remove(photo)}
          aria-label={`Delete ${name}`}
          className={`${photoActionCls} self-start hover:text-red-700`}
        >
          Delete
        </button>
      </div>
    </Tag>
  );
}

/** A titled group of photo cards ("In review (2)"). Says `empty` when there are none, or isn't shown at all without it. */
export function OwnerPhotoSection({
  id,
  title,
  description,
  photos,
  headingLevel,
  empty,
  children,
}: {
  id: string;
  title: string;
  description: string;
  photos: readonly OwnerPhoto[];
  headingLevel: 2 | 3;
  empty?: string;
  /** Above the cards, e.g. the gallery's uploader. */
  children?: ReactNode;
}) {
  if (photos.length === 0 && empty === undefined) return null;
  const Heading = headingLevel === 2 ? "h2" : "h3";
  const headingId = `photos-${id}`;
  return (
    <section aria-labelledby={headingId} className="flex flex-col gap-3">
      <div>
        <Heading id={headingId} className="font-display text-[18px] font-bold text-[#423926]">
          {title} ({photos.length})
        </Heading>
        <p className="font-body text-[13px] text-[#596155]">{description}</p>
      </div>
      {children}
      {photos.length === 0 ? (
        <p className="font-body text-[13px] text-[#596155]">{empty}</p>
      ) : (
        <ul className="grid grid-cols-2 gap-4 sm:grid-cols-3 md:grid-cols-4">
          {photos.map((photo) => (
            <OwnerPhotoCard key={photo.id} photo={photo} />
          ))}
        </ul>
      )}
    </section>
  );
}
