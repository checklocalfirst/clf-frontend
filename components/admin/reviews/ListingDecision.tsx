"use client";

import Link from "next/link";
import FormField from "@/components/FormField";
import type { ReviewBusiness, WaitingListing } from "@/lib/admin/reviews";
import TimeAgo from "../TimeAgo";
import type { ListingDraft } from "./drafts";

const DECISIONS: { value: ListingDraft["decision"]; label: string; on: string }[] = [
  { value: "approve", label: "Approve", on: "border-[#2c4a34] bg-[#2c4a34] text-white" },
  { value: "needs_changes", label: "Needs changes", on: "border-amber-700 bg-amber-700 text-white" },
];

/**
 * A new listing the owner submitted: approve it (it goes live, with its words as written),
 * or send it back with a note. Sent back, it stays private; the owner edits and submits again.
 */
export default function ListingDecision({
  business,
  listing,
  draft,
  onChange,
  noteField,
  failure,
  disabled,
}: {
  business: ReviewBusiness;
  listing: WaitingListing;
  draft: ListingDraft | null;
  onChange: (draft: ListingDraft | null) => void;
  noteField: { id: string; error?: string };
  failure: string | null;
  disabled: boolean;
}) {
  const missing = listing.completeness?.items.filter((item) => !item.done) ?? [];
  const radioName = `listing-decision-${business.id}`;

  return (
    <div
      className={`flex flex-col gap-3 rounded-[12px] border bg-white p-4 ${
        draft?.decision === "approve" ? "border-[#2c4a34]" : draft?.decision === "needs_changes" ? "border-amber-400" : "border-[#dbe0d9]"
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
          {DECISIONS.map(({ value, label, on }) => (
            <label
              key={value}
              className={`flex-1 rounded-[8px] border px-3 py-2 text-center font-display text-[12px] font-bold uppercase transition-colors cursor-pointer has-[:focus-visible]:ring-2 has-[:focus-visible]:ring-[#2c4a34] has-[:focus-visible]:ring-offset-1 ${
                draft?.decision === value ? on : "border-[#dbe0d9] text-[#423926] hover:border-[#b7a78c]"
              }`}
            >
              <input
                type="radio"
                name={radioName}
                value={value}
                checked={draft?.decision === value}
                onChange={() => onChange({ decision: value, note: draft?.note ?? "" })}
                className="sr-only"
              />
              {label}
            </label>
          ))}
        </div>
        {draft?.decision === "needs_changes" && (
          <FormField
            as="textarea"
            label="What should the owner change? (required)"
            id={noteField.id}
            error={noteField.error}
            hint="Emailed to the owner. The listing stays private until they submit it again."
            maxLength={2000}
            value={draft.note}
            onChange={(e) => onChange({ ...draft, note: e.target.value })}
          />
        )}
      </fieldset>

      {failure && (
        <p role="alert" className="font-body text-[12px] text-red-700">
          Not saved: {failure}
        </p>
      )}
      {draft && (
        <button
          type="button"
          onClick={() => onChange(null)}
          disabled={disabled}
          className="self-start font-display text-[11px] font-bold uppercase text-[#596155] hover:text-[#253022] cursor-pointer disabled:opacity-60"
        >
          Clear decision
        </button>
      )}
    </div>
  );
}
