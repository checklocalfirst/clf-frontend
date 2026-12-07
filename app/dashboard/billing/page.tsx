"use client";

import { Suspense, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useAuth, useToken } from "@/lib/auth";
import { useBusiness } from "@/components/dashboard/BusinessContext";
import { upgradeBusinessTier, cancelBusinessTier, deleteMyBusiness } from "@/lib/business-dashboard";
import { useConfirm } from "@/components/dashboard/ConfirmDialog";
import { useToast } from "@/components/dashboard/ToastProvider";
import Notice from "@/components/listing/ui/Notice";
import { ApiError } from "@/lib/api";
import type { BillingStatus } from "@/lib/billing/plans";
import type { Business } from "@/lib/directory";
import { BUSINESS_SIGNUP_HREF } from "@/lib/join-now";
import { readOwnerListing } from "@/lib/listing/types";
import { deleteWarning } from "./deleteWarning";
import UpdateCard from "./UpdateCard";

export default function BillingPage() {
  const token = useToken();
  const router = useRouter();
  const { user, logout } = useAuth();
  const { business, setBusiness, refetch } = useBusiness();
  const toast = useToast();
  const confirm = useConfirm();

  const [upgrading, setUpgrading] = useState(false);
  const [cancelAt, setCancelAt] = useState<string | null>(null);
  const isPremium = business.business_tier === "premium";
  const isAdmin = user?.accountType === "admin";
  const { billing_status: billingStatus, is_comped: isComped } = readOwnerListing(business);
  // Comped plans have no card; awaiting payment finishes at signup; an ended plan has nothing to bill.
  const canUpdateCard = !isComped && (billingStatus === "active" || billingStatus === "past_due");

  const setBillingStatus = (status: BillingStatus) => setBusiness({ ...business, billing_status: status } as Business);

  async function handleUpgrade() {
    if (!token) return;
    setUpgrading(true);
    try {
      const updated = await upgradeBusinessTier(token, business.slug);
      setBusiness(updated);
      toast.success("Upgraded to Premium!");
    } catch (err) {
      if (err instanceof ApiError && err.status === 409) {
        toast.error("This business is already Premium.");
      } else if (err instanceof ApiError && err.status === 402) {
        toast.error("Your card was declined. Update your payment method and try again.");
      } else {
        toast.error(err instanceof ApiError ? err.message : "Couldn't upgrade. Please try again.");
      }
    } finally {
      setUpgrading(false);
    }
  }

  function handleCancelPremium() {
    confirm.ask({
      title: "Cancel Premium?",
      body: "Premium features stay active until the end of your current billing period, then this listing reverts to Basic.",
      confirmLabel: "Cancel Premium",
      onConfirm: async () => {
        if (!token) return;
        const result = await cancelBusinessTier(token, business.slug);
        setCancelAt(result.cancel_at);
        toast.success("Premium set to cancel.");
      },
    });
  }

  function handleDeleteBusiness() {
    confirm.ask({
      title: "Delete this business permanently?",
      body: deleteWarning(business.name, isAdmin),
      confirmLabel: "Delete Everything",
      onConfirm: async () => {
        if (!token) return;
        const { account_deleted } = await deleteMyBusiness(token, business.slug);
        if (account_deleted) {
          await logout();
          router.push("/");
          return;
        }
        // The login was kept: an admin goes back to admin; an owner of another business
        // reloads the dashboard, which then shows that one.
        toast.success("Business deleted.");
        if (isAdmin) router.push("/admin");
        else {
          refetch();
          router.push("/dashboard");
        }
      },
    });
  }

  const updateCard = canUpdateCard && (
    // UpdateCard reads ?update=card, which needs a Suspense boundary to build.
    <Suspense fallback={null}>
      <UpdateCard token={token} businessSlug={business.slug} billingStatus={billingStatus} onSaved={setBillingStatus} />
    </Suspense>
  );

  return (
    <div className="flex flex-col gap-6 max-w-[560px]">
      <h2 className="font-display font-bold text-[24px] text-[#423926]">Billing</h2>

      {/* Past due comes first: the listing is at risk until the card is fixed. */}
      {billingStatus === "past_due" && updateCard}

      {billingStatus === "awaiting_payment" && !isComped && (
        <Notice tone="warning">
          <p>Your listing isn&apos;t visible yet. Add a card to finish signing up.</p>
          <Link href={BUSINESS_SIGNUP_HREF} className="underline font-semibold">
            Finish payment
          </Link>
        </Notice>
      )}

      {!isPremium && (
        <div className="bg-[#faf6e9] border border-[#b7a78c] rounded-[12px] px-5 py-4">
          <p className="font-body text-[13px] text-[#423926]">
            The upgrade from Basic to Premium is a $30 difference.
          </p>
        </div>
      )}

      <div className="bg-white border border-[#dbe0d9] rounded-[16px] p-6 md:p-8 flex flex-col gap-4">
        <p className="font-display font-bold text-[13px] text-[#9ca889] uppercase tracking-widest">Current Plan</p>
        <p className="font-body text-[16px] text-[#423926]">
          {isPremium ? "Premium" : "Basic"}
          {cancelAt ? ` — reverts to Basic on ${new Date(cancelAt).toLocaleDateString()}.` : "."}
        </p>

        {!isPremium && (
          <>
            <button
              type="button"
              onClick={handleUpgrade}
              disabled={upgrading}
              className="self-start bg-[#2c4a34] rounded-[8px] px-6 py-[12px] font-display font-bold text-[14px] text-white uppercase hover:bg-[#253022] transition-colors cursor-pointer disabled:opacity-60 disabled:cursor-not-allowed"
            >
              {upgrading ? "Upgrading..." : "Upgrade to Premium"}
            </button>
            <p className="font-body text-[12px] text-[#596155]">
              The prorated difference is charged to your card right away — $30.
            </p>
          </>
        )}

        {isPremium && !cancelAt && (
          <button
            type="button"
            onClick={handleCancelPremium}
            className="self-start font-display font-bold text-[13px] text-red-600 uppercase hover:text-red-700 transition-colors cursor-pointer"
          >
            Cancel Premium
          </button>
        )}
      </div>

      {billingStatus !== "past_due" && updateCard}

      <div className="bg-white border border-red-200 rounded-[16px] p-6 md:p-8 flex flex-col gap-4">
        <p className="font-display font-bold text-[13px] text-red-600 uppercase tracking-widest">Danger Zone</p>
        <p className="font-body text-[13px] text-[#596155]">{deleteWarning(business.name, isAdmin)}</p>
        <button
          type="button"
          onClick={handleDeleteBusiness}
          className="self-start border border-red-300 text-red-600 rounded-[8px] px-6 py-[12px] font-display font-bold text-[14px] uppercase hover:bg-red-50 transition-colors cursor-pointer"
        >
          Delete Business
        </button>
      </div>

      {confirm.dialog}
    </div>
  );
}
