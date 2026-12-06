"use client";

import Link from "next/link";
import FormField from "@/components/FormField";
import type { ReviewBusiness, WaitingListing } from "@/lib/admin/reviews";
import TimeAgo from "../TimeAgo";
import { choiceButton, confirmButton, linkButton } from "./buttons";
import type { ListingDraft } from "./drafts";

/**
 * A new listing the owner submitted. Approve moves it to Ready at once; Needs changes asks
 * for a note first. Sent back, the listing stays private and the owner submits it again.
 */
export default function ListingDecision({
  business,
  listing,
  draft,
  onDraft,
  onCommit,
  noteId,
  error,
  disabled,
}: {
  business: ReviewBusiness;
  listing: WaitingListing;
  draft: ListingDraft | null;
  /** A change that isn't a finished decision yet (typing the note). */
  onDraft: (draft: ListingDraft | null) => void;
  /** A finished decision: the page checks it and moves it to Ready. */
  onCommit: (draft: ListingDraft) => void;
  noteId: string;
  /** Why the decision can't go to Ready yet. */
  error: string | null;
  disabled: boolean;
}) {
  const missing = listing.completeness?.items.filter((item) => !item.done) ?? [];
  const note = draft?.note ?? "";

  return (
    <div
      className={`flex flex-col gap-3 rounded-[12px] border bg-white p-4 ${
        draft?.decision === "needs_changes" ? "border-amber-400" : "border-[#dbe0d9]"
      }`}
    >
      <div className="flex flex-wrap items-baseline gap-x-4 gap-y-1 font-body text-[13px] text-[#596155]">
        <span>
          Submitted <TimeAgo iso={listing.submitted_at} fallback="at an unknown time" />
        </span>
        {listing.completeness && (
          <span>
            {listing.completeness.percent}% complete
            {missing.length > 0 && <> · missing {missing.map((item) => item.label).join(", ")}</>}
          </span>
        )}
        <Link href={`/admin/businesses/${business.id}`} className="font-semibold text-[#2c4a34] underline">
          Check the full listing<span className="sr-only"> for {business.name}</span>
        </Link>
      </div>
      {listing.billing_status === "awaiting_payment" && (
        <p className="font-body text-[13px] text-amber-900">Not paid yet: approved, it goes live once payment goes through.</p>
      )}

      <fieldset disabled={disabled} className="flex flex-col gap-3">
        <legend className="sr-only">Decision for the {business.name} listing</legend>
        <div className="flex gap-2 sm:max-w-[420px]">
          <button type="button" className={choiceButton(false, "approve")} onClick={() => onCommit({ decision: "approve", note })}>
            Approve
          </button>
          <button
            type="button"
            aria-pressed={draft?.decision === "needs_changes"}
            className={choiceButton(draft?.decision === "needs_changes", "changes")}
            onClick={() => onDraft({ decision: "needs_changes", note })}
          >
            Needs changes
          </button>
        </div>
        {draft?.decision === "needs_changes" && (
          <>
            <FormField
              as="textarea"
              label="What should the owner change? (required)"
              id={noteId}
              error={error ?? undefined}
              hint="Emailed to the owner. The listing stays private until they submit it again."
              maxLength={2000}
              value={note}
              onChange={(e) => onDraft({ ...draft, note: e.target.value })}
            />
            <div className="flex flex-wrap items-center gap-4">
              <button type="button" className={confirmButton} onClick={() => onCommit(draft)}>
                Send back with this note
              </button>
              <button type="button" className={linkButton} onClick={() => onDraft(null)}>
                Cancel
              </button>
            </div>
          </>
        )}
      </fieldset>
    </div>
  );
}
