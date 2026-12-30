"use client";

import ErrorSummary from "@/components/ErrorSummary";
import FormField from "@/components/FormField";
import Notice from "@/components/listing/ui/Notice";
import ChoiceCard from "@/components/listing/ui/ChoiceCard";
import StepActions from "@/components/listing/ui/StepActions";
import { ApiError } from "@/lib/api";
import { startBusinessCheckout, type CheckoutIntent } from "@/lib/billing/business";
import { formatCents, PLAN_KEYS, PLANS, type Plan } from "@/lib/billing/plans";
import { useFormSubmit } from "@/lib/useFormSubmit";
import type { PlanChoice } from "../flow";

const FIELDS = {
  plan: { label: "Plan", id: "join_plan" },
  coupon_code: { label: "Promo code", id: "join_coupon_code" },
};

/** Every perk is listed on both plans, so nobody has to work out what "everything in Basic" is. */
const POINTS: Record<Plan, { heading: string; items: (typeof PLANS)[Plan]["perks"] }[]> = {
  premium: [
    { heading: "Only with Premium", items: PLANS.premium.perks },
    { heading: "And everything in Basic", items: PLANS.basic.perks },
  ],
  basic: [{ heading: "What you get", items: PLANS.basic.perks }],
};

/**
 * Premium or Basic, and an optional promo code. Continue asks the API for a checkout
 * (POST /billing/business/checkout), which also checks the code and works out what's
 * due today, so the payment step can show the discount before the card is entered.
 */
export default function PlanStep({
  token,
  businessSlug,
  startsAtGoLive,
  choice,
  onChange,
  onReady,
  onAlreadyPaid,
}: {
  token: string;
  businessSlug: string;
  /** Billing waits until the listing is live: true for every business that hasn't been public yet. */
  startsAtGoLive: boolean;
  choice: PlanChoice;
  onChange: (choice: PlanChoice) => void;
  onReady: (intent: CheckoutIntent) => void;
  /** The business turned out to be paid already (another tab, or a webhook got there first). */
  onAlreadyPaid: () => void;
}) {
  const form = useFormSubmit({ fields: FIELDS });

  const submit = form.handleSubmit(async () => {
    const coupon = choice.coupon.trim().toUpperCase();
    try {
      onReady(
        await startBusinessCheckout(token, {
          business_slug: businessSlug,
          plan: choice.plan,
          ...(coupon ? { coupon_code: coupon } : {}),
        })
      );
    } catch (err) {
      if (err instanceof ApiError && err.code === "ALREADY_ACTIVE") return onAlreadyPaid();
      // The API keys a bad code to coupon_code; make sure it lands under the field either way.
      if (err instanceof ApiError && err.code === "INVALID_COUPON" && !err.fields.coupon_code) {
        throw ApiError.validation({ coupon_code: err.message || "That promo code isn't valid." });
      }
      throw err;
    }
  });

  return (
    <form onSubmit={submit} className="flex flex-col gap-5" noValidate>
      <ErrorSummary {...form.summary} />
      {startsAtGoLive && (
        <Notice tone="success">
          <span className="font-semibold">You won&apos;t pay anything today.</span> Your plan starts the day your
          listing goes live.
        </Notice>
      )}
      <div role="group" aria-label="Plan" id={FIELDS.plan.id} tabIndex={-1} className="flex flex-col gap-3">
        {PLAN_KEYS.map((plan) => (
          <ChoiceCard
            key={plan}
            selected={choice.plan === plan}
            onSelect={() => onChange({ ...choice, plan })}
            title={PLANS[plan].name}
            points={POINTS[plan]}
            aside={
              <>
                {formatCents(PLANS[plan].monthlyCents)}
                <span className="font-body font-normal text-[12px] text-[#596155]"> / month</span>
              </>
            }
          />
        ))}
      </div>
      <FormField
        label="Promo code (optional)"
        {...form.field("coupon_code")}
        autoCapitalize="characters"
        autoComplete="off"
        spellCheck={false}
        hint="You'll see your discount before you enter a card."
        value={choice.coupon}
        onChange={(e) => onChange({ ...choice, coupon: e.target.value })}
      />
      <p className="font-body text-[13px] text-[#596155]">
        Not sure? You can change or cancel your plan any time from your dashboard.
      </p>
      <StepActions label={`Continue with ${PLANS[choice.plan].name}`} busyLabel="Checking…" busy={form.submitting} />
    </form>
  );
}
