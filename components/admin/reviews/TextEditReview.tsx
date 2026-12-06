"use client";

import FormField from "@/components/FormField";
import { ADMIN_FIELD_LABELS, type SuggestedEdit } from "@/lib/admin/reviews";
import TimeAgo from "../TimeAgo";
import DiffText from "./DiffText";
import type { TextDraft } from "./drafts";

const DECISIONS: { value: NonNullable<TextDraft["action"]>; label: string; on: string }[] = [
  { value: "publish", label: "Publish", on: "border-[#2c4a34] bg-[#2c4a34] text-white" },
  { value: "dismiss", label: "Dismiss", on: "border-red-700 bg-red-700 text-white" },
];

/** No more than the API allows per field (lib/listing/textReview.ts there). */
const MAX_LENGTH: Partial<Record<SuggestedEdit["field"], number>> = {
  name: 100,
  about_owner: 3000,
  timeline_description_1: 2000,
  timeline_description_2: 2000,
  timeline_description_3: 2000,
};

export const newTextDraft = (edit: SuggestedEdit): TextDraft => ({ action: null, value: edit.owner_value, note: "" });

/**
 * One suggested edit: what the owner changed against the live text, a box to polish it
 * (starting with the owner's words), a preview of what publishing would change, and
 * Publish or Dismiss with a reason. The owner's own words are kept either way.
 */
export default function TextEditReview({
  edit,
  draft,
  onChange,
  valueField,
  noteField,
  failure,
  disabled,
}: {
  edit: SuggestedEdit;
  draft: TextDraft;
  onChange: (draft: TextDraft) => void;
  valueField: { id: string; error?: string };
  noteField: { id: string; error?: string };
  failure: string | null;
  disabled: boolean;
}) {
  const label = ADMIN_FIELD_LABELS[edit.field];
  const live = edit.live_value ?? "";
  const polished = draft.value.trim() !== edit.owner_value.trim();
  const radioName = `text-decision-${edit.id}`;

  return (
    <li
      aria-label={`Suggested edit: ${label}`}
      className={`flex flex-col gap-3 rounded-[12px] border bg-white p-4 ${
        draft.action === "publish" ? "border-[#2c4a34]" : draft.action === "dismiss" ? "border-red-300" : "border-[#dbe0d9]"
      }`}
    >
      <div className="flex flex-wrap items-baseline gap-x-3 gap-y-1">
        <h5 className="font-display text-[15px] font-bold text-[#423926]">{label}</h5>
        <span className="rounded-full bg-[#faf6e9] px-2 py-[2px] font-body text-[11px] font-semibold uppercase text-[#596155]">
          {edit.kind === "new" ? "New text" : "Change"}
        </span>
        <span className="font-body text-[12px] text-[#596155]">
          Suggested <TimeAgo iso={edit.submitted_at} fallback="at an unknown time" />
        </span>
      </div>

      {edit.admin_changed_live_at && (
        <p className="rounded-[8px] border border-amber-200 bg-amber-50 px-3 py-2 font-body text-[13px] text-amber-900">
          Live text was changed by an admin after this was suggested.
        </p>
      )}

      <div className="flex flex-col gap-1">
        <h6 className="font-body text-[12px] font-semibold uppercase tracking-wide text-[#596155]">The owner&apos;s edit</h6>
        <DiffText before={live} after={edit.owner_value} />
      </div>

      <fieldset disabled={disabled} className="flex flex-col gap-3">
        <legend className="sr-only">Decision for {label}</legend>
        <FormField
          as="textarea"
          label="Text to publish"
          id={valueField.id}
          error={valueField.error}
          hint={polished ? "Polished. The owner's own words are kept with the edit." : "The owner's words. Polish them here if they need it."}
          rows={Math.min(10, Math.max(3, Math.ceil(draft.value.length / 90)))}
          maxLength={MAX_LENGTH[edit.field]}
          value={draft.value}
          onChange={(e) => onChange({ ...draft, value: e.target.value })}
        />
        {polished && (
          <button
            type="button"
            onClick={() => onChange({ ...draft, value: edit.owner_value })}
            className="self-start font-display text-[11px] font-bold uppercase text-[#596155] hover:text-[#253022] cursor-pointer"
          >
            Use the owner&apos;s words
          </button>
        )}

        <div className="flex flex-col gap-1 rounded-[8px] bg-[#faf8f5] p-3">
          <h6 className="font-body text-[12px] font-semibold uppercase tracking-wide text-[#596155]">
            Preview: what publishing changes on the listing
          </h6>
          <DiffText before={live} after={draft.value} empty="The field would be empty." />
        </div>

        <div className="flex gap-2">
          {DECISIONS.map(({ value, label: text, on }) => (
            <label
              key={value}
              className={`flex-1 rounded-[8px] border px-3 py-2 text-center font-display text-[12px] font-bold uppercase transition-colors cursor-pointer has-[:focus-visible]:ring-2 has-[:focus-visible]:ring-[#2c4a34] has-[:focus-visible]:ring-offset-1 ${
                draft.action === value ? on : "border-[#dbe0d9] text-[#423926] hover:border-[#b7a78c]"
              }`}
            >
              <input
                type="radio"
                name={radioName}
                value={value}
                checked={draft.action === value}
                onChange={() => onChange({ ...draft, action: value })}
                className="sr-only"
              />
              {text}
            </label>
          ))}
        </div>

        {draft.action === "dismiss" && (
          <FormField
            as="textarea"
            label="Reason for the owner (required)"
            id={noteField.id}
            error={noteField.error}
            hint="Emailed to the owner and shown next to the field. The live text stays as it is."
            maxLength={1000}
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
      {draft.action && (
        <button
          type="button"
          onClick={() => onChange({ ...draft, action: null })}
          disabled={disabled}
          className="self-start font-display text-[11px] font-bold uppercase text-[#596155] hover:text-[#253022] cursor-pointer disabled:opacity-60"
        >
          Clear decision
        </button>
      )}
    </li>
  );
}
