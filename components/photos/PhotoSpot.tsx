"use client";

import { useEffect, useId, useRef, useState } from "react";
import {
  choosePhotoLabel,
  isSingleSpot,
  moveLabel,
  notApprovedHelp,
  placeLabel,
  replacePhotoLabel,
  sameSpot,
  spotAnchor,
  spotHelp,
  spotKey,
  spotLabel,
  spotOf,
  GALLERY_SPOT,
  type OwnerPhoto,
  type SingleSpot,
} from "@/lib/photos/model";
import { photoDragProps, usePhotoDrop } from "@/lib/photos/usePhotoDrop";
import { UploadQueuePanel, useOwnerUploads } from "./OwnerPhotoUploader";
import PhotoDropzone, { ChoosePhotoButton } from "./PhotoDropzone";
import PhotoMoveMenu, { photoActionCls } from "./PhotoMoveMenu";
import PhotoStatusBadge from "./PhotoStatusBadge";
import { usePhotoSpots } from "./PhotoSpotsProvider";
import PhotoThumb from "./PhotoThumb";
import { focusStyle } from "@/lib/photos/focus";

const thumbCls = "aspect-[4/3] w-28 flex-shrink-0 rounded-[8px] sm:w-36";

/** The approved photos that could go in `spot` instead: every one that isn't already there. */
function candidatesFor(photos: readonly OwnerPhoto[] | null, spot: SingleSpot): OwnerPhoto[] {
  return (photos ?? []).filter((p) => p.status === "approved" && !sameSpot(spotOf(p), spot));
}

/**
 * "Use an approved photo": the keyboard and phone way to drag a photo onto an empty spot.
 * Each photo says where it is now, since choosing one from another spot moves it out of
 * that spot and leaves it empty.
 */
function ApprovedPhotoPicker({ spot, photos }: { spot: SingleSpot; photos: OwnerPhoto[] }) {
  const { move, nameOf } = usePhotoSpots();
  const [open, setOpen] = useState(false);
  const id = useId();
  const listId = `${id}-list`;
  const hintId = `${id}-hint`;
  const takesFromASpot = photos.some((photo) => {
    const from = spotOf(photo);
    return from !== null && isSingleSpot(from);
  });
  return (
    <div className="flex flex-col gap-2">
      <button
        type="button"
        aria-expanded={open}
        aria-controls={listId}
        onClick={() => setOpen((o) => !o)}
        className={`${photoActionCls} self-start`}
      >
        Use an approved photo
      </button>
      {open && (
        <div id={listId} className="flex flex-col gap-2">
          <p id={hintId} className="font-body text-[12px] text-[#596155]">
            Choosing a photo moves it here.{takesFromASpot && " A photo used somewhere else leaves that location empty."}
          </p>
          <ul aria-label={`Approved photos for the ${spotLabel(spot).toLowerCase()}`} className="grid grid-cols-3 gap-2 sm:grid-cols-4">
            {photos.map((photo) => {
              const whereId = `${id}-where-${photo.id}`;
              return (
                <li key={photo.id}>
                  <button
                    type="button"
                    onClick={() => void move(photo, spot)}
                    aria-label={`${moveLabel(spot)}: ${nameOf(photo)}`}
                    aria-describedby={`${whereId} ${hintId}`}
                    className="flex w-full flex-col gap-1 rounded-[8px] text-left focus-visible:ring-2 focus-visible:ring-[#2c4a34] focus-visible:ring-offset-2 cursor-pointer"
                  >
                    <PhotoThumb src={photo.preview_url} alt="" sizes="96px" className="aspect-square rounded-[8px]" />
                    <span id={whereId} className="font-body text-[11px] text-[#596155]">
                      Now: {placeLabel(spotOf(photo) ?? GALLERY_SPOT)}
                    </span>
                  </button>
                </li>
              );
            })}
          </ul>
        </div>
      )}
    </div>
  );
}

/** The newest photo sent for this spot: in review, or (when the spot is empty) not approved. */
function SpotRequest({ request, filled }: { request: OwnerPhoto; filled: boolean }) {
  const { remove, nameOf } = usePhotoSpots();
  const name = nameOf(request);
  const pending = request.status === "pending";
  const what = request.placement === "logo" ? "logo" : "photo";
  return (
    <div className="flex gap-3 rounded-[10px] bg-[#faf6e9] p-3">
      <PhotoThumb src={request.preview_url} alt={name} sizes="80px" className="aspect-square w-16 flex-shrink-0 rounded-[6px]" fit={request.placement === "logo" ? "contain" : "cover"} />
      <div className="flex min-w-0 flex-col gap-1">
        <PhotoStatusBadge status={request.status} />
        <p className="font-body text-[13px] text-[#423926]">
          {pending
            ? filled
              ? `Your new ${what} replaces this one once it's approved.`
              : `Your ${what} goes here once it's approved.`
            : notApprovedHelp(request)}
        </p>
        <button type="button" onClick={() => remove(request)} aria-label={`Delete ${name}`} className={`${photoActionCls} self-start hover:text-red-700`}>
          Delete
        </button>
      </div>
    </div>
  );
}

/**
 * One place on the listing for a photo (PLAN §13): the main photo, the owner portrait or a
 * timeline milestone. Shows the approved photo with Move and Replace, or a place to add one,
 * plus the newest photo sent for it while it's reviewed. Approved photos can be dragged onto
 * it; the Move buttons do the same from the keyboard.
 *
 * Needs a PhotoSpotsProvider around it. Used by the photos page and the listing wizard's
 * "Meet the owner", timeline and photos steps.
 */
