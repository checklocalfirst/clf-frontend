import StripeCheckout from "@/components/StripeCheckout";
import { checkoutSummary, type StripeIntent } from "@/lib/premium";

const COPY = {
  heading: "Premium membership",
  back: "← Back",
  noChargeNotice:
    "No charge today. We'll save your card and start billing automatically once your free period ends.",
  discountApplied: "Coupon applied. Your discount is included below.",
};

/**
 * The card form for Premium, with what is charged today above the pay button and a way
 * back to the offer. Going back doesn't cancel anything: the API hands the same open
 * checkout back next time.
 */
export default function PremiumCheckout({
  intent,
  onBack,
  onPaid,
}: {
  intent: StripeIntent;
  onBack: () => void;
  onPaid: () => void;
}) {
  return (
    <div className="bg-white border border-[#dbe0d9] rounded-[16px] p-6 md:p-8 flex flex-col gap-5">
      <button
        type="button"
        onClick={onBack}
        aria-label="Back"
        className="self-start font-body text-[13px] text-[#596155] hover:text-[#423926] transition-colors cursor-pointer"
      >
        {COPY.back}
      </button>
      <p className="font-display font-bold text-[20px] text-[#423926]">{COPY.heading}</p>
      {intent.discount_applied && (
        <div className="bg-[#f0f5ee] border border-[#9ca889] rounded-[8px] px-4 py-3">
          <p className="font-body text-[13px] text-[#2c4a34]">
            {intent.mode === "setup" ? COPY.noChargeNotice : COPY.discountApplied}
          </p>
        </div>
      )}
      <StripeCheckout
        clientSecret={intent.client_secret}
        returnPath="/account/membership"
        submitLabel="UPGRADE TO PREMIUM"
        mode={intent.mode}
        beforeSubmit={<p className="font-body text-[14px] text-[#423926]">{checkoutSummary(intent)}</p>}
        onSuccess={onPaid}
      />
    </div>
  );
}
