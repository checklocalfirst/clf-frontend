"use client";

import { listPhotoQueue, type QueuedPhoto } from "@/lib/admin/photos";
import { useApiResource } from "@/lib/useApiResource";
import PhotoReviewQueue from "./PhotoReviewQueue";

/** /admin/photos: every owner photo waiting for review, across all businesses. */
export default function PhotoReviewPage() {
  const { data: queue, loading, error, setData, refetch } = useApiResource<QueuedPhoto[]>(listPhotoQueue);

  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-col gap-1">
        <h2 className="font-display text-[24px] font-bold text-[#423926]">Photo review</h2>
        <p className="font-body text-[14px] text-[#596155]">
          Owners&apos; photos stay private until approved. Approve with a placement, or decline with a note for the
          owner. Decisions are saved together, and each owner gets one email listing them.
        </p>
      </div>

      {loading && !queue && <p className="font-body text-[14px] text-[#596155]">Loading photos…</p>}
      {error && (
        <div role="alert" className="flex flex-wrap items-center gap-3 font-body text-[14px] text-red-700">
          <span>{error}</span>
          <button type="button" onClick={refetch} className="underline cursor-pointer">
            Try again
          </button>
        </div>
      )}
      {queue && (
        <PhotoReviewQueue
          photos={queue}
          onReviewed={(ids) => setData((prev) => prev?.filter((p) => !ids.includes(p.id)) ?? null)}
          emptyMessage="All caught up: no photos are waiting for review."
        />
      )}
    </div>
  );
}
