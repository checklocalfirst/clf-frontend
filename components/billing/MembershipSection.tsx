"use client";

import { useState } from "react";
import { useBusiness } from "@/components/dashboard/BusinessContext";
import { useConfirm } from "@/components/dashboard/ConfirmDialog";
import { useToast } from "@/components/dashboard/ToastProvider";
import Notice from "@/components/listing/ui/Notice";
import { ApiError } from "@/lib/api";
import { useToken } from "@/lib/auth";
import {
  cancelConfirmText,
  cancelMembership,
  formatBillingDate,
  keepMembership,
  type Membership,
} from "@/lib/billing/membership";
import { billingCard, billingHint, billingLabel, primaryButton, quietDangerButton } from "./styles";

/**
 * "Membership": whether it renews, and the way to end it (or take that back).
 *  - Renewing: "Renews on …" and "Cancel membership" (Basic and Premium alike). Cancelling
 *    ends the whole membership with the paid period; then the listing comes off the site.
 *  - Set to end: when, what happens then, and "Keep my membership".
 * The state is Stripe's (read on page load), so a pending cancellation survives a reload.
 */
export default function MembershipSection({
  membership,
  loading,
  error,
  onRetry,
  onChange,
}: {
  membership: Membership | null;
  loading: boolean;
  error: string | null;
  onRetry: () => void;
  onChange: (membership: Membership) => void;
}) {
  const token = useToken();
  const { business } = useBusiness();
  const toast = useToast();
  const confirm = useConfirm();
  const [keeping, setKeeping] = useState(false);

  function askToCancel(current: Membership) {
    confirm.ask({
      title: "Cancel your membership?",
      body: cancelConfirmText(current.current_period_end),
      confirmLabel: "Cancel membership",
      cancelLabel: "Go back",
      onConfirm: async () => {
        if (!token) return;
        const next = await cancelMembership(token, business.slug);
        onChange(next);
        toast.success(next.cancel_at ? `Your membership ends on ${formatBillingDate(next.cancel_at)}.` : "Your membership is set to end.");
      },
    });
  }

  async function keep() {
    if (!token) return;
    setKeeping(true);
    try {
      const next = await keepMembership(token, business.slug);
      onChange(next);
      toast.success(
        next.current_period_end
          ? `You're keeping your membership. It renews on ${formatBillingDate(next.current_period_end)}.`
          : "You're keeping your membership."
      );
    } catch (err) {
      toast.error(err instanceof ApiError ? err.message : "Couldn't keep your membership. Please try again.");
      if (err instanceof ApiError && err.code === "MEMBERSHIP_ENDED") onRetry();
    } finally {
      setKeeping(false);
    }
  }

  function body() {
    if (loading && !membership) {
      return (
        <p role="status" className={billingHint}>
          Loading your membership…
        </p>
      );
    }
    if (error || !membership) {
      return (
        <>
          <p role="alert" className={billingHint}>
            We couldn&apos;t load your membership details.
          </p>
          <button type="button" onClick={onRetry} className={primaryButton}>
            Try again
          </button>
        </>
      );
    }
    if (membership.billing_status === "canceled") return null;
    if (membership.cancel_at) {
      return (
        <>
          <Notice tone="warning" role="status">
            Your membership ends on {formatBillingDate(membership.cancel_at)}. Your listing stays live until then, then
            it&apos;s removed from Check Local First.
          </Notice>
          {/* Own keys: reusing one <button> would fade red into green through transition-colors. */}
          <button key="keep" type="button" onClick={keep} disabled={keeping} className={primaryButton}>
            {keeping ? "Keeping…" : "Keep my membership"}
          </button>
        </>
      );
    }
    return (
      <>
        {membership.starts_at_go_live && (
          <p className="font-body text-[14px] text-[#423926]">
            Your card is saved. Nothing is charged until your listing is live, and billing starts that day.
          </p>
        )}
        {membership.billing_status === "active" && membership.current_period_end && (
          <p className="font-body text-[14px] text-[#423926]">
            Renews on {formatBillingDate(membership.current_period_end)}.
          </p>
        )}
        <button key="cancel" type="button" onClick={() => askToCancel(membership)} className={quietDangerButton}>
          Cancel membership
        </button>
      </>
    );
  }

  const content = body();
  if (!content) return null;
  return (
    <section className={billingCard} aria-labelledby="billing-membership">
      <h3 id="billing-membership" className={billingLabel}>
        Membership
      </h3>
      {content}
      {confirm.dialog}
    </section>
  );
}
