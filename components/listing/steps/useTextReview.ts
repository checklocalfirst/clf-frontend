"use client";

import { draftText, planTextSave, withdrawTextEdit, type ReviewedField } from "@/lib/listing/textReview";
import { useWizard } from "../wizard/WizardContext";

/**
 * One reviewed field in a wizard step (PLAN §11): where its box starts, how to save it,
 * and how to take back an edit that's in review.
 */
export function useTextReview(field: ReviewedField) {
  const { listing, token, refresh } = useWizard();
  const value = listing[field];
  const live = typeof value === "string" ? value : null;
  const edit = listing.text_edits[field];

  return {
    live,
    edit,
    /** The owner's edit in review, else the live text. */
    initial: draftText(live, edit),
    /** True when this save should leave the field out and withdraw the open edit instead. */
    withdrawsOnSave: (text: string) => planTextSave(text, live, edit).withdraw !== null,
    /** Withdraws the edit (if any) behind this save. */
    async withdrawFor(text: string) {
      const { withdraw } = planTextSave(text, live, edit);
      if (withdraw !== null) await withdrawTextEdit(token, listing.slug, withdraw);
    },
    /** "Withdraw my edit": the box goes back to the live text. */
    async withdraw() {
      if (edit) await withdrawTextEdit(token, listing.slug, edit.id);
      await refresh();
    },
    /** After an autosave on a reviewed listing, re-read it so "In review" shows. Best effort. */
    async refreshIfReviewed() {
      if (listing.text_review_required) await refresh().catch(() => undefined);
    },
  };
}
