import { billingCard, billingHint, billingLabel, primaryButton, quietDangerButton } from "@/components/billing/styles";
import Notice from "@/components/listing/ui/Notice";
import { formatBillingDate } from "@/lib/billing/membership";
import type { PremiumMembership } from "@/lib/premium";

/**
 * The member's Premium, in the owner billing page's shape (components/billing/MembershipSection):
 *  - Renewing: "Renews on …" and "Cancel membership".
 *  - Set to end: when, and "Keep my membership".
 *  - Complimentary: nothing to pay or cancel.
 * The state is Stripe's (read on page load), so a pending cancellation survives a reload.
 */
export default function PremiumPlan({
  membership,
  keeping,
  onCancel,
  onKeep,
}: {
  membership: PremiumMembership;
  keeping: boolean;
  onCancel: () => void;
  onKeep: () => void;
}) {
  const { cancel_at: cancelAt, current_period_end: renewsAt } = membership;
  return (
    <section className={billingCard} aria-labelledby="membership-plan">
      <h3 id="membership-plan" className={billingLabel}>
        Current plan
      </h3>
      <p className="font-body text-[16px] text-[#423926]">You&apos;re a Premium member.</p>
      {membership.complimentary ? (
        <p className={billingHint}>Your membership is complimentary, so there&apos;s nothing to pay or cancel.</p>
      ) : cancelAt ? (
        <>
          <Notice tone="warning" role="status">
            Your Premium membership ends on {formatBillingDate(cancelAt)}. You keep every Premium perk until then.
          </Notice>
          {/* Own keys: reusing one <button> would fade red into green through transition-colors. */}
          <button key="keep" type="button" onClick={onKeep} disabled={keeping} className={primaryButton}>
            {keeping ? "Keeping…" : "Keep my membership"}
          </button>
        </>
      ) : (
        <>
          {renewsAt && <p className="font-body text-[14px] text-[#423926]">Renews on {formatBillingDate(renewsAt)}.</p>}
          <button key="cancel" type="button" onClick={onCancel} className={quietDangerButton}>
            Cancel membership
          </button>
        </>
      )}
    </section>
  );
}