export default function PhotoSpot({
  spot,
  headingLevel = 3,
  className = "",
}: {
  spot: SingleSpot;
  /** 2 directly under a page's h1 (wizard steps), 3 under a section's h2. */
  headingLevel?: 2 | 3 | 4;
  className?: string;
}) {
  const { arrangement, photos, error, move, remove, adjust, focusTarget, nameOf } = usePhotoSpots();
  const uploads = useOwnerUploads(spot);
  const key = spotKey(spot);
  const label = spotLabel(spot);
  const isLogo = spot.placement === "logo";
  const headingId = `photo-spot-${key}`;
  const state = arrangement?.spots.find((s) => sameSpot(s.spot, spot));
  const photo = state?.photo ?? null;
  const request = state?.request ?? null;
  const candidates = candidatesFor(photos, spot);
  const Heading = `h${headingLevel}` as const;
  const anchor = spotAnchor(spot);
  const section = useRef<HTMLElement | null>(null);
  const registerFocusTarget = focusTarget(spot);
  const ready = arrangement !== null;

  useEffect(() => {
    // Links like /dashboard/photos#spot-main: the photos load after the page, so the
    // browser's own jump found nothing to go to. Go there now, and start keyboard users there.
    // (scroll-mt-28 keeps the spot's heading clear of the sticky site header.)
    if (ready && window.location.hash === `#${anchor}`) {
      section.current?.scrollIntoView({ block: "start" });
      section.current?.focus({ preventScroll: true });
    }
  }, [ready, anchor]);

  const { dragging, dropProps } = usePhotoDrop({
    disabled: uploads.queue.uploading,
    onFiles: uploads.addFiles,
    onPhoto: (id) => {
      const dropped = candidates.find((p) => p.id === id);
      if (dropped) void move(dropped, spot);
    },
  });

  return (
    <section
      ref={(element) => {
        section.current = element;
        registerFocusTarget(element);
      }}
      id={anchor}
      tabIndex={-1}
      aria-labelledby={headingId}
      data-spot={key}
      {...dropProps}
      className={`flex scroll-mt-28 flex-col gap-3 rounded-[12px] border p-4 transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-[#2c4a34] ${
        dragging ? "border-[#2c4a34] bg-[#f0f5ee]" : "border-[#dbe0d9] bg-white"
      } ${/* Room for the preview of the listing. */ uploads.drafts.length > 0 ? "md:col-span-2" : ""} ${className}`}
    >
      <div>
        <Heading id={headingId} className="font-display text-[16px] font-bold text-[#423926]">
          {label}
        </Heading>
        <p className="font-body text-[13px] text-[#596155]">{spotHelp(spot)}</p>
      </div>

      {!arrangement ? (
        <p className="font-body text-[13px] text-[#596155]">{error ?? "Loading your photos…"}</p>
      ) : photo ? (
        <div className="flex gap-3">
          <div {...photoDragProps(photo.id)} className="cursor-grab active:cursor-grabbing">
            <PhotoThumb src={photo.preview_url} alt={nameOf(photo)} sizes="(min-width: 640px) 144px, 112px" className={thumbCls} framing={focusStyle(photo)} fit={isLogo ? "contain" : "cover"} />
          </div>
          <div className="flex min-w-0 flex-col gap-2">
            <PhotoStatusBadge status="approved" />
            {photo.caption && <p className="font-body text-[13px] text-[#423926]">{photo.caption}</p>}
            {/* A logo is always shown whole, so there's nothing to adjust. */}
            {!isLogo && <button type="button" onClick={() => adjust(photo)} aria-label={`Adjust ${nameOf(photo)}`} className="self-start rounded-[6px] border border-[#2c4a34] px-2 py-[3px] font-display font-bold text-[11px] uppercase text-[#2c4a34] hover:bg-[#f0f5ee] transition-colors cursor-pointer">
              Adjust: zoom and move
            </button>}
            <PhotoMoveMenu photo={photo} photoName={nameOf(photo)} />
            <ChoosePhotoButton
              onFiles={uploads.addFiles}
              disabled={uploads.queue.uploading}
              accessibleLabel={replacePhotoLabel(spot)}
              className={`${photoActionCls} self-start`}
            >
              {isLogo ? "Replace logo" : "Replace photo"}
            </ChoosePhotoButton>
            <button
              type="button"
              onClick={() => remove(photo)}
              aria-label={`Delete ${nameOf(photo)}`}
              className={`${photoActionCls} self-start hover:text-red-700`}
            >
              Delete
            </button>
          </div>
        </div>
      ) : (
        <div className="flex flex-col gap-2">
          {/* One photo waits for review at a time here; delete it to send a different one. */}
          {request?.status !== "pending" && (
            <PhotoDropzone single={{ chooseLabel: choosePhotoLabel(spot), what: isLogo ? "logo" : "photo" }} onFiles={uploads.addFiles} disabled={uploads.queue.uploading} />
          )}
          {candidates.length > 0 && <ApprovedPhotoPicker spot={spot} photos={candidates} />}
        </div>
      )}

      {request && <SpotRequest request={request} filled={photo !== null} />}
      <UploadQueuePanel uploads={uploads} listLabel={`New ${label.toLowerCase()}`} />
    </section>
  );
}
