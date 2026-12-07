"use client";

import { useEffect } from "react";
import { useBusiness } from "@/components/dashboard/BusinessContext";
import { useToken } from "@/lib/auth";
import { loadMembership, type Membership } from "@/lib/billing/membership";
import { getMyBusiness } from "@/lib/business-dashboard";
import { readOwnerListing } from "@/lib/listing/types";
import { useApiResource } from "@/lib/useApiResource";
import MembershipSection from "./MembershipSection";
import PlanSection from "./PlanSection";

/**
 * The billing page's plan and membership sections, sharing one membership state.
 *
 * The membership is read from Stripe (POST /billing/business/sync) when the page opens: it is
 * the only record of a pending cancellation, and the read also catches the dashboard up when a
 * webhook was missed (e.g. a paid upgrade still stored as Basic). Nothing is shown before the
 * first payment: the card section above handles finishing signup.
 */
export default function BillingPlan() {
  const token = useToken();
  const { business, setBusiness } = useBusiness();
  const { billing_status: storedStatus, is_comped: isComped } = readOwnerListing(business);
  // Only a paid plan has anything in Stripe to read or change.
  const billed = !isComped && (storedStatus === "active" || storedStatus === "past_due");

  const { data: membership, loading, error, refetch, setData } = useApiResource<Membership | null>(
    (sessionToken) => (billed ? loadMembership(sessionToken, business.slug) : Promise.resolve(null)),
    // Re-read when the stored status changes, e.g. "Update card" paid a past-due invoice.
    [business.slug, billed, storedStatus]
  );

  // Stripe said something the dashboard didn't know (the sync has stored it by now):
  // reload the business so every page agrees.
  const stale =
    membership !== null &&
    (membership.billing_status !== storedStatus || (membership.plan !== null && membership.plan !== business.business_tier));
  useEffect(() => {
    if (!stale || !token) return;
    let cancelled = false;
    getMyBusiness(token)
      .then((fresh) => {
        if (!cancelled) setBusiness(fresh);
      })
      .catch(() => {
        // The page already shows Stripe's answer; the next load catches the rest up.
      });
    return () => {
      cancelled = true;
    };
  }, [stale, token, setBusiness]);

  if (storedStatus === "awaiting_payment") return null;

  const status = membership?.billing_status ?? storedStatus;
  const plan = membership?.plan ?? business.business_tier;
  return (
    <>
      <PlanSection plan={plan} status={status} isComped={isComped} membership={membership} onMembership={setData} />
      {billed && (
        <MembershipSection membership={membership} loading={loading} error={error} onRetry={refetch} onChange={setData} />
      )}
    </>
  );
}
