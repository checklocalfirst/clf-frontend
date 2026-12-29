"use client";

import { useState, type ReactNode } from "react";
import { adminPhotoStatus, type AdminPhoto } from "@/lib/admin/photos";
import { focusStyle, type FocalPoint } from "@/lib/photos/focus";
import { allSpots, sameSpot, spotKey, spotLabel, spotOfPhotoType, GALLERY_SPOT, MAIN_SPOT, FEATURE_SPOT, LOGO_SPOT, PORTRAIT_SPOT, TIMELINE_SLOTS, milestoneSpot, type PhotoSpot, type SingleSpot } from "@/lib/photos/model";
import { moveBefore, nudge, sameOrder } from "@/lib/photos/reorder";
import { photoDragProps, useIgnoreStrayFileDrops, usePhotoDrop } from "@/lib/photos/usePhotoDrop";
import PhotoFramer, { shapesForPlacement, FRAME_SHAPES } from "@/components/photos/PhotoFramer";
import SortablePhotoGrid from "@/components/photos/SortablePhotoGrid";
import PhotoStatusBadge from "@/components/photos/PhotoStatusBadge";
import Toggle from "@/components/dashboard/Toggle";

export interface AdminPhotoBoardProps {
  photos: readonly AdminPhoto[];
  /** Puts an approved photo in a spot (the one there moves to the gallery, API 052). */
  onMoveToSpot: (photo: AdminPhoto, spot: PhotoSpot) => Promise<void>;
  /**
   * Puts the gallery in this order. `moved`, when given, is a photo dragged in from a spot,
   * which has to become a gallery photo first.
   */
  onReorder: (ids: number[], moved?: AdminPhoto) => Promise<void>;
  /** Saves where the frames center a photo (null = the middle). Throws when it fails. */
  onFocus: (photo: AdminPhoto, point: FocalPoint | null) => Promise<void>;
  onApproveToggle: (photo: AdminPhoto, approved: boolean) => void;
  onDelete: (photo: AdminPhoto) => void;
  /**
   * Photo files dragged in from the computer, dropped on a spot (uploaded into it) or into
   * the gallery (uploaded there, landing before the photo now at `beforeIndex`).
   */
  onFiles?: (files: File[], spot: PhotoSpot, beforeIndex?: number) => void;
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

const smallButton =
  "font-display font-bold text-[11px] uppercase text-[#2c4a34] hover:text-[#253022] transition-colors cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed";

/** A photo on the board: the picture (draggable when live), then its buttons. */
function PhotoTile({
  photo,
  name,
  shape,
  onAdjust,
  onApproveToggle,
  onDelete,
  onMoveToSpot,
  extra,
}: {
  photo: AdminPhoto;
  name: string;
  shape: "square" | "wide";
  onAdjust: () => void;
  onApproveToggle: (approved: boolean) => void;
  onDelete: () => void;
  onMoveToSpot: (spot: PhotoSpot) => void;
  extra?: ReactNode;
}) {
  const here = spotOfPhoto(photo);
  const live = isApproved(photo);
  const isLogo = photo.photo_type === "logo";
  const src = photo.preview_url ?? photo.photo_url;
  return (
    <div className="flex flex-col gap-2 rounded-[12px] border border-[#dbe0d9] bg-white p-2">
      <div
        {...(live ? photoDragProps(photo.id) : {})}
        title={live ? "Drag to move" : undefined}
        className={`relative overflow-hidden rounded-[8px] bg-[#efe9dc] ${live ? "cursor-grab active:cursor-grabbing" : ""}`}
        style={{ aspectRatio: String(FRAME_SHAPES[shape].ratio) }}
      >
        {src ? (
          // eslint-disable-next-line @next/next/no-img-element -- a thumbnail or signed URL, shown as it is (see PhotoThumb)
          <img
            src={src}
            alt={name}
            draggable={false}
            loading="lazy"
            className={`absolute inset-0 h-full w-full ${isLogo ? "bg-white object-contain" : "object-cover"}`}
            style={isLogo ? undefined : focusStyle(photo)}
          />
        ) : (
          <span className="absolute inset-0 flex items-center justify-center font-body text-[12px] text-[#596155]">No preview</span>
        )}
      </div>
      {!live && <PhotoStatusBadge status={adminPhotoStatus(photo)} />}
      {adminPhotoStatus(photo) === "rejected" && photo.review_note && (
        <p className="font-body text-[12px] text-[#596155]">
          {photo.photo_url ? "Note" : "Note sent to the owner"}: {photo.review_note}
        </p>
      )}
      {extra}
      <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
        {/* A logo is always shown whole. */}
        {photo.photo_url && !isLogo && (
          <button type="button" onClick={onAdjust} aria-label={`Adjust ${name}`} className="rounded-[6px] border border-[#2c4a34] px-2 py-[3px] font-display font-bold text-[11px] uppercase text-[#2c4a34] hover:bg-[#f0f5ee] transition-colors cursor-pointer">
            Adjust: zoom and move
          </button>
        )}
        {live && (
          // For keyboards and phones, which can't drag. The gallery's arrows set the order.
          <label className="flex items-center gap-1 font-body text-[11px] text-[#596155]">
            <span className="sr-only">Move {name} to</span>
            <select
              value=""
              onChange={(e) => {
                const spot = allSpots().find((option) => spotKey(option) === e.target.value);
                if (spot) onMoveToSpot(spot);
              }}
              className="max-w-[120px] rounded-[6px] border border-[#dbe0d9] bg-white px-1 py-[2px] font-body text-[11px] text-[#423926]"
            >
              <option value="">Move to…</option>
              {allSpots()
                .filter((spot) => !sameSpot(spot, here))
                .map((spot) => (
                  <option key={spotKey(spot)} value={spotKey(spot)}>
                    {spotLabel(spot)}
                  </option>
                ))}
            </select>
          </label>
        )}
      </div>
      {photo.photo_url && (
        <div className="flex items-center justify-between">
          <span className="font-body text-[12px] text-[#596155]">Shown on listing</span>
          <Toggle checked={photo.approved} onChange={onApproveToggle} />
        </div>
      )}
      <button type="button" onClick={onDelete} aria-label={`Delete ${name}`} className="self-start font-display text-[11px] font-bold uppercase text-[#b7a78c] transition-colors hover:text-red-600 cursor-pointer">
        Delete
      </button>
    </div>
  );
}

/** A spot that holds one photo: drop a photo on it to put it there. */
function SingleSpotBox({
  spot,
  photo,
  help,
  shape,
  onDropPhoto,
  onFiles,
  children,
}: {
  spot: SingleSpot;
  photo: AdminPhoto | null;
  help: string;
  shape: "square" | "wide";
  onDropPhoto: (photoId: number) => void;
  onFiles?: (files: File[]) => void;
  children: ReactNode;
}) {
  const { dragging, dropProps } = usePhotoDrop({ onPhoto: onDropPhoto, onFiles });
  return (
    <div {...dropProps} data-spot={spotKey(spot)} className={`flex flex-col gap-2 rounded-[14px] p-2 transition-colors ${dragging ? "bg-[#f0f5ee] outline-2 outline-dashed outline-[#2c4a34]" : ""}`}>
      {photo ? (
        children
      ) : (
        <div
          className="flex items-center justify-center rounded-[12px] border-2 border-dashed border-[#dbe0d9] p-4 text-center font-body text-[13px] text-[#596155]"
          style={{ aspectRatio: String(FRAME_SHAPES[shape].ratio) }}
        >
          {help}
        </div>
      )}
    </div>
  );
}

function SectionHeading({ title, help }: { title: string; help: string }) {
  return (
    <div>
      <h4 className="font-display text-[16px] font-bold text-[#423926]">{title}</h4>
      <p className="font-body text-[13px] text-[#596155]">{help}</p>
    </div>
  );
}

/**
 * Every photo of a business laid out the way its listing shows them: the main photo across
 * the top, the gallery in order, the owner photo, then the timeline. Drag a photo onto a
 * spot to put it there, or between gallery photos to set the order; "Adjust" chooses which
 * part of it its frame shows. Hidden and declined photos are listed last.
 */
export default function AdminPhotoBoard({ photos, onMoveToSpot, onReorder, onFocus, onApproveToggle, onDelete, onFiles }: AdminPhotoBoardProps) {
  // A photo file dropped between the boxes stays on this page.
  useIgnoreStrayFileDrops();
  const { main, feature, gallery, portrait, logo, milestones, others } = arrangeAdminPhotos(photos);
  const galleryIds = gallery.map((photo) => photo.id);
  const [adjusting, setAdjusting] = useState<AdminPhoto | null>(null);
  const adjustingSrc = adjusting ? (adjusting.full_url ?? adjusting.photo_url ?? adjusting.preview_url) : null;
  const byId = (id: number) => photos.find((photo) => photo.id === id && isApproved(photo));

  function dropOnSpot(spot: SingleSpot) {
    return (id: number) => {
      const photo = byId(id);
      if (photo && !sameSpot(spotOfPhoto(photo), spot)) void onMoveToSpot(photo, spot);
    };
  }

  function dropInGallery(id: number, beforeIndex: number) {
    const photo = byId(id);
    if (!photo) return;
    const next = moveBefore(galleryIds, id, beforeIndex);
    if (photo.photo_type === "gallery" && sameOrder(next, galleryIds)) return;
    void onReorder(next, photo.photo_type === "gallery" ? undefined : photo);
  }

  const tile = (photo: AdminPhoto, shape: "square" | "wide", extra?: ReactNode) => {
    const name = nameOf(photo, galleryIds);
    return (
      <PhotoTile
        photo={photo}
        name={name}
        shape={shape}
        extra={extra}
        onAdjust={() => setAdjusting(photo)}
        onApproveToggle={(approved) => onApproveToggle(photo, approved)}
        onDelete={() => onDelete(photo)}
        onMoveToSpot={(spot) => void onMoveToSpot(photo, spot)}
      />
    );
  };

  return (
    <div className="flex flex-col gap-8">
      <p className="font-body text-[13px] text-[#596155]">
        Laid out like the listing. Drag a photo to where you want it, or drag one in from your computer, and use Adjust to choose what shows in its frame.
      </p>

      <section className="flex flex-col gap-2" aria-label="Main photo">
        <SectionHeading title="Main photo" help="The big photo across the top of the listing. Always a photo, never a logo." />
        <SingleSpotBox
          spot={MAIN_SPOT}
          photo={main}
          shape="wide"
          onDropPhoto={dropOnSpot(MAIN_SPOT)}
          onFiles={onFiles && ((files) => onFiles(files, MAIN_SPOT))}
          help={gallery.length > 0 ? "Drag a photo here, from this page or your computer, to make it the main photo. Until then, the first gallery photo shows here." : "Drag a photo here, from this page or your computer, to make it the main photo."}
        >
          {main && tile(main, "wide")}
        </SingleSpotBox>
      </section>

      <section className="flex flex-col gap-2" aria-label="Feature photo">
        <SectionHeading title="Feature photo" help="Beside About on a computer, and first in the photo row on a phone. Usually the outside of the shop." />
        <div className="max-w-[240px]">
          <SingleSpotBox spot={FEATURE_SPOT} photo={feature} shape="square" onDropPhoto={dropOnSpot(FEATURE_SPOT)} onFiles={onFiles && ((files) => onFiles(files, FEATURE_SPOT))} help={gallery.length > 0 ? "Drag the outside of the shop, or another photo to show off, here. Until then, the first gallery photo shows beside About." : "Drag the outside of the shop, or another photo to show off, here."}>
            {feature && tile(feature, "square")}
          </SingleSpotBox>
        </div>
      </section>

      <section className="flex flex-col gap-2" aria-label="Gallery">
        <SectionHeading title={`Gallery (${gallery.length})`} help="The row of square photos under the main photo, in this order. Drag photos to reorder them." />
        <SortablePhotoGrid
          items={gallery}
          label="Gallery, in listing order"
          onDrop={dropInGallery}
          onFiles={onFiles && ((files, beforeIndex) => onFiles(files, GALLERY_SPOT, beforeIndex))}
          empty={<p className="font-body text-[13px] text-[#596155]">No gallery photos yet. Drag a photo here, from this page or your computer, to add it to the gallery.</p>}
          renderItem={(photo, index) =>
            tile(
              photo,
              "square",
              <div className="flex items-center gap-3">
                <button type="button" onClick={() => void onReorder(nudge(galleryIds, photo.id, -1))} disabled={index === 0} aria-label={`Move ${nameOf(photo, galleryIds)} earlier`} className={smallButton}>
                  ← Earlier
                </button>
                <button type="button" onClick={() => void onReorder(nudge(galleryIds, photo.id, 1))} disabled={index === gallery.length - 1} aria-label={`Move ${nameOf(photo, galleryIds)} later`} className={smallButton}>
                  Later →
                </button>
              </div>
            )
          }
        />
      </section>

      <section className="flex flex-col gap-2" aria-label="Owner photo">
        <SectionHeading title="Owner photo" help="Shown with Meet the Owner." />
        <div className="max-w-[240px]">
          <SingleSpotBox spot={PORTRAIT_SPOT} photo={portrait} shape="square" onDropPhoto={dropOnSpot(PORTRAIT_SPOT)} onFiles={onFiles && ((files) => onFiles(files, PORTRAIT_SPOT))} help="Drag a photo of the owner here.">
            {portrait && tile(portrait, "square")}
          </SingleSpotBox>
        </div>
      </section>

      <section className="flex flex-col gap-2" aria-label="Logo">
        <SectionHeading title="Logo" help="Optional. Shown small and round beside the business name." />
        <div className="max-w-[240px]">
          <SingleSpotBox spot={LOGO_SPOT} photo={logo} shape="square" onDropPhoto={dropOnSpot(LOGO_SPOT)} onFiles={onFiles && ((files) => onFiles(files, LOGO_SPOT))} help="Drag their logo here, if they have one.">
            {logo && tile(logo, "square")}
          </SingleSpotBox>
        </div>
      </section>

      <section className="flex flex-col gap-2" aria-label="Timeline">
        <SectionHeading title="Timeline" help="One photo for each milestone. Shown on Premium listings." />
        <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
          {milestones.map(({ spot, photo }) => (
            <div key={spotKey(spot)} className="flex flex-col gap-1">
              <p className="px-2 font-body text-[12px] font-semibold text-[#423926]">{spotLabel(spot)}</p>
              <SingleSpotBox spot={spot} photo={photo} shape="square" onDropPhoto={dropOnSpot(spot)} onFiles={onFiles && ((files) => onFiles(files, spot))} help="Drag a photo here.">
                {photo && tile(photo, "square")}
              </SingleSpotBox>
            </div>
          ))}
        </div>
      </section>

      {others.length > 0 && (
        <section className="flex flex-col gap-2" aria-label="Not on the listing">
          <SectionHeading title={`Not on the listing (${others.length})`} help="Hidden or declined photos. Turn one back on to show it on the listing again." />
          <div className="grid grid-cols-2 gap-4 sm:grid-cols-3">
            {others.map((photo) => (
              <div key={photo.id}>{tile(photo, "square")}</div>
            ))}
          </div>
        </section>
      )}

      {adjusting && adjustingSrc && (
        <PhotoFramer
          src={adjustingSrc}
          name={nameOf(adjusting, galleryIds)}
          photo={adjusting}
          shapes={shapesForPlacement(adjusting.photo_type === "gallery" && adjusting.id === galleryIds[0] && !main ? "main" : adjusting.photo_type)}
          onSave={(point) => onFocus(adjusting, point)}
          onClose={() => setAdjusting(null)}
        />
      )}
    </div>
  );
}

