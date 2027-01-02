"use client";

import Link from "next/link";
import { PhotoCard } from "@/components/admin/look/cards";
import { useBusinessPhotos } from "@/components/admin/look/photos";
import { lookText, lookTitle, pillSecondary } from "@/components/admin/look/styles";
import { LoadError } from "@/components/team/social/shared";
import { getAdminAnalyticsOverview } from "@/lib/admin/analytics";
import { useApiResource } from "@/lib/useApiResource";

const SHOWN = 5;

/** The businesses shoppers looked at most lately. */
export default function MostActive() {
  const overview = useApiResource(getAdminAnalyticsOverview);
  const photos = useBusinessPhotos();
  const top = overview.data?.topBusinesses.slice(0, SHOWN) ?? [];

  return (
    <section aria-labelledby="active-title" className="flex flex-col gap-4">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h3 id="active-title" className={lookTitle}>
            Who Shoppers Are Looking At
          </h3>
          <p className={lookText}>Views and clicks, last 30 days</p>
        </div>
        <Link href="/admin/analytics" className={pillSecondary}>
          See Analytics
        </Link>
      </div>
      {overview.error && <LoadError message={overview.error} retry={overview.refetch} />}
      {overview.loading && !overview.data && <p className={lookText}>Loading…</p>}
      {overview.data && top.length === 0 && <p className={lookText}>No activity yet.</p>}
      <ol className="grid grid-cols-2 gap-4 md:grid-cols-3 xl:grid-cols-5">
        {top.map(({ business, total }) => (
          <li key={business.slug}>
            <Link href={`/businesses/${business.slug}`} className="group block">
              <PhotoCard url={photos.bySlug.get(business.slug) ?? null} tone="green" short>
                <span className="group-hover:underline">{business.name}</span>
                <span className="block text-[14px] tabular-nums">{total.toLocaleString()}</span>
              </PhotoCard>
            </Link>
          </li>
        ))}
      </ol>
    </section>
  );
}
