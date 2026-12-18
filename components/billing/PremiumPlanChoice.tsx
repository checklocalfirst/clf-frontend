"use client";

import { useState } from "react";
import { useBusiness } from "@/components/dashboard/BusinessContext";
import { useConfirm } from "@/components/dashboard/ConfirmDialog";
import { useToast } from "@/components/dashboard/ToastProvider";
import SupportLink from "@/components/listing/SupportLink";
import { ApiError } from "@/lib/api";
import { useToken } from "@/lib/auth";
import { formatDay, saveOwnerPlan, viewOwnerPlan, type OwnerPlanView, type PremiumChoice } from "@/lib/premiumChoice";
import { useApiResource } from "@/lib/useApiResource";
import { billingHint, primaryButton } from "./styles";

const choiceButton =
  "rounded-[8px] px-5 py-[10px] font-display font-bold text-[14px] uppercase border transition-colors cursor-pointer aria-disabled:opacity-60 aria-disabled:cursor-not-allowed";

/**
 * Premium owners' "Keep Premium / Switch to Basic" (the same choice as the free-Premium-ending
 * email, so owners can do it themselves any time):
 *  - free: free Premium ends on a date; pick what happens after it (no pick = Keep Premium).
 *  - paid: pays for Premium; Switch to Basic takes effect at the next bill.
 *  - switching: Basic from the next bill; Keep Premium undoes it.
 */
export default function PremiumPlanChoice() {
  const token = useToken();
  const { business } = useBusiness();
  const toast = useToast();
  const confirm = useConfirm();
  const [saving, setSaving] = useState(false);
  const { data: view, error, setData } = useApiResource((t) => viewOwnerPlan(t, business.slug), [business.slug]);

  async function save(choice: PremiumChoice, done: string) {
    if (!token || saving) return;
    setSaving(true);
    try {
      setData(await saveOwnerPlan(token, business.slug, choice));
      toast.success(done);
    } catch (err) {
      toast.error(err instanceof ApiError ? err.message : "That didn't save. Check your connection and try again.");
    } finally {
      setSaving(false);
    }
  }

  if (error) {
    return (
      <p className={billingHint}>
        We couldn&apos;t load your plan options. Refresh the page to try again, or{" "}
        <SupportLink subject="Switch to the Basic plan">email our team</SupportLink>.
      </p>
    );
  }
  if (!view) return <p className={billingHint}>Loading your plan options…</p>;
  return <ChoiceBody view={view} saving={saving} save={save} askSwitch={askSwitch} confirmDialog={confirm.dialog} />;

  function askSwitch(renewsOn: string, prices: OwnerPlanView["prices"]) {
    confirm.ask({
      title: "Switch to Basic?",
      body: `You keep Premium until your next bill on ${formatDay(renewsOn)}. From then on your plan is Basic, ${prices.basic} a month. You can change your mind any time before then.`,
      confirmLabel: "Switch to Basic",
      cancelLabel: "Keep Premium",
      danger: false,
      onConfirm: () => save("basic", "You're switching to Basic."),
    });
  }
}

function ChoiceBody({
  view,
  saving,
  save,
  askSwitch,
  confirmDialog,
}: {
  view: OwnerPlanView;
  saving: boolean;
  save: (choice: PremiumChoice, done: string) => void;
  askSwitch: (renewsOn: string, prices: OwnerPlanView["prices"]) => void;
  confirmDialog: React.ReactNode;
}) {
  const { kind, ends_on: endsOn, renews_on: renewsOn, prices, choice } = view;

  if (kind === "free" && endsOn) {
    const picked = choice ?? "premium";
    const option = (value: PremiumChoice, label: string) => (
      <button
        type="button"
        aria-pressed={picked === value}
        aria-disabled={saving}
        onClick={() => save(value, value === "premium" ? "You're keeping Premium." : "You're switching to Basic.")}
        className={`${choiceButton} ${
          picked === value ? "bg-[#2c4a34] border-[#2c4a34] text-white" : "bg-white border-[#dbe0d9] text-[#2c4a34]"
        }`}
      >
        {label}
      </button>
    );
    return (
      <>
        <p className={billingHint}>
          Your free Premium lasts until {formatDay(endsOn)}. Choose your plan for after that. You can change it any
          time before then.
        </p>
        <div className="flex flex-wrap gap-3">
          {option("premium", `Keep Premium (${prices.premium} a month)`)}
          {option("basic", `Switch to Basic (${prices.basic} a month)`)}
        </div>
        <p className={billingHint}>
          {picked === "premium"
            ? `After ${formatDay(endsOn)} you stay on Premium, and your card is charged ${prices.premium} a month.`
            : `After ${formatDay(endsOn)} your plan is Basic, ${prices.basic} a month.`}
        </p>
      </>
    );
  }

  if (kind === "switching" && endsOn) {
    return (
      <>
        <p className={billingHint}>
          You&apos;re switching to Basic. You keep Premium until {formatDay(endsOn)}, and then pay {prices.basic} a
          month.
        </p>
        <button
          type="button"
          aria-disabled={saving}
          onClick={() => save("premium", "You're keeping Premium.")}
          className={primaryButton}
        >
          Keep Premium instead
        </button>
      </>
    );
  }

  if (kind === "paid" && renewsOn) {
    return (
      <>
        <button
          type="button"
          aria-disabled={saving}
          onClick={() => askSwitch(renewsOn, prices)}
          className={`${choiceButton} self-start bg-white border-[#dbe0d9] text-[#2c4a34]`}
        >
          Switch to Basic
        </button>
        <p className={billingHint}>
          Basic is {prices.basic} a month. You keep Premium until your next bill on {formatDay(renewsOn)}.
        </p>
        {confirmDialog}
      </>
    );
  }

  return (
    <p className={billingHint}>
      To switch to Basic, <SupportLink subject="Switch to the Basic plan">email our team</SupportLink>.
    </p>
  );
}
