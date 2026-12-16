"use client";

import StripeCheckout from "@/components/StripeCheckout";
import Notice from "@/components/listing/ui/Notice";
import { secondaryLinkCls } from "@/components/listing/ui/StepActions";
import type { CheckoutIntent } from "@/lib/billing/business";
import { formatCents, PLANS, type Plan } from "@/lib/billing/plans";

/**
 * The line under "Add a payment method": what today costs and what comes after. The promo
 * box above already says what the promo is, so this doesn't repeat it.
 */
export function paymentSummary(
  intent: Pick<CheckoutIntent, "amount_due_cents" | "discount" | "starts_at_go_live">,
  plan: Plan
): string {
  const monthly = `${PLANS[plan].name} is ${formatCents(PLANS[plan].monthlyCents)} a month`;
  if (intent.starts_at_go_live) {
    const wait = "You won't be charged anything until your listing is live.";
    if (!intent.discount) return `${wait} Then ${monthly}.`;
    if (intent.discount.forever) return `${wait} Your promo starts that day.`;
    return `${wait} Your promo starts that day, and after it ends, ${monthly}.`;
  }
  if (intent.amount_due_cents > 0) return `${monthly}.`;
  if (!intent.discount) return `Nothing is charged today. ${monthly}.`;
  // A promo that never ends has no price after it.
  if (intent.discount.forever) return "Nothing is charged today.";
  return `Nothing is charged today. ${monthly} after your promo ends.`;
}

/**
 * The card form (Stripe's Payment Element) with what's due today. A promo that makes today
 * free gives a SetupIntent, which saves the card without charging it.
 */
export default function PaymentStep({
  intent,
  onPaid,
  onChangePlan,
}: {
  intent: CheckoutIntent;
  onPaid: () => void;
  onChangePlan: () => void;
}) {
  return (
    <div className="flex flex-col gap-5">
      {intent.discount && (
        <Notice tone="success" role="status">
          <span className="font-semibold">Promo code {intent.discount.code} applied:</span> {intent.discount.description}
        </Notice>
      )}
      <StripeCheckout
        clientSecret={intent.client_secret}
        mode={intent.intent_type}
        // A payment method that leaves the page comes back here; the flow then resumes
        // and confirms the payment with the API.
        returnPath="/signup?type=business"
        submitLabel="Start membership"
        onSuccess={onPaid}
        beforeSubmit={
          <div className="flex flex-col gap-3">
            <p className="font-body text-[12px] text-[#596155]">Card details go straight to Stripe, our payment provider.</p>
            <div className="flex items-baseline justify-between border-t border-[#dbe0d9] pt-3">
              <span className="font-body text-[14px] text-[#423926]">
                {intent.starts_at_go_live ? "Due before your listing is live" : "Due today"}
              </span>
              <span className="font-display font-bold text-[18px] text-[#423926]">
                {formatCents(intent.amount_due_cents)}
              </span>
            </div>
          </div>
        }
      />
      <button type="button" onClick={onChangePlan} className={`${secondaryLinkCls} self-start`}>
        Change plan or promo code
      </button>
    </div>
  );
}
