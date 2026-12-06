"use client";

import { getMyPhotos } from "@/lib/business-dashboard";
import type { Photo } from "@/lib/directory";
import { countPhotoStatuses, NOT_APPROVED_HELP, photoStatusLines } from "@/lib/listing/photos";
import { useApiResource } from "@/lib/useApiResource";

/** Clay's helper text for owners with photos in review (PLAN §10.3a). */
export const PHOTO_REVIEW_HELP =
  "Every photo is reviewed before it appears on your listing. We'll email you once it's done.";

/**
 * The owner's photos by status: "In review", "Approved", "Not approved". The dashboard
 * home and the wizard's photos step show it; uploading and the full list are on
 * /dashboard/photos. Reviewer notes are emailed to the owner, never shown here.
 */
export default function PhotoStatusSummary({ slug }: { slug: string }) {
  const { data, loading, error } = useApiResource<Photo[]>((t) => getMyPhotos(t, slug), [slug]);

  if (loading) return <p className="font-body text-[14px] text-[#596155]">Checking your photos…</p>;
  if (error) return <p className="font-body text-[14px] text-red-600">{error}</p>;

  const counts = countPhotoStatuses(data ?? []);
  const lines = photoStatusLines(counts);
  if (lines.length === 0) return <p className="font-body text-[15px] text-[#423926]">No photos yet</p>;

  return (
    <div className="flex flex-col gap-2">
      <dl className="flex flex-wrap gap-x-6 gap-y-1">
        {lines.map(([label, count]) => (
          <div key={label} className="flex items-baseline gap-2">
            <dt className="font-body text-[13px] text-[#596155]">{label}</dt>
            <dd className="font-display font-bold text-[16px] text-[#423926]">{count}</dd>
          </div>
        ))}
      </dl>
      {counts.pending > 0 && <p className="font-body text-[13px] text-[#596155]">{PHOTO_REVIEW_HELP}</p>}
      {counts.rejected > 0 && <p className="font-body text-[13px] text-[#596155]">{NOT_APPROVED_HELP}</p>}
    </div>
  );
}
