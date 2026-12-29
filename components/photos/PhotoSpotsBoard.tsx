"use client";

import { galleryEmptyMessage, GALLERY_SPOT, notApprovedGroupHelp, PHOTO_REVIEW_HELP, spotHelp, spotKey } from "@/lib/photos/model";
import { useIgnoreStrayFileDrops, usePhotoDrop } from "@/lib/photos/usePhotoDrop";
import { moveBefore, nudge, sameOrder } from "@/lib/photos/reorder";
import { OwnerPhotoCard, OwnerPhotoSection } from "./OwnerPhotoCards";
import { photoActionCls } from "./PhotoMoveMenu";
import SortablePhotoGrid from "./SortablePhotoGrid";
import OwnerPhotoUploader from "./OwnerPhotoUploader";
import PhotoSpot from "./PhotoSpot";
import { usePhotoSpots } from "./PhotoSpotsProvider";

/**
 * The gallery, in the order the listing shows it: drag photos between each other to reorder
 * them (or use Earlier and Later), or drop an approved photo from a spot here to move it to
 * the gallery. New photos are added here too.
 */
function Gallery({ headingLevel }: { headingLevel: 2 | 3 }) {
  const { arrangement, photos, move, reorderGallery, focusTarget, nameOf } = usePhotoSpots();
  const { dragging, dropProps } = usePhotoDrop({
    onPhoto: (id) => {
      const photo = photos?.find((p) => p.id === id && p.status === "approved" && p.placement !== "gallery");
      if (photo) void move(photo, GALLERY_SPOT);
    },
  });
  if (!arrangement) return null;
  const gallery = arrangement.gallery;
  const ids = gallery.map((photo) => photo.id);
  const Heading = headingLevel === 2 ? "h2" : "h3";

  function dropAt(id: number, beforeIndex: number) {
    const photo = photos?.find((p) => p.id === id && p.status === "approved");
    if (!photo) return;
    const inGallery = ids.includes(id);
    const next = moveBefore(ids, id, beforeIndex);
    if (inGallery && sameOrder(next, ids)) return;
    void reorderGallery(next, inGallery ? undefined : photo);
  }

  return (
    <div
      ref={focusTarget(GALLERY_SPOT)}
      tabIndex={-1}
      data-spot={spotKey(GALLERY_SPOT)}
      {...dropProps}
      className={`rounded-[12px] transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-[#2c4a34] ${dragging ? "bg-[#f0f5ee] outline-2 outline-dashed outline-[#2c4a34]" : ""}`}
    >
      <section aria-labelledby="photos-gallery" className="flex flex-col gap-3">
        <div>
          <Heading id="photos-gallery" className="font-display text-[18px] font-bold text-[#423926]">
            Gallery ({gallery.length})
          </Heading>
          <p className="font-body text-[13px] text-[#596155]">
            {spotHelp(GALLERY_SPOT)} They show in this order: drag a photo to move it.
          </p>
        </div>
        <OwnerPhotoUploader />
        {gallery.length === 0 ? (
          <p className="font-body text-[13px] text-[#596155]">{galleryEmptyMessage(arrangement.inReview.length)}</p>
        ) : (
          <SortablePhotoGrid
            items={gallery}
            label="Gallery, in listing order"
            onDrop={dropAt}
            className="grid grid-cols-2 gap-4 sm:grid-cols-3 md:grid-cols-4"
            renderItem={(photo, index) => (
              <OwnerPhotoCard
                as="div"
                photo={photo}
                extra={
                  <div className="flex items-center gap-3">
                    <button type="button" onClick={() => void reorderGallery(nudge(ids, photo.id, -1))} disabled={index === 0} aria-label={`Move ${nameOf(photo)} earlier`} className={`${photoActionCls} disabled:opacity-40`}>
                      ← Earlier
                    </button>
                    <button type="button" onClick={() => void reorderGallery(nudge(ids, photo.id, 1))} disabled={index === gallery.length - 1} aria-label={`Move ${nameOf(photo)} later`} className={`${photoActionCls} disabled:opacity-40`}>
                      Later →
                    </button>
                  </div>
                }
              />
            )}
          />
        )}
      </section>
    </div>
  );
}

/**
 * Every photo spot on the listing, then the gallery, then other photos in review and not
 * approved (PLAN §13): each photo shows once. Used by /dashboard/photos and the wizard's
 * photos step, inside a PhotoSpotsProvider.
 */
export default function PhotoSpotsBoard({ headingLevel }: { headingLevel: 2 | 3 }) {
  const { spots, arrangement, loading, error, skipsReview } = usePhotoSpots();
  // A photo file dropped outside the drop areas stays on this page instead of replacing it.
  useIgnoreStrayFileDrops();
  const Heading = `h${headingLevel}` as const;
  const spotHeading = headingLevel === 2 ? 3 : 4;

  return (
    <div className="flex flex-col gap-8">
      {loading && !arrangement && <p className="font-body text-[14px] text-[#596155]">Loading your photos…</p>}
      {error && (
        <p role="alert" className="font-body text-[14px] text-red-700">
          {error}
        </p>
      )}

      {arrangement && (
        <>
          <section aria-labelledby="photo-spots" className="flex flex-col gap-3">
            <Heading id="photo-spots" className="font-display text-[18px] font-bold text-[#423926]">
              Photo spots
            </Heading>
            <p className="-mt-2 font-body text-[13px] text-[#596155]">
              {skipsReview
                ? "Choose where each photo goes. New photos go on your listing straight away, and you can move them at any time."
                : "Choose where each photo goes. New photos are reviewed first; approved ones move straight away."}
            </p>
            <div className="grid gap-4 md:grid-cols-2">
              {spots.map((spot) => (
                <PhotoSpot key={spotKey(spot)} spot={spot} headingLevel={spotHeading} />
              ))}
            </div>
          </section>

          <Gallery headingLevel={headingLevel} />

          <OwnerPhotoSection
            id="in-review"
            title="In review"
            description={PHOTO_REVIEW_HELP}
            photos={arrangement.inReview}
            headingLevel={headingLevel}
          />
          <OwnerPhotoSection
            id="not-approved"
            title="Not approved"
            description={`${notApprovedGroupHelp(arrangement.notApproved)} You can delete these, and upload a new photo whenever you're ready.`}
            photos={arrangement.notApproved}
            headingLevel={headingLevel}
          />
        </>
      )}
    </div>
  );
}
