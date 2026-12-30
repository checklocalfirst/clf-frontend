"use client";

import Link from "next/link";
import FormField from "@/components/FormField";
import type { ReviewBusiness, WaitingListing } from "@/lib/admin/reviews";
import TimeAgo from "../TimeAgo";
import { choiceButton, confirmButton, linkButton } from "./buttons";
import type { ListingDraft } from "./drafts";

/**
 * A new listing the owner submitted. Approve opens the email the owner will get, to read and
 * add to; Needs changes asks for a note first. Sent back, the listing stays private and the owner submits it again.
 */
export default function ListingDecision({
  business,
  listing,
  draft,
  onDraft,
  onCommit,
  noteId,
  error,
  notice = null,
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
  /** Shown above the decision, e.g. that the listing changed after it was decided. */
  notice?: string | null;
  disabled: boolean;
}) {
  const missing = listing.completeness?.items.filter((item) => !item.done) ?? [];
  const note = draft?.note ?? "";
  // A decision is always about the listing as this page shows it now.
  const base_version = listing.text_version;
  const message = draft?.message ?? listing.approval_message;
  const live = listing.billing_status !== "awaiting_payment";

  function approve() {
    // An API that doesn't send the email's words yet: it writes them itself, as before.
    if (!listing.approval_message) onCommit({ decision: "approve", note, message: null, base_version });
    else onDraft({ decision: "approve", note, message, base_version });
  }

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
      {notice && (
        <p role="status" className="rounded-[8px] border border-amber-300 bg-amber-50 px-3 py-2 font-body text-[13px] font-semibold text-amber-900">
          {notice}
        </p>
      )}
      {listing.billing_status === "awaiting_payment" && (
        <p className="font-body text-[13px] text-amber-900">Not paid yet: approved, it goes live once payment goes through.</p>
      )}

      <fieldset disabled={disabled} className="flex flex-col gap-3">
        <legend className="sr-only">Decision for the {business.name} listing</legend>
        <div className="flex gap-2 sm:max-w-[420px]">
          <button
            type="button"
            aria-pressed={draft?.decision === "approve"}
            className={choiceButton(draft?.decision === "approve", "approve")}
            onClick={approve}
          >
            Approve
          </button>
          <button
            type="button"
            aria-pressed={draft?.decision === "needs_changes"}
            className={choiceButton(draft?.decision === "needs_changes", "changes")}
            onClick={() => onDraft({ decision: "needs_changes", note, message, base_version })}
          >
            Needs changes
          </button>
        </div>
        {draft?.decision === "approve" && (
          <div className="flex flex-col gap-3 rounded-[10px] border border-[#dbe0d9] bg-[#fffdf8] p-4">
            <div className="flex flex-col gap-1">
              <p className="font-display text-[15px] font-bold text-[#423926]">Look over the email before it goes out</p>
              <p className="font-body text-[13px] text-[#596155]">
                Change anything you like. This is the place to ask for a different photo or anything we still need to know.
              </p>
            </div>
            <p className="font-body text-[13px] text-[#423926]">
              <strong className="font-semibold">Subject:</strong>{" "}
              {live ? `${business.name} is live on Check Local First!` : `Your Check Local First listing for ${business.name} is approved`}
            </p>
            <p className="font-body text-[14px] text-[#423926]">Hi (their first name),</p>
            <FormField
              as="textarea"
              label="Email to the owner"
              id={noteId}
              error={error ?? undefined}
              hint={`${live ? "Links to their listing and their dashboard are" : "A link to their dashboard is"} added at the end. Photos or edits you decide at the same time are listed there too.`}
              rows={12}
              maxLength={5000}
              value={message}
              onChange={(e) => onDraft({ ...draft, message: e.target.value })}
            />
            <div className="flex flex-wrap items-center gap-4">
              <button type="button" className={confirmButton} onClick={() => onCommit({ ...draft, base_version })}>
                Approve with this email
              </button>
              <button type="button" className={linkButton} onClick={() => onDraft(null)}>
                Cancel
              </button>
            </div>
          </div>
        )}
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
              <button type="button" className={confirmButton} onClick={() => onCommit({ ...draft, base_version })}>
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
