import { formatMembershipDate, type PremiumMembership } from "@/lib/premium";

const primaryBtn =
  "self-start bg-[#2c4a34] rounded-[8px] px-6 py-[12px] font-display font-bold text-[14px] text-white uppercase hover:bg-[#253022] transition-colors cursor-pointer disabled:opacity-60 disabled:cursor-not-allowed";
const dangerLink =
  "self-start font-display font-bold text-[13px] text-red-600 uppercase hover:text-red-700 transition-colors cursor-pointer";

/**
 * The member's current plan: renewing (with "Cancel membership"), set to end (with
 * "Keep my membership" and the date it ends), or complimentary (nothing to manage).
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
    <div className="bg-white border border-[#dbe0d9] rounded-[16px] p-6 md:p-8 flex flex-col gap-4">
      <p className="font-display font-bold text-[13px] text-[#9ca889] uppercase tracking-widest">Current Plan</p>
      {membership.complimentary ? (
        <>
          <p className="font-body text-[16px] text-[#423926]">You&apos;re a Premium member.</p>
          <p className="font-body text-[14px] text-[#596155]">
            Your membership is complimentary, so there&apos;s nothing to pay or cancel.
          </p>
        </>
      ) : cancelAt ? (
        <>
          <p className="font-body text-[16px] text-[#423926]">
            Your Premium membership ends on <strong>{formatMembershipDate(cancelAt)}</strong>.
          </p>
          <p className="font-body text-[14px] text-[#596155]">
            You keep every Premium perk until then. Changed your mind? Keep your membership and it renews as usual.
          </p>
          <button type="button" onClick={onKeep} disabled={keeping} className={primaryBtn}>
            {keeping ? "Keeping…" : "Keep my membership"}
          </button>
        </>
      ) : (
        <>
          <p className="font-body text-[16px] text-[#423926]">You&apos;re a Premium member.</p>
          {renewsAt && (
            <p className="font-body text-[14px] text-[#596155]">Renews on {formatMembershipDate(renewsAt)}.</p>
          )}
          <button type="button" onClick={onCancel} className={dangerLink}>
            Cancel Membership
          </button>
        </>
      )}
    </div>
  );
}
