import Link from "next/link";
import { historyLabel, historyOf, ownersVersion, waitingEdit, type AdminTextEdit } from "@/lib/admin/textHistory";
import type { ReviewedField } from "@/lib/listing/textReview";
import { reviewsHref } from "@/lib/admin/reviews";

/**
 * Under a reviewed field on /admin/businesses/[id] (PLAN §11): an owner edit waiting for
 * review, the owner's own version when it differs from what's live, and the latest
 * history. Saving a change here publishes it at once and is recorded as "by admin".
 */
export default function ReviewedFieldHistory({
  field,
  edits,
  live,
}: {
  field: ReviewedField;
  edits: readonly AdminTextEdit[];
  live: string | null;
}) {
  const history = historyOf(edits, field);
  if (history.length === 0) return null;
  const waiting = waitingEdit(edits, field);
  const owners = ownersVersion(edits, field);
  const showOwners = owners !== null && owners.trim() !== (live ?? "").trim();

  return (
    <div className="-mt-2 flex flex-col gap-2 rounded-[8px] bg-[#faf8f5] px-3 py-2 font-body text-[12px] text-[#596155]">
      {waiting && (
        <p className="text-amber-900">
          An owner edit for this field is waiting →{" "}
          <Link href={reviewsHref("text")} className="font-semibold underline">
            Review
          </Link>
        </p>
      )}
      {showOwners && (
        <details>
          <summary className="cursor-pointer font-semibold text-[#423926]">Owner&apos;s version</summary>
          <p className="mt-1 whitespace-pre-line text-[13px] text-[#423926]">{owners}</p>
        </details>
      )}
      <ul aria-label="History" className="flex flex-col gap-[2px]">
        {history.map((edit) => (
          <li key={edit.id}>{historyLabel(edit)}</li>
        ))}
      </ul>
    </div>
  );
}
