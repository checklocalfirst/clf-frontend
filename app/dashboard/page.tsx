"use client";

import Link from "next/link";
import { useBusiness } from "@/components/dashboard/BusinessContext";
import StatCard from "@/components/dashboard/StatCard";
import BillingBanner from "@/components/listing/BillingBanner";
import CompletenessChecklist from "@/components/listing/CompletenessChecklist";
import PhotoStatusSummary from "@/components/listing/PhotoStatusSummary";
import PublicListingLink from "@/components/listing/PublicListingLink";
import SupportLink from "@/components/listing/SupportLink";
import Notice from "@/components/listing/ui/Notice";
import { primaryButtonCls, secondaryLinkCls } from "@/components/listing/ui/StepActions";
import { placeLine, streetAddress } from "@/lib/listing/address";
import { nextAction, nextUnfinishedStep, stepHref, stepsFor, isStepDone } from "@/lib/listing/steps";
import { readOwnerListing, type OwnerListing } from "@/lib/listing/types";

const dashboardLinkCls =
  "border border-[#dbe0d9] rounded-[8px] px-5 py-3 font-display font-bold text-[13px] text-[#423926] uppercase hover:border-[#b7a78c] transition-colors";

/** The listing's status in the owner's words. "Pending" means not yet approved. */
function statusLabel(listing: OwnerListing): string {
  switch (listing.status) {
    case "approved":
      return "Live";
    case "pending":
      return listing.listing_submitted_at ? "In review" : "Not submitted";
    case "suspended":
      return "Paused";
    case "rejected":
      return "Not approved";
    default:
      return listing.status;
  }
}

function StatusNotice({ listing }: { listing: OwnerListing }) {
  if (listing.status === "suspended") {
    return (
      <Notice tone="danger">
        Your listing is paused and hidden from shoppers.{" "}
        <SupportLink subject="My listing is paused">Email our team</SupportLink> for details.
      </Notice>
    );
  }
  if (listing.status === "rejected") {
    return (
      <Notice tone="danger">
        Your listing wasn&apos;t approved.{" "}
        <SupportLink subject="My listing wasn't approved">Email our team</SupportLink> and we&apos;ll help you get it
        ready.
      </Notice>
    );
  }
  if (listing.status === "pending" && listing.listing_submitted_at) {
    return <Notice>Submitted. Our team will review your listing and email you.</Notice>;
  }
  return null;
}

/** Nice to have, and never in the way of going live. Our team sets up keywords. */
function Extras({ listing }: { listing: OwnerListing }) {
  const extras = stepsFor(listing).filter((s) => ["owner", "hours", "discount", "timeline"].includes(s.key));
  return (
    <section
      aria-labelledby="extras-heading"
      className="bg-white border border-[#dbe0d9] rounded-[16px] p-6 flex flex-col gap-2"
    >
      <h3 id="extras-heading" className="font-display font-bold text-[18px] text-[#423926]">
        Extras, whenever you have a minute
      </h3>
      <p className="font-body text-[13px] text-[#596155]">None of these hold up your listing.</p>
      <ul className="flex flex-col divide-y divide-[#dbe0d9]">
        {extras.map((s) => {
          // Signup starts everyone with an offer, so "done" would say nothing about it.
          const done = s.key !== "discount" && isStepDone(s.key, listing);
          return (
            <li key={s.key} className="flex items-center justify-between gap-4 py-3">
              <span className="font-body text-[14px] text-[#423926]">
                {s.label}
                {done && <span className="text-[#596155]"> (done)</span>}
              </span>
              <Link href={stepHref(s.key)} className={secondaryLinkCls}>
                {done || s.key === "discount" ? "Edit" : "Add"}
                <span className="sr-only"> {s.label}</span>
              </Link>
            </li>
          );
        })}
      </ul>
    </section>
  );
}

