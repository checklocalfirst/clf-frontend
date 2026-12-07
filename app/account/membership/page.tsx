"use client";

import { useEffect, useRef, useState } from "react";
import { usePathname, useRouter } from "next/navigation";
import { useToken } from "@/lib/auth";
import { formatBillingDate } from "@/lib/billing/membership";
import { cancelPremium, keepPremium, startPremiumUpgrade, type StripeIntent } from "@/lib/premium";
import { billingCard, primaryButton } from "@/components/billing/styles";
import { useConfirm } from "@/components/dashboard/ConfirmDialog";
import { useToast } from "@/components/dashboard/ToastProvider";
import { revealMessage } from "@/lib/a11y/revealMessage";
import { ApiError } from "@/lib/api";
import { useFormSubmit } from "@/lib/useFormSubmit";
import FormField from "@/components/FormField";
import ErrorSummary from "@/components/ErrorSummary";
import Notice from "@/components/listing/ui/Notice";
import PremiumCheckout from "./_components/PremiumCheckout";
import PremiumPlan from "./_components/PremiumPlan";
import { usePremiumMembership } from "./_components/usePremiumMembership";

const PERKS = [
  "Reveal discount codes at participating businesses",
  "Support local businesses at the premium tier",
  "Early access to new features",
];

const COPY = {
  couponLabel: "Have a coupon code?",
  couponPlaceholder: "Enter a code",
  activating: "Payment received. Activating your membership…",
  slow: "Payment received. We're still activating your membership.",
  checkAgain: "Check again",
  welcome: "Welcome to Premium!",
  alreadyPremium: "You already have Premium.",
  paymentFailed: "Your payment didn't go through. Please try again.",
  retry: "Try again",
};

/** Stripe's redirect_status when a payment method that leaves the page (e.g. a bank app) sends the member back. */
type ReturnStatus = "paid" | "failed" | null;

function readReturnStatus(): ReturnStatus {
  const status = new URLSearchParams(window.location.search).get("redirect_status");
  if (status === "succeeded" || status === "processing") return "paid";
  if (status === "failed") return "failed";
  return null;
}

