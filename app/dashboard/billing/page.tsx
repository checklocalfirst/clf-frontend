"use client";

import { useRouter } from "next/navigation";
import { useAuth, useToken } from "@/lib/auth";
import { useBusiness } from "@/components/dashboard/BusinessContext";
import { deleteMyBusiness } from "@/lib/business-dashboard";
import { useConfirm } from "@/components/dashboard/ConfirmDialog";
import { useToast } from "@/components/dashboard/ToastProvider";
import BillingPlan from "@/components/billing/BillingPlan";
import PaymentMethodSection from "@/components/billing/PaymentMethodSection";
import { deleteWarning } from "./deleteWarning";

export default function BillingPage() {
  const token = useToken();
  const router = useRouter();
  const { user, logout } = useAuth();
  const { business, refetch } = useBusiness();
  const isAdmin = user?.accountType === "admin";
  const toast = useToast();
  const confirm = useConfirm();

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

  return (
    <div className="flex flex-col gap-6 max-w-[560px]">
      <h2 className="font-display font-bold text-[24px] text-[#423926]">Billing</h2>

      {/* The card first, so a failed payment is the first thing an owner sees here; then
          your plan (upgrade) and membership (renews / cancel / keep): components/billing. */}
      <PaymentMethodSection />
      <BillingPlan />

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
