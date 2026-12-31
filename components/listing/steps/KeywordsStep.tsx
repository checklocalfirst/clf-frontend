"use client";

import Link from "next/link";
import { useState } from "react";
import ErrorSummary from "@/components/ErrorSummary";
import { createServices, getMyCategories } from "@/lib/business-dashboard";
import type { Category } from "@/lib/directory";
import { allBrands, EMPTY_BRANDS } from "@/lib/listing/brandList";
import { stepHref } from "@/lib/listing/steps";
import { useApiResource } from "@/lib/useApiResource";
import { useFormSubmit } from "@/lib/useFormSubmit";
import BrandList from "../BrandList";
import KeywordsEditor from "../KeywordsEditor";
import Notice from "../ui/Notice";
import StepActions from "../ui/StepActions";
import { useWizard } from "../wizard/WizardContext";

/** Keywords save as they're added or removed; a brand list saves with Continue. */
export default function KeywordsStep() {
  const { listing, token, nextHref, backHref, finish } = useWizard();
  // Older listings may have categories but no primary one yet: use their first category.
  const mine = useApiResource<Category[]>((t) => getMyCategories(t, listing.slug), [listing.slug]);
  const categoryId = listing.primary_category_id ?? mine.data?.[0]?.id ?? null;
  const [brands, setBrands] = useState(EMPTY_BRANDS);
  const brandsToSave = allBrands(brands);
  const form = useFormSubmit();

  async function save() {
    if (brandsToSave.length > 0 && categoryId !== null) await createServices(token, listing.slug, { names: brandsToSave, category_id: categoryId });
    await finish();
  }

  return (
    <form onSubmit={form.handleSubmit(save)} className="flex flex-col gap-5" noValidate>
      <ErrorSummary {...form.summary} />
      {!mine.loading && categoryId === null && (
        <Notice>
          Choose a category first, so we know where your keywords belong.{" "}
          <Link href={stepHref("categories")} className="underline font-semibold">
            Choose categories
          </Link>
        </Notice>
      )}
      <KeywordsEditor token={token} slug={listing.slug} categoryId={categoryId} />
      {categoryId !== null && <BrandList value={brands} onChange={setBrands} />}
      <StepActions label={brandsToSave.length > 0 ? "Save my list" : "Continue"} busy={form.submitting} secondary={{ label: "Skip for now", href: nextHref }} backHref={backHref} />
    </form>
  );
}
