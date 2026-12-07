"use client";

import { useEffect, useRef, useState } from "react";
import { useBusiness } from "@/components/dashboard/BusinessContext";
import { useConfirm } from "@/components/dashboard/ConfirmDialog";
import { useToast } from "@/components/dashboard/ToastProvider";
import Notice from "@/components/listing/ui/Notice";
import SupportLink from "@/components/listing/SupportLink";
import { revealMessage } from "@/lib/a11y/revealMessage";
import { ApiError } from "@/lib/api";
import { useToken } from "@/lib/auth";
import {
  planLabel,
  previewPremiumUpgrade,
  upgradeConfirmText,
  upgradeToPremium,
  waitForPlan,
  type Membership,
  type UpgradePreview,
} from "@/lib/billing/membership";
import { formatCents, PLANS, type BillingStatus, type Plan } from "@/lib/billing/plans";
import { getMyBusiness } from "@/lib/business-dashboard";
import { billingCard, billingHint, billingLabel, primaryButton } from "./styles";

/** checking: reading the amount due. paid: upgraded, reading the plan back. unconfirmed: still Basic after every read. */
type UpgradeStep = "idle" | "checking" | "paid" | "unconfirmed";

/**
 * "Your plan": the plan and its price, and how to change it.
 *  - Basic: "Upgrade to Premium". A confirm step shows the exact amount due today (Stripe's
 *    own preview) before anything is charged; after upgrading, "Premium turns on in a moment"
 *    (with "Payment received" when something was charged) until the plan reads Premium
 *    (polled through sync, so it never waits on the webhook).
 *  - Premium: there is no self-serve switch to Basic yet, so one line points to our team.
 *  - Complimentary or ended: no billed plan to change here; our team can help.
 */