export default function MembershipPage() {
  const token = useToken();
  const toast = useToast();
  const confirm = useConfirm();
  const router = useRouter();
  const pathname = usePathname();
  const { membership, loading, error, refresh, setMembership, activation, startActivation } = usePremiumMembership({
    onActivated: () => toast.success(COPY.welcome),
  });

  const form = useFormSubmit({
    fields: { coupon_code: { label: "Coupon code", id: "couponCode" } },
    genericError: "Couldn't start checkout. Please try again.",
  });
  const [intent, setIntent] = useState<StripeIntent | null>(null);
  const [showCoupon, setShowCoupon] = useState(false);
  const [couponCode, setCouponCode] = useState("");
  const [keeping, setKeeping] = useState(false);
  const [paymentFailed, setPaymentFailed] = useState(false);

  // Back from a payment method that redirects: carry on as if the form had confirmed it.
  // Read after mount (window doesn't exist on the server), then drop it from the URL.
  useEffect(() => {
    const status = readReturnStatus();
    if (!status) return;
    if (status === "paid") startActivation();
    // eslint-disable-next-line react-hooks/set-state-in-effect -- the URL is client-only; reading it during render would cause a hydration mismatch
    else setPaymentFailed(true);
    router.replace(pathname);
  }, [router, pathname, startActivation]);

  function handleStartUpgrade() {
    if (!token) return;
    setPaymentFailed(false);
    void form.run(async () => {
      try {
        setIntent(await startPremiumUpgrade(token, couponCode.trim() || undefined));
      } catch (err) {
        // Paid already (another tab, or the webhook is late): show the membership, not an error.
        if (err instanceof ApiError && err.code === "ALREADY_ACTIVE") {
          toast.success(COPY.alreadyPremium);
          await refresh();
          return;
        }
        // An older API answered a bad code with just a message: put it on the coupon field.
        if (err instanceof ApiError && err.status === 400 && !err.hasFieldErrors) {
          throw ApiError.validation({ coupon_code: err.message });
        }
        throw err;
      }
    });
  }

  // After paying, the long card form gives way to a short notice and the page stays scrolled
  // down past it. Bring the notice into view and focus it, so screen readers read it out.
  const statusRef = useRef<HTMLDivElement>(null);
  const revealStatus = useRef(false);
  useEffect(() => {
    if (!revealStatus.current || activation === "idle") return;
    revealStatus.current = false;
    revealMessage(statusRef.current);
  }, [activation]);

  function handlePaid() {
    setIntent(null);
    revealStatus.current = true;
    startActivation();
  }

  function handleCancel() {
    // The owner billing page's words (components/billing/MembershipSection), for a member.
    const periodEnd = membership?.current_period_end;
    const until = periodEnd ? `until ${formatBillingDate(periodEnd)}` : "until the end of your current billing period";
    confirm.ask({
      title: "Cancel your membership?",
      body: `You keep Premium ${until}, then your account goes back to free. You can keep your membership any time before then.`,
      confirmLabel: "Cancel membership",
      cancelLabel: "Go back",
      onConfirm: async () => {
        if (!token) return;
        try {
          const next = await cancelPremium(token);
          setMembership(next);
          toast.success(next.cancel_at ? `Your membership ends on ${formatBillingDate(next.cancel_at)}.` : "Your membership is set to end.");
        } catch (err) {
          void refresh();
          throw err;
        }
      },
    });
  }

  async function handleKeep() {
    if (!token) return;
    setKeeping(true);
    try {
      const next = await keepPremium(token);
      setMembership(next);
      toast.success(
        next.current_period_end
          ? `You're keeping your membership. It renews on ${formatBillingDate(next.current_period_end)}.`
          : "You're keeping your membership."
      );
    } catch (err) {
      toast.error(err instanceof ApiError ? err.message : "Couldn't keep your membership. Please try again.");
      void refresh();
    } finally {
      setKeeping(false);
    }
  }

  // Only before the first answer (see usePremiumMembership): a later re-read, e.g. after a
  // session renewal, must not unmount the card form mid-checkout.
  if (loading) return <p className="font-body text-[14px] text-[#596155]">Loading…</p>;

  return (
    <div className="flex flex-col gap-6 max-w-[520px]">
      <h2 className="font-display font-bold text-[24px] text-[#423926]">Membership</h2>

      {!membership ? (
        <Notice tone="danger" role="alert">
          <p>{error}</p>
          <button type="button" onClick={() => void refresh()} className="mt-2 underline font-semibold cursor-pointer">
            {COPY.retry}
          </button>
        </Notice>
      ) : membership.is_premium ? (
        <PremiumPlan membership={membership} keeping={keeping} onCancel={handleCancel} onKeep={() => void handleKeep()} />
      ) : activation !== "idle" ? (
        <div ref={statusRef} tabIndex={-1} className="outline-none">
          <Notice tone="success" role="status">
            {activation === "activating" ? (
              <p>{COPY.activating}</p>
            ) : (
              <>
                <p>{COPY.slow}</p>
                <button type="button" onClick={startActivation} className="mt-2 underline font-semibold cursor-pointer">
                  {COPY.checkAgain}
                </button>
              </>
            )}
          </Notice>
        </div>
      ) : intent ? (
        <PremiumCheckout intent={intent} onBack={() => setIntent(null)} onPaid={handlePaid} />
      ) : (
        <div className={billingCard}>
          {paymentFailed && (
            <Notice tone="danger" role="alert">
              {COPY.paymentFailed}
            </Notice>
          )}
          <ErrorSummary {...form.summary} />
          <p className="font-display font-bold text-[20px] text-[#423926]">$10/month</p>
          <ul className="flex flex-col gap-2">
            {PERKS.map((perk) => (
              <li key={perk} className="font-body text-[14px] text-[#596155] flex gap-2">
                <span className="text-[#2c4a34]">•</span> {perk}
              </li>
            ))}
          </ul>

          {showCoupon ? (
            <FormField
              label={COPY.couponLabel}
              {...form.field("coupon_code")}
              value={couponCode}
              onChange={(e) => {
                setCouponCode(e.target.value);
                form.clearFieldError("coupon_code");
              }}
              placeholder={COPY.couponPlaceholder}
            />
          ) : (
            <button
              type="button"
              onClick={() => setShowCoupon(true)}
              className="self-start font-body text-[13px] text-[#2c4a34] underline hover:opacity-70 transition-opacity cursor-pointer"
            >
              {COPY.couponLabel}
            </button>
          )}

          <button
            type="button"
            onClick={handleStartUpgrade}
            disabled={form.submitting}
            className={primaryButton}
          >
            {form.submitting ? "Starting..." : "Upgrade to Premium"}
          </button>
        </div>
      )}

      {confirm.dialog}
    </div>
  );
}
