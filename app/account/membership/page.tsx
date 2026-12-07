"use client";

import { useEffect, useState } from "react";
import { usePathname, useRouter } from "next/navigation";
import { useToken } from "@/lib/auth";
import { cancelPremium, keepPremium, formatMembershipDate, startPremiumUpgrade, type StripeIntent } from "@/lib/premium";
import { useConfirm } from "@/components/dashboard/ConfirmDialog";
import { useToast } from "@/components/dashboard/ToastProvider";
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
  kept: "Your membership will continue.",
  cancelled: (date: string) => `Membership cancelled. Premium stays on until ${date}.`,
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

  function handlePaid() {
    setIntent(null);
    startActivation();
  }

  function handleCancel() {
    const renewsAt = membership?.current_period_end;
    confirm.ask({
      title: "Cancel Premium Membership?",
      body: renewsAt
        ? `Premium stays on until ${formatMembershipDate(renewsAt)}, then your account goes back to free. You can keep your membership any time before then.`
        : "Premium stays on until the end of your billing period, then your account goes back to free. You can keep your membership any time before then.",
      confirmLabel: "Cancel Membership",
      cancelLabel: "Keep Premium",
      danger: true,
      onConfirm: async () => {
        if (!token) return;
        try {
          const next = await cancelPremium(token);
          setMembership(next);
          const endsOn = next.cancel_at ?? next.current_period_end;
          toast.success(endsOn ? COPY.cancelled(formatMembershipDate(endsOn)) : "Membership cancelled.");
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
      setMembership(await keepPremium(token));
      toast.success(COPY.kept);
    } catch (err) {
      toast.error(err instanceof ApiError ? err.message : "Something went wrong. Please try again.");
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
      ) : intent ? (
        <PremiumCheckout intent={intent} onBack={() => setIntent(null)} onPaid={handlePaid} />
      ) : (
        <div className="bg-white border border-[#dbe0d9] rounded-[16px] p-6 md:p-8 flex flex-col gap-5">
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
            className="self-start bg-[#2c4a34] rounded-[8px] px-6 py-[12px] font-display font-bold text-[14px] text-white uppercase hover:bg-[#253022] transition-colors cursor-pointer disabled:opacity-60 disabled:cursor-not-allowed"
          >
            {form.submitting ? "Starting..." : "Upgrade to Premium"}
          </button>
        </div>
      )}

      {confirm.dialog}
    </div>
  );
}
