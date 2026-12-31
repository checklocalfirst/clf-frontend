"use client";

import { Suspense } from "react";
import Link from "next/link";
import { useBusiness } from "@/components/dashboard/BusinessContext";
import Notice from "@/components/listing/ui/Notice";
import { useToken } from "@/lib/auth";
import type { BillingStatus } from "@/lib/billing/plans";
import type { Business } from "@/lib/directory";
import { BUSINESS_SIGNUP_HREF } from "@/lib/join-now";
import { buildFirst } from "@/lib/listing/steps";
import { readOwnerListing } from "@/lib/listing/types";
import UpdateCard from "./UpdateCard";

/**
 * The billing page's card section for the signed-in owner's business (GET /businesses/me):
 *  - active or past due: "Update card" (past due: red, and the page shows it first);
 *  - not paid yet: a way to finish signing up, which is where the first card is added;
 *  - complimentary or ended: nothing, as there's no card to bill.
 * Kept out of the page so billing's other sections can change independently.
 */
export default function PaymentMethodSection() {
  const token = useToken();
  const { business, setBusiness } = useBusiness();
  const listing = readOwnerListing(business);
  const { billing_status: status, is_comped: isComped } = listing;

  if (isComped) return null;
  const building = buildFirst(listing);
  if (status === "awaiting_payment" && building) {
    return (
      <Notice>
        <p>You&apos;ll pick a plan and add a card once your listing is built.</p>
        <Link href={building} className="underline font-semibold">
          Keep building
        </Link>
      </Notice>
    );
  }
  if (status === "awaiting_payment") {
    return (
      <Notice tone="warning">
        <p>Your listing isn&apos;t visible yet. Add a card to finish signing up.</p>
        <Link href={BUSINESS_SIGNUP_HREF} className="underline font-semibold">
          Finish payment
        </Link>
      </Notice>
    );
  }
  if (status !== "active" && status !== "past_due") return null;

  const onSaved = (billingStatus: BillingStatus) => setBusiness({ ...business, billing_status: billingStatus } as Business);
  return (
    // UpdateCard reads ?update=card, which needs a Suspense boundary to build.
    <Suspense fallback={null}>
      <UpdateCard token={token} businessSlug={business.slug} billingStatus={status} onSaved={onSaved} />
    </Suspense>
  );
}
