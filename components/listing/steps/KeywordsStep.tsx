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

const LIST_WORDS = {
  title: "Already have a list? (optional)",
  detail: "Your products, services or brands all work. Add a CSV file or paste your list, and we'll take it from there.",
  button: "Add a list",
};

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
      <section aria-labelledby="keywords-how" className="flex flex-col gap-2 rounded-[12px] bg-[#f0f5ee] p-5 font-body text-[14px] text-[#423926]">
        <h2 id="keywords-how" className="font-display font-bold text-[16px]">
          How to fill this out
        </h2>
        <ul className="flex list-disc flex-col gap-1 pl-5">
          <li>A few is plenty. Start with what you most want to be found for.</li>
          <li>Think of what a customer would type, like &ldquo;oil change,&rdquo; &ldquo;birthday cake&rdquo; or a brand you carry.</li>
          <li>Don&apos;t worry about the rest. Our team writes them for you, and you can change them anytime.</li>
        </ul>
      </section>
      <KeywordsEditor token={token} slug={listing.slug} categoryId={categoryId} />
      {categoryId !== null && <BrandList value={brands} onChange={setBrands} words={LIST_WORDS} />}
      <StepActions label={brandsToSave.length > 0 ? "Save my list" : "Continue"} busy={form.submitting} secondary={{ label: "Skip for now", href: nextHref }} backHref={backHref} />
    </form>
  );
}
