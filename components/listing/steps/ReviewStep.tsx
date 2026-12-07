"use client";

import Link from "next/link";
import { useState } from "react";
import ErrorSummary from "@/components/ErrorSummary";
import { submitListing } from "@/lib/listing/owner";
import { useFormSubmit } from "@/lib/useFormSubmit";
import CompletenessChecklist from "../CompletenessChecklist";
import PublicListingLink from "../PublicListingLink";
import Notice from "../ui/Notice";
import StepActions, { primaryButtonCls } from "../ui/StepActions";
import { useWizard } from "../wizard/WizardContext";

const dateFmt = new Intl.DateTimeFormat("en-US", { month: "long", day: "numeric", year: "numeric" });

/**
 * Every section with its status and an Edit link, then "Submit for review", which puts the
 * listing on our team's review list (POST /businesses/:slug/submit).
 */
export default function ReviewStep() {
  const { listing, token, backHref, refresh } = useWizard();
  const [justSubmitted, setJustSubmitted] = useState(false);
  const form = useFormSubmit();
  const ready = listing.completeness?.ready_to_submit ?? true;

  const submit = form.handleSubmit(async () => {
    // 400 LISTING_INCOMPLETE names what's missing; the summary lists every message.
    await submitListing(token, listing.slug);
    setJustSubmitted(true);
    await refresh().catch(() => {
      // The submit itself worked and the screen says so; the dashboard re-reads the
      // listing when they go there, so a failed refresh here changes nothing for them.
    });
  });

  if (justSubmitted) {
    return (
      <div className="flex flex-col gap-5" role="status">
        <Notice tone="success">
          <strong className="block font-semibold">Submitted.</strong>
          Our team will review your listing and email you. It stays private until it&apos;s approved, and you
          can keep editing from your dashboard.
        </Notice>
        <Link href="/dashboard" className={primaryButtonCls}>
          Go to your dashboard
        </Link>
      </div>
    );
  }

  const submittedAt = listing.listing_submitted_at;

  return (
    <form onSubmit={submit} className="flex flex-col gap-5" noValidate>
      <ErrorSummary {...form.summary} />
      <div className="rounded-[12px] border border-[#dbe0d9] bg-white px-5">
        <CompletenessChecklist listing={listing} />
      </div>

      {listing.status === "approved" ? (
        <Notice tone="success">
          Your listing is live.{" "}
          <PublicListingLink slug={listing.slug} className="underline font-semibold">
            See it as shoppers do
          </PublicListingLink>
        </Notice>
      ) : submittedAt ? (
        <Notice>
          You submitted your listing on {dateFmt.format(new Date(submittedAt))}. Our team will review it and email
          you. You can keep editing in the meantime.
        </Notice>
      ) : (
        <>
          {!ready && <Notice>Finish the items marked Needed, then submit. Anything optional can wait.</Notice>}
          <StepActions label="Submit for review" busyLabel="Submitting…" busy={form.submitting} disabled={!ready} backHref={backHref} />
        </>
      )}
    </form>
  );
}
