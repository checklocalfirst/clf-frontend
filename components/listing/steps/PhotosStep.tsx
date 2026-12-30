"use client";

import ErrorSummary from "@/components/ErrorSummary";
import PhotoGuide from "@/components/photos/PhotoGuide";
import OwnerListingEditor from "@/components/photos/OwnerListingEditor";
import { useFormSubmit } from "@/lib/useFormSubmit";
import StepActions from "../ui/StepActions";
import { useWizard } from "../wizard/WizardContext";

/**
 * The listing itself, with a place to drop each photo, as on /dashboard/photos.
 * Needs the PhotoSpotsProvider that ListingWizard puts around this step.
 */
export default function PhotosStep() {
  const { nextHref, backHref, finish } = useWizard();
  // Continue re-reads the listing so review sees the photos added here.
  const form = useFormSubmit();
  return (
    <div className="flex flex-col gap-6">
      <PhotoGuide />
      {/* Outside the form: picking and sending photos is separate from Continue. */}
      <OwnerListingEditor />
      <form onSubmit={form.handleSubmit(finish)} className="flex flex-col gap-5" noValidate>
        <ErrorSummary {...form.summary} />
        <StepActions
          label="Continue"
          busy={form.submitting}
          secondary={{ label: "Add photos later", href: nextHref }}
          backHref={backHref}
        />
      </form>
    </div>
  );
}