/** The dashboard home: what needs doing next, billing, photos and the listing's status. */
export default function DashboardOverviewPage() {
  const { business } = useBusiness();
  const listing = readOwnerListing(business);
  const next = nextUnfinishedStep(listing);
  const allDone = listing.completeness?.items.every((i) => i.done || i.state === "pending_review") ?? false;
  const percent = listing.completeness?.percent;
  // Before it's live: one next step and some extras. After: the whole checklist.
  const gettingReady = listing.status === "pending" && listing.completeness !== null;
  const action = gettingReady ? nextAction(listing) : null;
  // The owner sees their full address (even when hidden from shoppers), or "Online".
  const where = streetAddress(listing) ?? placeLine(listing);

  return (
    <div className="flex flex-col gap-6">
      <div>
        <h2 className="font-display font-bold text-[24px] text-[#423926]">{listing.name}</h2>
        {where && <p className="font-body text-[14px] text-[#596155]">{where}</p>}
      </div>

      {!(action && listing.billing_status === "awaiting_payment") && <BillingBanner status={listing.billing_status} />}
      <StatusNotice listing={listing} />

      {action && (
        <section
          aria-labelledby="next-heading"
          className="rounded-[16px] border border-[#9ca889] bg-[#f0f5ee] p-6 flex flex-col gap-4"
        >
          <h3 id="next-heading" className="font-display font-bold text-[18px] text-[#423926]">
            Your next step: {action.title}
          </h3>
          <Link href={action.href} className={`${primaryButtonCls} self-start`}>
            {action.cta}
          </Link>
        </section>
      )}

      {gettingReady ? (
        <Extras listing={listing} />
      ) : (
        <section
          aria-labelledby="listing-heading"
          className="bg-white border border-[#dbe0d9] rounded-[16px] p-6 flex flex-col gap-4"
        >
          <div className="flex flex-wrap items-baseline justify-between gap-3">
            <h3 id="listing-heading" className="font-display font-bold text-[18px] text-[#423926]">
              Your listing
            </h3>
            {percent !== undefined && (
              <span className="font-body text-[13px] text-[#596155]">{Math.round(percent)}% complete</span>
            )}
          </div>
          {percent !== undefined && (
            <div
              role="progressbar"
              aria-label="Listing completeness"
              aria-valuemin={0}
              aria-valuemax={100}
              aria-valuenow={Math.round(percent)}
              className="h-2 rounded-full bg-[#eef1ec] overflow-hidden"
            >
              <div className="h-full bg-[#2c4a34]" style={{ width: `${Math.min(100, Math.max(0, percent))}%` }} />
            </div>
          )}
          <CompletenessChecklist listing={listing} />
          <Link href={stepHref(allDone ? "review" : next)} className={`${primaryButtonCls} self-start`}>
            {allDone ? "Review your listing" : "Continue setup"}
          </Link>
        </section>
      )}

      <section
        aria-labelledby="photos-heading"
        className="bg-white border border-[#dbe0d9] rounded-[16px] p-6 flex flex-col gap-3"
      >
        <h3 id="photos-heading" className="font-display font-bold text-[18px] text-[#423926]">
          Photos
        </h3>
        <PhotoStatusSummary slug={listing.slug} />
        <Link href="/dashboard/photos" className={`${secondaryLinkCls} self-start`}>
          Add or manage photos
        </Link>
      </section>

      {/* Two across at every width: four across left each value about 115px at 1280, so
          "Not submitted" broke mid-word. */}
      <div className="grid grid-cols-2 gap-4">
        <StatCard label="Status" value={statusLabel(listing)} />
        <StatCard
          label="Plan"
          value={
            listing.billing_status === "awaiting_payment"
              ? "Not picked"
              : listing.business_tier === "premium"
                ? "Premium"
                : "Basic"
          }
        />
        <StatCard label="Featured" value={listing.is_featured ? "Yes" : "No"} />
        <StatCard label="In Carousel" value={listing.in_carousel ? "Yes" : "No"} />
      </div>

      <div className="flex flex-wrap gap-3">
        {listing.status === "approved" ? (
          <PublicListingLink slug={listing.slug} className={dashboardLinkCls}>
            View Public Listing
          </PublicListingLink>
        ) : (
          <Link href="/dashboard/me" className={dashboardLinkCls}>
            Preview My Listing
          </Link>
        )}
        <Link href="/dashboard/analytics" className={dashboardLinkCls}>
          View Analytics
        </Link>
      </div>
    </div>
  );
}
