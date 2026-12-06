"use client";

import Link from "next/link";
import ErrorSummary from "@/components/ErrorSummary";
import { useFormSubmit } from "@/lib/useFormSubmit";
import PhotoStatusSummary from "../PhotoStatusSummary";
import StepActions, { secondaryLinkCls } from "../ui/StepActions";
import { useWizard } from "../wizard/WizardContext";

/**
 * Where the owner's photos stand, and the way to the photo uploader. Uploading itself lives
 * on /dashboard/photos (built separately), so this step only summarises and links.
 */
export default function PhotosStep() {
  const { listing, nextHref, backHref, finish } = useWizard();
  // Continue re-reads the listing so review sees photos added on the photos page.
  const form = useFormSubmit();
  return (
    <form onSubmit={form.handleSubmit(finish)} className="flex flex-col gap-5" noValidate>
      <ErrorSummary {...form.summary} />
      <div className="rounded-[12px] border border-[#dbe0d9] bg-white px-5 py-4">
        <PhotoStatusSummary slug={listing.slug} />
      </div>
      <Link href="/dashboard/photos" className={`${secondaryLinkCls} self-start`}>
        Add or manage photos
      </Link>
      <p className="font-body text-[13px] text-[#596155]">
        A main listing photo, a photo of you, and a few gallery shots work best.
      </p>
      <StepActions
        label="Continue"
        busy={form.submitting}
        secondary={{ label: "Add photos later", href: nextHref }}
        backHref={backHref}
      />
    </form>
  );
}
