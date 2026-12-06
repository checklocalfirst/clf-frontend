"use client";

import Link from "next/link";
import { useBusiness } from "@/components/dashboard/BusinessContext";
import StatCard from "@/components/dashboard/StatCard";
import BillingBanner from "@/components/listing/BillingBanner";
import CompletenessChecklist from "@/components/listing/CompletenessChecklist";
import PhotoStatusSummary from "@/components/listing/PhotoStatusSummary";
import SupportLink from "@/components/listing/SupportLink";
import Notice from "@/components/listing/ui/Notice";
import { primaryButtonCls, secondaryLinkCls } from "@/components/listing/ui/StepActions";
import { isOnlineOnly } from "@/lib/listing/location";
import { nextUnfinishedStep, stepHref } from "@/lib/listing/steps";
import { readOwnerListing, type OwnerListing } from "@/lib/listing/types";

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

/** "123 Main St, Reno, NV 89501", or "Online" for an online-only business. */
function placeLine(listing: OwnerListing): string {
  if (isOnlineOnly(listing.location_types)) return "Online";
  const cityState = [listing.city, [listing.state, listing.zip].filter(Boolean).join(" ")].filter(Boolean).join(", ");
  return [listing.address, cityState].filter(Boolean).join(", ");
}

function StatusNotice({ listing }: { listing: OwnerListing }) {
  if (listing.status === "suspended") {
    return (
      <Notice tone="danger">
        Your listing is paused and hidden from shoppers. <SupportLink subject="My listing is paused">Email our team</SupportLink>{" "}
        for details.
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

/** The dashboard home: what needs doing next, billing, photos and the listing's status. */
export default function DashboardOverviewPage() {
  const { business } = useBusiness();
  const listing = readOwnerListing(business);
  const next = nextUnfinishedStep(listing);
  const allDone = listing.completeness?.items.every((i) => i.done || i.state === "pending_review") ?? false;
  const percent = listing.completeness?.percent;

  return (
    <div className="flex flex-col gap-6">
      <div>
        <h2 className="font-display font-bold text-[24px] text-[#423926]">{listing.name}</h2>
        <p className="font-body text-[14px] text-[#596155]">{placeLine(listing)}</p>
      </div>

      <BillingBanner status={listing.billing_status} />
      <StatusNotice listing={listing} />

      <section aria-labelledby="listing-heading" className="bg-white border border-[#dbe0d9] rounded-[16px] p-6 flex flex-col gap-4">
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

      <section aria-labelledby="photos-heading" className="bg-white border border-[#dbe0d9] rounded-[16px] p-6 flex flex-col gap-3">
        <h3 id="photos-heading" className="font-display font-bold text-[18px] text-[#423926]">
          Photos
        </h3>
        <PhotoStatusSummary slug={listing.slug} />
        <Link href="/dashboard/photos" className={`${secondaryLinkCls} self-start`}>
          Add or manage photos
        </Link>
      </section>

      <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
        <StatCard label="Status" value={statusLabel(listing)} />
        <StatCard label="Plan" value={listing.business_tier === "premium" ? "Premium" : "Basic"} />
        <StatCard label="Featured" value={listing.is_featured ? "Yes" : "No"} />
        <StatCard label="In Carousel" value={listing.in_carousel ? "Yes" : "No"} />
      </div>

      <div className="flex flex-wrap gap-3">
        <Link
          href={listing.status === "approved" ? `/businesses/${listing.slug}` : "/dashboard/me"}
          className="border border-[#dbe0d9] rounded-[8px] px-5 py-3 font-display font-bold text-[13px] text-[#423926] uppercase hover:border-[#b7a78c] transition-colors"
        >
          {listing.status === "approved" ? "View Public Listing" : "Preview My Listing"}
        </Link>
        <Link
          href="/dashboard/analytics"
          className="border border-[#dbe0d9] rounded-[8px] px-5 py-3 font-display font-bold text-[13px] text-[#423926] uppercase hover:border-[#b7a78c] transition-colors"
        >
          View Analytics
        </Link>
      </div>
    </div>
  );
}
