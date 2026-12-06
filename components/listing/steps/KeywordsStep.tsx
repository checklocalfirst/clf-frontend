"use client";

import Link from "next/link";
import ErrorSummary from "@/components/ErrorSummary";
import { getMyCategories } from "@/lib/business-dashboard";
import type { Category } from "@/lib/directory";
import { stepHref } from "@/lib/listing/steps";
import { useApiResource } from "@/lib/useApiResource";
import { useFormSubmit } from "@/lib/useFormSubmit";
import KeywordsEditor from "../KeywordsEditor";
import Notice from "../ui/Notice";
import StepActions from "../ui/StepActions";
import { useWizard } from "../wizard/WizardContext";

/** Keywords save as they're added or removed, so Continue just moves on. */
export default function KeywordsStep() {
  const { listing, token, nextHref, backHref, finish } = useWizard();
  // Older listings may have categories but no primary one yet: use their first category.
  const mine = useApiResource<Category[]>((t) => getMyCategories(t, listing.slug), [listing.slug]);
  const categoryId = listing.primary_category_id ?? mine.data?.[0]?.id ?? null;
  const form = useFormSubmit();

  return (
    <form onSubmit={form.handleSubmit(finish)} className="flex flex-col gap-5" noValidate>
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
      <StepActions label="Continue" busy={form.submitting} secondary={{ label: "Skip for now", href: nextHref }} backHref={backHref} />
    </form>
  );
}
