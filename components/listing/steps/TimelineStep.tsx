"use client";

import Link from "next/link";
import { useState } from "react";
import ErrorSummary from "@/components/ErrorSummary";
import FormField from "@/components/FormField";
import PremiumUpsell from "@/components/dashboard/PremiumUpsell";
import PhotoSpot from "@/components/photos/PhotoSpot";
import { ApiError } from "@/lib/api";
import { updateListing, type ListingPatch } from "@/lib/listing/owner";
import { milestoneSpot } from "@/lib/photos/model";
import { useFormSubmit } from "@/lib/useFormSubmit";
import TextReviewNotice from "../TextReviewNotice";
import StepActions, { primaryButtonCls } from "../ui/StepActions";
import { useWizard } from "../wizard/WizardContext";
import { useTextReview } from "./useTextReview";

const SLOTS = [1, 2, 3] as const;
type Slot = (typeof SLOTS)[number];
type Milestone = { year: string; description: string };

const FIELDS = Object.fromEntries(
  SLOTS.flatMap((n) => [
    [`timeline_year_${n}`, { label: `Milestone ${n} year`, id: `timeline_year_${n}` }],
    [`timeline_description_${n}`, { label: `Milestone ${n}`, id: `timeline_description_${n}` }],
  ])
);

/** Checks the three milestones and builds the Premium-only part of the update. */
export function timelinePatch(milestones: Record<Slot, Milestone>): { patch: ListingPatch; fields: Record<string, string> } {
  const patch: ListingPatch = {};
  const fields: Record<string, string> = {};
  for (const n of SLOTS) {
    const year = milestones[n].year.trim();
    const description = milestones[n].description.trim();
    if (year && !/^\d{4}$/.test(year)) fields[`timeline_year_${n}`] = "Enter a year, like 2019.";
    else if (description && !year) fields[`timeline_year_${n}`] = "Add the year this happened.";
    if (year && !description) fields[`timeline_description_${n}`] = "Add what happened that year.";
    patch[`timeline_year_${n}` as const] = year ? Number(year) : null;
    patch[`timeline_description_${n}` as const] = description || null;
  }
  return { patch, fields };
}

/** "Your story in three moments": Premium listings only. */
export default function TimelineStep() {
  const { listing, token, nextHref, backHref, finish } = useWizard();
  // The milestone text is reviewed once the listing has been live (PLAN §11); years aren't.
  const reviews: Record<Slot, ReturnType<typeof useTextReview>> = {
    1: useTextReview("timeline_description_1"),
    2: useTextReview("timeline_description_2"),
    3: useTextReview("timeline_description_3"),
  };
  // String(): the API may send a year as a number.
  const [milestones, setMilestones] = useState<Record<Slot, Milestone>>(() => ({
    1: { year: String(listing.timeline_year_1 ?? ""), description: reviews[1].initial },
    2: { year: String(listing.timeline_year_2 ?? ""), description: reviews[2].initial },
    3: { year: String(listing.timeline_year_3 ?? ""), description: reviews[3].initial },
  }));
  const form = useFormSubmit({ fields: FIELDS });

  if (listing.business_tier !== "premium") {
    // Reached by a direct link: the step isn't part of a Basic listing's flow.
    return (
      <div className="flex flex-col gap-5">
        <PremiumUpsell message="The timeline is part of Premium: tell your story in three moments on your listing." />
        <Link href={nextHref} className={primaryButtonCls}>
          Continue
        </Link>
      </div>
    );
  }

  const submit = form.handleSubmit(async () => {
    const { patch, fields } = timelinePatch(milestones);
    if (Object.keys(fields).length > 0) throw ApiError.validation(fields);
    // A milestone typed back to its live text withdraws the edit in review instead.
    for (const n of SLOTS) {
      if (!reviews[n].withdrawsOnSave(milestones[n].description)) continue;
      await reviews[n].withdrawFor(milestones[n].description);
      delete patch[`timeline_description_${n}`];
    }
    await updateListing(token, listing.slug, patch);
    await finish();
  });

  const set = (n: Slot, key: keyof Milestone, value: string) =>
    setMilestones((m) => ({ ...m, [n]: { ...m[n], [key]: value } }));

  return (
    <form onSubmit={submit} className="flex flex-col gap-5" noValidate>
      <ErrorSummary {...form.summary} />
      {SLOTS.map((n) => (
        <fieldset key={n} className="grid grid-cols-[96px_1fr] gap-3 items-start">
          <legend className="sr-only">Milestone {n}</legend>
          {reviews[n].edit && (
            <div className="col-span-2">
              <TextReviewNotice
                edit={reviews[n].edit}
                live={reviews[n].live}
                onWithdraw={async () => {
                  await reviews[n].withdraw();
                  set(n, "description", reviews[n].live ?? "");
                }}
              />
            </div>
          )}
          <FormField
            label="Year"
            {...form.field(`timeline_year_${n}`)}
            inputMode="numeric"
            maxLength={4}
            placeholder="Year"
            value={milestones[n].year}
            onChange={(e) => set(n, "year", e.target.value)}
          />
          <FormField
            label="What happened"
            {...form.field(`timeline_description_${n}`)}
            maxLength={2000}
            placeholder={n === 1 ? "e.g. Started selling at the Saturday market" : "What happened"}
            value={milestones[n].description}
            onChange={(e) => set(n, "description", e.target.value)}
          />
          <PhotoSpot spot={milestoneSpot(n)} headingLevel={2} className="col-span-2" />
        </fieldset>
      ))}
      <StepActions
        label="Continue"
        busy={form.submitting}
        secondary={{ label: "Skip for now", href: nextHref }}
        backHref={backHref}
      />
    </form>
  );
}
