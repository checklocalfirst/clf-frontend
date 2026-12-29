"use client";

import { OWN_PHOTOS_LIVE_HELP, PHOTO_REVIEW_HELP } from "@/lib/photos/model";
import PhotoSpotsBoard from "./PhotoSpotsBoard";
import PhotoSpotsProvider, { useOwnPhotosSkipReview } from "./PhotoSpotsProvider";
import PhotoGuide from "./PhotoGuide";

/**
 * The owner's photo page (/dashboard/photos), arranged as the listing's photo spots (PLAN
 * §13): the main photo, the owner portrait, the timeline milestones on Premium, then the
 * gallery. New photos go to review (or straight on, for an admin's own business); approved
 * ones can be moved between spots. Copy follows PLAN §10.3a: never name a person, never
 * promise a time.
 */
export default function OwnerPhotosManager({ slug, premium }: { slug: string; premium: boolean }) {
  const skipsReview = useOwnPhotosSkipReview();
  return (
    <div className="flex flex-col gap-8">
      <div>
        <h2 className="font-display text-[24px] font-bold text-[#423926]">Photos</h2>
        <p className="mt-1 font-body text-[14px] text-[#596155]">{skipsReview ? OWN_PHOTOS_LIVE_HELP : PHOTO_REVIEW_HELP}</p>
      </div>

      <PhotoGuide headingLevel={3} />

      <PhotoSpotsProvider slug={slug} premium={premium}>
        <PhotoSpotsBoard headingLevel={3} />
      </PhotoSpotsProvider>
    </div>
  );
}
