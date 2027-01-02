"use client";

import Banner from "@/components/admin/look/Banner";
import Link from "next/link";
import ChangeLogView from "@/components/dashboard/ChangeLogView";

export default function AdminActivityPage() {
  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-col gap-2">
        <Link href="/admin/businesses" className="font-body text-[13px] text-[#b7a78c] hover:text-[#423926] transition-colors w-fit">
          ← Back to Businesses
        </Link>
        <Banner compact title="Activity History" script="Look how much is happening." photos={["/membership/waste-less-shop.jpg"]} photoPosition="50% 50%"><p className="font-body text-[14px]">Every change to a business, newest first.</p></Banner>
      </div>
      <div className="max-w-[880px]"><ChangeLogView /></div>
    </div>
  );
}
