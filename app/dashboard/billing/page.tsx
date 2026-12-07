"use client";

import { useRouter } from "next/navigation";
import { useAuth, useToken } from "@/lib/auth";
import { useBusiness } from "@/components/dashboard/BusinessContext";
import { deleteMyBusiness } from "@/lib/business-dashboard";
import { useConfirm } from "@/components/dashboard/ConfirmDialog";
import BillingPlan from "@/components/billing/BillingPlan";

export default function BillingPage() {
  const token = useToken();
  const router = useRouter();
  const { logout } = useAuth();
  const { business } = useBusiness();
  const confirm = useConfirm();

  function handleDeleteBusiness() {
    confirm.ask({
      title: "Delete this business permanently?",
      body: `This deletes "${business.name}", all of its services, photos, and discounts, and your owner login — permanently. This cannot be undone.`,
      confirmLabel: "Delete Everything",
      onConfirm: async () => {
        if (!token) return;
        await deleteMyBusiness(token, business.slug);
        await logout();
        router.push("/");
      },
    });
  }

  return (
    <div className="flex flex-col gap-6 max-w-[560px]">
      <h2 className="font-display font-bold text-[24px] text-[#423926]">Billing</h2>

      {/* Your plan (upgrade) and Membership (renews / cancel / keep): components/billing. */}
      <BillingPlan />

      <div className="bg-white border border-red-200 rounded-[16px] p-6 md:p-8 flex flex-col gap-4">
        <p className="font-display font-bold text-[13px] text-red-600 uppercase tracking-widest">Danger Zone</p>
        <p className="font-body text-[13px] text-[#596155]">
          Permanently delete this business listing, its services, photos, discounts, and your owner login.
        </p>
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
