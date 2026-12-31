"use client";

import FormField from "@/components/FormField";
import { ADMIN_FIELD_LABELS, type SuggestedEdit } from "@/lib/admin/reviews";
import { useState } from "react";
import TimeAgo from "../TimeAgo";
import { choiceButton, confirmButton, linkButton } from "./buttons";
import AskClaude from "./AskClaude";
import DiffText from "./DiffText";
import type { TextDraft } from "./drafts";

/** No more than the API allows per field (lib/listing/textReview.ts there). */
const MAX_LENGTH: Partial<Record<SuggestedEdit["field"], number>> = {
  name: 100,
  about_owner: 3000,
  timeline_description_1: 2000,
  timeline_description_2: 2000,
  timeline_description_3: 2000,
};

/** A fresh draft answering the owner's words as the page shows them now. */
export const newTextDraft = (edit: SuggestedEdit): TextDraft => ({ action: null, value: edit.owner_value, note: "", base_submitted_at: edit.submitted_at });

/**
 * One suggested edit: what the owner changed against the live text, a box to polish it
 * (starting with the owner's words), a preview once polished, and Publish (straight to
 * Ready) or Dismiss with a reason. The owner's own words are kept either way.
 */
export default function TextEditReview({
  edit,
  draft,
  onDraft,
  onCommit,
  valueId,
  noteId,
  error,
  notice = null,
  disabled,
  canRewrite = false,
}: {
  edit: SuggestedEdit;
  draft: TextDraft;
  /** Shown above the decision, e.g. that the owner changed the text after the draft was started. */
  notice?: string | null;
  /** A change that isn't a finished decision yet (typing). */
  onDraft: (draft: TextDraft) => void;
  /** A finished decision: the page checks it and moves it to Ready. */
  onCommit: (draft: TextDraft) => void;
  valueId: string;
  noteId: string;
  /** Why the decision can't go to Ready yet. */
  error: string | null;
  disabled: boolean;
  /** Offer "Rewrite with Claude". */
  canRewrite?: boolean;
}) {
  // While Claude writes, the text and the decision wait, so a late answer can't replace newer work.
  const [writing, setWriting] = useState(false);
  const label = ADMIN_FIELD_LABELS[edit.field];
  const live = edit.live_value ?? "";
  const polished = draft.value.trim() !== edit.owner_value.trim();

  return (
    <li
      aria-label={`Suggested edit: ${label}`}
      className={`flex flex-col gap-3 rounded-[12px] border bg-white p-4 ${
        draft.action === "dismiss" ? "border-red-300" : "border-[#dbe0d9]"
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

      {notice && (
        <p role="status" className="rounded-[8px] border border-amber-300 bg-amber-50 px-3 py-2 font-body text-[13px] font-semibold text-amber-900">
          {notice}
        </p>
      )}

      {edit.admin_changed_live_at && (
        <p className="rounded-[8px] border border-amber-200 bg-amber-50 px-3 py-2 font-body text-[13px] text-amber-900">
          Live text was changed by an admin after this was suggested.
        </p>
      )}

      <div className="flex flex-col gap-1">
        <h6 className="font-body text-[12px] font-semibold uppercase tracking-wide text-[#596155]">The owner&apos;s edit</h6>
        <DiffText before={live} after={edit.owner_value} />
      </div>

      <fieldset disabled={disabled || writing} className="flex flex-col gap-3">
        <legend className="sr-only">Decision for {label}</legend>
        {canRewrite && edit.field !== "name" && (
          <AskClaude
            editId={edit.id}
            text={draft.value}
            onText={(value) => onDraft({ ...draft, action: null, value })}
            onWriting={setWriting}
          />
        )}

        <FormField
          as="textarea"
          label="Text to publish (click in the box to edit)"
          id={valueId}
          error={draft.action !== "dismiss" ? (error ?? undefined) : undefined}
          hint={polished ? "Polished. The owner's own words are kept with the edit." : "These are the owner's words. Click in the box and type to change them."}
          rows={Math.min(14, Math.max(3, Math.ceil(draft.value.length / 90) + draft.value.split("\n").length - 1))}
          maxLength={MAX_LENGTH[edit.field]}
          value={draft.value}
          onChange={(e) => onDraft({ ...draft, value: e.target.value })}
        />
        {polished && (
          <button
            type="button"
            onClick={() => onDraft({ ...draft, value: edit.owner_value })}
            className="self-start font-display text-[11px] font-bold uppercase text-[#596155] hover:text-[#253022] cursor-pointer"
          >
            Use the owner&apos;s words
          </button>
        )}

        {/* As written, publishing changes exactly the owner's edit above; once polished, show what it changes now. */}
        {polished && (
          <div className="flex flex-col gap-1 rounded-[8px] bg-[#faf8f5] p-3">
            <h6 className="font-body text-[12px] font-semibold uppercase tracking-wide text-[#596155]">
              Preview: what publishing changes on the listing
            </h6>
            <DiffText before={live} after={draft.value} empty="The field would be empty." />
          </div>
        )}

        <div className="flex gap-2">
          <button type="button" className={choiceButton(false, "approve")} onClick={() => onCommit({ ...draft, action: "publish" })}>
            {polished ? "Publish polished text" : "Publish"}
          </button>
          <button
            type="button"
            aria-pressed={draft.action === "dismiss"}
            className={choiceButton(draft.action === "dismiss", "reject")}
            onClick={() => onDraft({ ...draft, action: "dismiss" })}
          >
            Dismiss
          </button>
        </div>

        {draft.action === "dismiss" && (
          <>
            <FormField
              as="textarea"
              label="Reason for the owner (required)"
              id={noteId}
              error={error ?? undefined}
              hint="Emailed to the owner and shown next to the field. The live text stays as it is."
              maxLength={1000}
              value={draft.note}
              onChange={(e) => onDraft({ ...draft, note: e.target.value })}
            />
            <div className="flex flex-wrap items-center gap-4">
              <button type="button" className={confirmButton} onClick={() => onCommit(draft)}>
                Dismiss with this reason
              </button>
              <button type="button" className={linkButton} onClick={() => onDraft({ ...draft, action: null })}>
                Cancel
              </button>
            </div>
          </>
        )}
      </fieldset>
    </li>
  );
}
