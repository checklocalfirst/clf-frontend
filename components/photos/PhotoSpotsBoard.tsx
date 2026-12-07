"use client";

import { galleryEmptyMessage, GALLERY_SPOT, notApprovedGroupHelp, PHOTO_REVIEW_HELP, spotHelp, spotKey } from "@/lib/photos/model";
import { usePhotoDrop } from "@/lib/photos/usePhotoDrop";
import { OwnerPhotoSection } from "./OwnerPhotoCards";
import OwnerPhotoUploader from "./OwnerPhotoUploader";
import PhotoSpot from "./PhotoSpot";
import { usePhotoSpots } from "./PhotoSpotsProvider";

/** The gallery: drop approved photos here to take them out of a spot, or add new ones. */
function Gallery({ headingLevel }: { headingLevel: 2 | 3 }) {
  const { arrangement, photos, move, focusTarget } = usePhotoSpots();
  const { dragging, dropProps } = usePhotoDrop({
    onPhoto: (id) => {
      const photo = photos?.find((p) => p.id === id && p.status === "approved" && p.placement !== "gallery");
      if (photo) void move(photo, GALLERY_SPOT);
    },
  });
  if (!arrangement) return null;

  return (
    <div
      ref={focusTarget(GALLERY_SPOT)}
      tabIndex={-1}
      data-spot={spotKey(GALLERY_SPOT)}
      {...dropProps}
      className={`rounded-[12px] transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-[#2c4a34] ${dragging ? "bg-[#f0f5ee] outline-2 outline-dashed outline-[#2c4a34]" : ""}`}
    >
      <OwnerPhotoSection
        id="gallery"
        title="Gallery"
        description={spotHelp(GALLERY_SPOT)}
        photos={arrangement.gallery}
        headingLevel={headingLevel}
        empty={galleryEmptyMessage(arrangement.inReview.length)}
      >
        <OwnerPhotoUploader />
      </OwnerPhotoSection>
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
