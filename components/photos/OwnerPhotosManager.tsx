"use client";

import { PHOTO_REVIEW_HELP } from "@/lib/photos/model";
import PhotoSpotsBoard from "./PhotoSpotsBoard";
import PhotoSpotsProvider from "./PhotoSpotsProvider";
import PhotoTips from "./PhotoTips";

/**
 * The owner's photo page (/dashboard/photos), arranged as the listing's photo spots (PLAN
 * §13): the main photo, the owner portrait, the timeline milestones on Premium, then the
 * gallery. New photos go to review; approved ones can be moved between spots. Copy follows
 * PLAN §10.3a: never name a person, never promise a time.
 */
export default function OwnerPhotosManager({ slug, premium }: { slug: string; premium: boolean }) {
  return (
    <div className="flex flex-col gap-8">
      <div>
        <h2 className="font-display text-[24px] font-bold text-[#423926]">Photos</h2>
        <p className="mt-1 font-body text-[14px] text-[#596155]">{PHOTO_REVIEW_HELP}</p>
      </div>

      <PhotoSpotsProvider slug={slug} premium={premium}>
        <PhotoSpotsBoard headingLevel={3} />
      </PhotoSpotsProvider>

      <PhotoTips />
    </div>
  );
}