export default function PlanSection({
  plan,
  status,
  isComped,
  membership,
  onMembership,
}: {
  plan: Plan;
  status: BillingStatus;
  isComped: boolean;
  /** Null until it has loaded from Stripe; the upgrade button waits for it. */
  membership: Membership | null;
  onMembership: (membership: Membership) => void;
}) {
  const token = useToken();
  const { business, setBusiness } = useBusiness();
  const toast = useToast();
  const confirm = useConfirm();
  const [step, setStep] = useState<UpgradeStep>("idle");
  // False when the preview said nothing was due (a promotion or credit covered it).
  const [charged, setCharged] = useState(true);

  /** Reloads the business, so every dashboard page sees the plan the API now has. */
  async function refreshBusiness() {
    if (token) setBusiness(await getMyBusiness(token));
  }

  async function finishUpgrade() {
    if (!token) return;
    setStep("paid");
    const upgraded = await waitForPlan(token, business.slug, "premium");
    if (!upgraded) {
      setStep("unconfirmed");
      return;
    }
    onMembership(upgraded);
    await refreshBusiness();
    setStep("idle");
    toast.success("You're on Premium.");
  }

  async function confirmUpgrade(preview: UpgradePreview | null) {
    if (!token) return;
    try {
      await upgradeToPremium(token, business.slug, preview?.proration_date);
    } catch (err) {
      // These close the dialog: trying again as-is can't help.
      if (err instanceof ApiError && err.status === 402) {
        toast.error("Your card was declined, so nothing was charged. Update your card, then try again.");
        return;
      }
      if (err instanceof ApiError && err.code === "PREVIEW_EXPIRED") {
        toast.error("The amount due has changed. Choose Upgrade to Premium again to see it.");
        return;
      }
      if (err instanceof ApiError && err.status === 409) {
        toast.error(err.message);
        await refreshBusiness();
        return;
      }
      throw err; // the dialog shows the message and stays open for a retry
    }
    // Without a preview the amount is unknown, so assume it was charged (the confirm step said so).
    setCharged(!preview || preview.amount_due_cents > 0);
    void finishUpgrade();
  }

  async function startUpgrade() {
    if (!token || step === "checking") return;
    setStep("checking");
    let preview: UpgradePreview | null = null;
    try {
      preview = await previewPremiumUpgrade(token, business.slug);
    } catch (err) {
      if (err instanceof ApiError && err.status === 409) {
        // Already Premium, or set to end: nothing to confirm. Show the real state instead.
        setStep("idle");
        toast.error(err.message);
        await refreshBusiness();
        return;
      }
      // No preview (Stripe or the network): confirm with the honest "prorated, up to" wording.
    }
    setStep("idle");
    const { body, confirmLabel } = upgradeConfirmText(preview);
    confirm.ask({
      title: "Upgrade to Premium?",
      body,
      confirmLabel,
      cancelLabel: "Not now",
      danger: false,
      onConfirm: () => confirmUpgrade(preview),
    });
  }

  // Until the plan reads Premium; then the plan line says it, so the message goes.
  const waitingForPremium = (step === "paid" || step === "unconfirmed") && plan !== "premium";

  // Paying removes the Upgrade button that had focus (the dialog can't hand it back), so
  // focus the notice in its place: screen readers read it out. When the plan then reads
  // Premium the notice goes too, so focus moves to the plan line, which now says so.
  const noticeRef = useRef<HTMLDivElement>(null);
  const planLineRef = useRef<HTMLParagraphElement>(null);
  const wasWaiting = useRef(false);
  useEffect(() => {
    if (waitingForPremium) revealMessage(noticeRef.current, "nearest");
    else if (wasWaiting.current && document.activeElement === document.body) planLineRef.current?.focus();
    wasWaiting.current = waitingForPremium;
  }, [waitingForPremium]);
  const cancelPending = Boolean(membership?.cancel_at);
  const canUpgrade = plan === "basic" && !isComped && status === "active" && membership !== null && !cancelPending;

  function planChange() {
    if (waitingForPremium) return null;
    if (status === "canceled") {
      return (
        <p className={billingHint}>
          Your membership has ended, so your listing isn&apos;t shown on Check Local First. To start again,{" "}
          <SupportLink subject="Restart my membership">email our team</SupportLink>.
        </p>
      );
    }
    if (isComped) {
      return (
        <p className={billingHint}>
          To change your plan, <SupportLink subject="Change my plan">email our team</SupportLink>.
        </p>
      );
    }
    if (plan === "premium") {
      return (
        <p className={billingHint}>
          Switching to Basic isn&apos;t available on this page yet. To switch,{" "}
          <SupportLink subject="Switch to the Basic plan">email our team</SupportLink>.
        </p>
      );
    }
    if (canUpgrade || step === "checking") {
      return (
        <>
          {/* aria-disabled, not disabled, while checking: a disabled button loses focus, and then
              the dialog can't hand it back when "Not now" is pressed. */}
          <button type="button" onClick={startUpgrade} aria-disabled={step === "checking"} className={primaryButton}>
            {step === "checking" ? "Checking the price…" : "Upgrade to Premium"}
          </button>
          <p className={billingHint}>
            {PLANS.premium.blurb} for {formatCents(PLANS.premium.monthlyCents)} a month. You&apos;ll see the exact
            amount due today before anything is charged.
          </p>
        </>
      );
    }
    if (cancelPending) return <p className={billingHint}>To upgrade to Premium, keep your membership first.</p>;
    if (status === "past_due") return <p className={billingHint}>To upgrade to Premium, update your card first.</p>;
    return null;
  }

  return (
    <section className={billingCard} aria-labelledby="billing-plan">
      <h3 id="billing-plan" className={billingLabel}>
        Your plan
      </h3>
      <p ref={planLineRef} tabIndex={-1} className="font-body text-[16px] text-[#423926] outline-none">
        {isComped ? `${PLANS[plan].name} · complimentary` : planLabel(plan)}
      </p>

      {waitingForPremium && (
        <div ref={noticeRef} tabIndex={-1} className="outline-none">
          <Notice tone="success" role="status">
            {charged && "Payment received. "}Premium turns on in a moment.
            {step === "unconfirmed" && " If this page still says Basic, refresh it."}
          </Notice>
        </div>
      )}

      {planChange()}

      {confirm.dialog}
    </section>
  );
}
