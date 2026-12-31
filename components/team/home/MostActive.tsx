"use client";

import Link from "next/link";
import PremiumMark from "@/components/admin/PremiumMark";
import { LoadError, linkClass, sectionTitle } from "@/components/team/social/shared";
import { getAdminAnalyticsOverview } from "@/lib/admin/analytics";
import { useApiResource } from "@/lib/useApiResource";

const card = "bg-white border border-[#dbe0d9] rounded-[16px] p-5 md:p-6 flex flex-col gap-3 min-w-0";
const SHOWN = 5;

/** The businesses shoppers looked at most lately. */
export default function MostActive() {
  const overview = useApiResource(getAdminAnalyticsOverview);
  const top = overview.data?.topBusinesses.slice(0, SHOWN) ?? [];
  const most = Math.max(1, ...top.map(({ total }) => total));

  return (
    <section aria-labelledby="active-title" className={card}>
      <div>
        <h3 id="active-title" className={sectionTitle}>
          Most active businesses
        </h3>
        <p className="font-body text-[14px] text-[#596155]">Views and clicks, last 30 days</p>
      </div>
      {overview.error && <LoadError message={overview.error} retry={overview.refetch} />}
      {overview.loading && !overview.data && <p className="font-body text-[14px] text-[#596155]">Loading…</p>}
      {overview.data && top.length === 0 && <p className="font-body text-[14px] text-[#596155]">No activity yet.</p>}
      <ol className="flex flex-col gap-3">
        {top.map(({ business, total }) => (
          <li key={business.slug} className="font-body text-[14px] text-[#253022]">
            <div className="flex items-baseline justify-between gap-3">
              <span>
                <Link href={`/businesses/${business.slug}`} className="hover:underline">
                  {business.name}
                </Link>
                <PremiumMark slug={business.slug} />
              </span>
              <span className="font-semibold tabular-nums">{total.toLocaleString()}</span>
            </div>
            <div aria-hidden className="mt-1 h-[8px] rounded-r-[4px] bg-[#2c4a34]" style={{ width: `${(total / most) * 100}%` }} />
          </li>
        ))}
      </ol>
      <Link href="/admin/analytics" className={`${linkClass} w-fit font-body text-[14px]`}>
        See more in Analytics
      </Link>
    </section>
  );
}
