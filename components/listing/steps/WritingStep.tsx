"use client";

import { useMemo, useState } from "react";
import ErrorSummary from "@/components/ErrorSummary";
import FormField from "@/components/FormField";
import { emptyToNull } from "@/lib/normalize";
import { updateListing, type ListingPatch } from "@/lib/listing/owner";
import { AUTOSAVE_TEXT, restoreAutosaveDraft, useAutosave, type AutosaveOptions } from "@/lib/listing/useAutosave";
import { useFormSubmit } from "@/lib/useFormSubmit";
import TextReviewNotice from "../TextReviewNotice";
import StepActions from "../ui/StepActions";
import { useWizard } from "../wizard/WizardContext";
import { useTextReview } from "./useTextReview";

/**
 * A step that asks for one piece of writing: "About your business" (description) and
 * "Meet the owner" (about_owner). The answer saves as the owner types, and again on
 * Continue. There's no hard length limit beyond the API's; our team polishes the wording.
 * Once the listing has been live, a change waits for review (PLAN §11) and the box starts
 * from the owner's edit in review. After a reload that beat the last autosave to the
 * server, the box starts from the text this tab kept, and saves it again.
 */
export default function WritingStep({
  name,
  label,
  placeholder,
  maxLength,
  minLength,
  rows = 7,
}: {
  name: "description" | "about_owner";
  label: string;
  placeholder: string;
  maxLength?: number;
  /** Shown as a gentle "n to go" hint, never a block: the step can always be skipped. */
  minLength?: number;
  rows?: number;
}) {
  const { listing, token, nextHref, backHref, finish } = useWizard();
  const review = useTextReview(name);
  const draftKey = `listing:${listing.slug}:${name}`;
  // Steps only render in the browser (they need the session), so storage is there.
  const [text, setText] = useState(() => restoreAutosaveDraft(draftKey, review.initial));
  const fields = useMemo(() => ({ [name]: { label, id: `listing_${name}` } }), [name, label]);
  const form = useFormSubmit({ fields });

  // Only this step's field is sent; blank clears it. Typing the live text back over an
  // edit in review withdraws the edit instead.
  const save = async (value: string, options?: AutosaveOptions) => {
    if (review.withdrawsOnSave(value)) return review.withdrawFor(value);
    const patch: ListingPatch =
      name === "description" ? { description: emptyToNull(value) } : { about_owner: emptyToNull(value) };
    return updateListing(token, listing.slug, patch, options);
  };
  const autosave = useAutosave(
    text,
    async (value, options) => {
      await save(value, options);
      // The page is going away: nothing left to refresh.
      if (!options.keepalive) await review.refreshIfReviewed();
    },
    { draftKey, savedValue: review.initial }
  );

  async function withdraw() {
    await autosave.settle();
    await review.withdraw();
    const live = review.live ?? "";
    autosave.markSaved(live);
    setText(live);
  }

  const submit = form.handleSubmit(async () => {
    // Let a pending autosave finish first, so it can't land after this save.
    await autosave.settle();
    await save(text);
    autosave.markSaved(text);
    await finish();
  });

  const length = text.trim().length;
  const hint =
    minLength && length < minLength
      ? `A few more sentences help: ${minLength - length} more characters to go.`
      : undefined;

  return (
    <form onSubmit={submit} className="flex flex-col gap-5" noValidate>
      <ErrorSummary {...form.summary} />
      <TextReviewNotice edit={review.edit} live={review.live} onWithdraw={withdraw} />
      <FormField
        as="textarea"
        label="Your answer"
        {...form.field(name)}
        rows={rows}
        maxLength={maxLength}
        placeholder={placeholder}
        hint={hint}
        value={text}
        onChange={(e) => setText(e.target.value)}
      />
      <p aria-live="polite" className="font-body text-[12px] text-[#596155] min-h-[18px] -mt-3">
        {AUTOSAVE_TEXT[autosave.status]}
      </p>
      <StepActions
        label="Continue"
        busy={form.submitting}
        secondary={{ label: "Skip for now", href: nextHref }}
        backHref={backHref}
      />
    </form>
  );
}
