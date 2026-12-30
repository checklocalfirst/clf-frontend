"use client";

import Link from "next/link";
import { useState } from "react";
import ErrorSummary from "@/components/ErrorSummary";
import { BUSINESS_SIGNUP_HREF } from "@/lib/join-now";
import { submitListing } from "@/lib/listing/owner";
import { neededItems, stepForItem, stepHref } from "@/lib/listing/steps";
import type { OwnerListing } from "@/lib/listing/types";
import { formatPhone } from "@/lib/normalize";
import { useFormSubmit } from "@/lib/useFormSubmit";
import PublicListingLink from "../PublicListingLink";
import Notice from "../ui/Notice";
import StepActions, { primaryButtonCls, secondaryLinkCls } from "../ui/StepActions";
import { useWizard } from "../wizard/WizardContext";

const dateFmt = new Intl.DateTimeFormat("en-US", { month: "long", day: "numeric", year: "numeric" });

const thingsLeft = (count: number) => (count === 1 ? "One thing left" : `${count} things left`);

/** What's left to do before submitting, one line each with a way to do it. */
function StillNeeded({ rows }: { rows: { label: string; href?: string; cta?: string }[] }) {
  return (
    <section aria-labelledby="still-needed" className="flex flex-col gap-2">
      <h2 id="still-needed" className="font-display font-bold text-[16px] text-[#423926]">
        {thingsLeft(rows.length)}
      </h2>
      <ul className="flex flex-col divide-y divide-[#dbe0d9] rounded-[12px] border border-[#dbe0d9] px-5">
        {rows.map((row) => (
          <li key={row.label} className="flex items-center justify-between gap-4 py-3">
            <span className="font-body text-[14px] text-[#423926]">{row.label}</span>
            {row.href && (
              <Link href={row.href} className={secondaryLinkCls}>
                {row.cta}
                <span className="sr-only"> {row.label}</span>
              </Link>
            )}
          </li>
        ))}
      </ul>
    </section>
  );
}

/**
 * The phone and email come from signup, so owners are told here that shoppers will see
 * them, with a way to change or hide them, before anything is submitted.
 */
function ContactShown({ listing }: { listing: OwnerListing }) {
  const shown = [
    listing.show_phone && listing.phone ? formatPhone(listing.phone) : null,
    listing.show_email && listing.email ? listing.email : null,
  ].filter(Boolean);
  return (
    <p className="font-body text-[14px] text-[#423926] break-words">
      {shown.length > 0 ? (
        <>
          Shoppers will see <strong className="font-semibold">{shown.join(" and ")}</strong> on your listing.{" "}
        </>
      ) : (
        "Your phone and email are hidden from shoppers. "
      )}
      <Link href={stepHref("contact")} className="underline text-[#2c4a34]">
        Change this
      </Link>
    </p>
  );
}

/**
 * What's still needed, if anything, then "Submit my listing", which puts the listing on
 * our team's review list (POST /businesses/:slug/submit). An owner who hasn't picked a plan
 * is asked for it first: we only work on listings that have one.
 */
export default function ReviewStep() {
  const { listing, token, backHref, refresh } = useWizard();
  const [justSubmitted, setJustSubmitted] = useState(false);
  const form = useFormSubmit();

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
  const items = listing.completeness?.items ?? [];
  const photos = items.find((item) => item.key === "photos");
  const hasPhotos = !photos || photos.done || photos.state === "pending_review";
  const needsPlan = listing.billing_status === "awaiting_payment";
  const missing = neededItems(listing);
  const needed = [
    ...missing.map((item) => ({ label: item.label, href: stepHref(stepForItem(item)), cta: "Add" })),
    // The plan comes last, so it only opens once the rest is done.
    ...(needsPlan
      ? [missing.length > 0 ? { label: "Then pick a plan and add a card" } : { label: "Pick a plan and add a card", href: BUSINESS_SIGNUP_HREF, cta: "Choose" }]
      : []),
  ];

  return (
    <form onSubmit={submit} className="flex flex-col gap-5" noValidate>
      <ErrorSummary {...form.summary} />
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
          {needed.length > 0 && <StillNeeded rows={needed} />}
          {missing.length === 0 && needsPlan && (
            <Notice>
              Your listing is saved. We can review it as soon as you&apos;ve picked a plan. You won&apos;t pay anything
              until it&apos;s live.
            </Notice>
          )}
          {!hasPhotos && (
            <Notice>
              You can submit without photos, but we need a main photo before you go live.{" "}
              <Link href={stepHref("photos")} className="underline font-semibold">
                Add photos
              </Link>
            </Notice>
          )}
          <ContactShown listing={listing} />
          {needed.length === 0 && (
            <StepActions label="Submit my listing" busyLabel="Submitting…" busy={form.submitting} backHref={backHref} />
          )}
        </>
      )}
    </form>
  );
}
