import Link from "next/link";
import type { BillingStatus } from "@/lib/billing/plans";
import { UPDATE_CARD_HREF } from "@/lib/billing/business";
import { BUSINESS_SIGNUP_HREF } from "@/lib/join-now";

const BANNERS: Partial<Record<BillingStatus, { text: string; cta: string; href: string; tone: string }>> = {
  // The signup page resumes a signed-in owner who hasn't paid at the plan step.
  awaiting_payment: {
    text: "Your listing isn't visible yet. Add a payment method to finish signing up.",
    cta: "Finish payment",
    href: BUSINESS_SIGNUP_HREF,
    tone: "bg-[#faf6e9] border-[#b7a78c] text-[#423926]",
  },
  past_due: {
    text: "Your last payment didn't go through. Update your card to keep your listing active.",
    cta: "Update card",
    // Opens the card form on the billing page.
    href: UPDATE_CARD_HREF,
    tone: "bg-red-50 border-red-200 text-red-800",
  },
  canceled: {
    text: "Your membership has ended, so your listing isn't shown to shoppers.",
    cta: "See billing",
    href: "/dashboard/billing",
    tone: "bg-red-50 border-red-200 text-red-800",
  },
};

/** A banner on the dashboard home when billing needs the owner's attention. */
export default function BillingBanner({ status }: { status: BillingStatus }) {
  const banner = BANNERS[status];
  if (!banner) return null;
  return (
    <div
      role="status"
      className={`rounded-[12px] border px-5 py-4 flex flex-col sm:flex-row sm:items-center gap-3 sm:justify-between ${banner.tone}`}
    >
      <p className="font-body text-[14px]">{banner.text}</p>
      <Link
        href={banner.href}
        className="self-start sm:self-auto whitespace-nowrap bg-[#2c4a34] text-white rounded-[8px] px-5 py-3 font-display font-bold text-[14px] hover:bg-[#253022]"
      >
        {banner.cta}
      </Link>
    </div>
  );
}
