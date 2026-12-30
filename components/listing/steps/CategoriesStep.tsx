"use client";

import { useState } from "react";
import ErrorSummary from "@/components/ErrorSummary";
import { ApiError } from "@/lib/api";
import { getMyCategories } from "@/lib/business-dashboard";
import { getCategories, type Category } from "@/lib/directory";
import { updateListingCategories } from "@/lib/listing/owner";
import { isBuilding } from "@/lib/listing/steps";
import { useApiResource } from "@/lib/useApiResource";
import { useFormSubmit } from "@/lib/useFormSubmit";
import CategoryPicker, { categoryLimit, type CategoryChoice } from "../CategoryPicker";
import StepActions from "../ui/StepActions";
import { useWizard } from "../wizard/WizardContext";

const FIELDS = {
  category_ids: { label: "Categories", id: "categories_category_ids" },
  primary_category_id: { label: "Shown on your listing card", id: "categories_primary_category_id" },
};

/**
 * At least one category (a listing can't be approved without one), up to three; an older
 * listing with more may keep them, swap or drop some, but not add more (categoryLimit).
 */
export default function CategoriesStep() {
  const { listing, token, backHref, finish } = useWizard();
  const all = useApiResource<Category[]>(() => getCategories());
  const mine = useApiResource<Category[]>((t) => getMyCategories(t, listing.slug), [listing.slug]);
  const [choice, setChoice] = useState<CategoryChoice | null>(null);
  const form = useFormSubmit({ fields: FIELDS });

  // Start from the saved categories once they arrive (derived during render, not in an effect).
  if (choice === null && mine.data) {
    const ids = mine.data.map((c) => c.id);
    const primary = listing.primary_category_id;
    setChoice({ ids, primaryId: primary !== null && ids.includes(primary) ? primary : ids[0] ?? null });
  }

  const submit = form.handleSubmit(async () => {
    if (!choice || choice.ids.length === 0 || choice.primaryId === null) {
      throw ApiError.validation({ category_ids: "Choose at least one category." });
    }
    await updateListingCategories(token, listing.slug, {
      category_ids: choice.ids,
      primary_category_id: choice.primaryId,
    });
    await finish();
  });

  const loadError = all.error ?? mine.error;

  return (
    <form onSubmit={submit} className="flex flex-col gap-5" noValidate>
      <ErrorSummary {...form.summary} />
      {loadError && <p className="font-body text-[14px] text-red-600">{loadError}</p>}
      {choice && all.data ? (
        <CategoryPicker
          idPrefix="categories_"
          categories={all.data}
          value={choice}
          onChange={setChoice}
          error={form.errors.fields.category_ids}
          onInput={() => form.clearFieldError("category_ids")}
          limit={categoryLimit(mine.data?.length ?? 0)}
          // New owners: the first pick is the one on the card. Later it can be changed.
          choosePrimary={!isBuilding(listing)}
        />
      ) : (
        !loadError && <p className="font-body text-[14px] text-[#596155]">Loading categories…</p>
      )}
      <StepActions
        label="Continue"
        busy={form.submitting}
        disabled={!choice || choice.ids.length === 0}
        backHref={backHref}
      />
    </form>
  );
}
