"use client";

import { countByStatus, notApprovedGroupHelp, PHOTO_REVIEW_HELP, photoStatusLines, photoStatusOf, type OwnerPhoto } from "@/lib/photos/model";
import { listOwnerPhotos } from "@/lib/photos/ownerPhotos";
import { useApiResource } from "@/lib/useApiResource";

/**
 * The owner's photos by status: "In review", "Approved", "Not approved". The dashboard
 * home and the wizard's photos step show it; uploading and the full list are on
 * /dashboard/photos. Reviewer notes are emailed to the owner, never shown here.
 */
export default function PhotoStatusSummary({ slug }: { slug: string }) {
  const { data, loading, error } = useApiResource<OwnerPhoto[]>((t) => listOwnerPhotos(t, slug), [slug]);

  if (loading) return <p className="font-body text-[14px] text-[#596155]">Checking your photos…</p>;
  if (error) return <p className="font-body text-[14px] text-red-600">{error}</p>;

  const counts = countByStatus(data ?? []);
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
      {counts.rejected > 0 && (
        <p className="font-body text-[13px] text-[#596155]">
          {notApprovedGroupHelp((data ?? []).filter((photo) => photoStatusOf(photo) === "rejected"))}
        </p>
      )}
    </div>
  );
}
