"use client";

import Link from "next/link";
import { useState, type ReactNode } from "react";
import PremiumMark from "@/components/admin/PremiumMark";
import StatCard from "@/components/dashboard/StatCard";
import { LoadError, PLANNER_PATH, primaryButton, secondaryButton, sectionTitle } from "@/components/team/social/shared";
import { daysSeen, getAdminAnalyticsOverview, looksNoClicks, needBoost, type ListingActivity } from "@/lib/admin/analytics";
import { formatDay, listSocialBusinesses, todayInReno } from "@/lib/team/socialPlanner";
import { useApiResource } from "@/lib/useApiResource";

const EVENT_LABEL: Record<string, string> = {
  page_view: "Views",
  website_click: "Website clicks",
  call_click: "Calls",
  email_click: "Emails",
  address_click: "Directions",
  hours_click: "Hours opened",
  discount_click: "Discounts shown",
  instagram_click: "Instagram clicks",
  facebook_click: "Facebook clicks",
  yelp_click: "Yelp clicks",
};
const SHOWN = 5;
/** The most a group holds, so the fewest and the most viewed don't run into each other. */
const MOST = 15;
const quiet = "font-body text-[14px] text-[#596155]";

/**
 * What shoppers did in the last 30 days, sorted by what to do about it (Tessa, 2026-12-30:
 * every page in the menu should lead to something tangible).
 */
export default function AdminAnalyticsPage() {
  const { data, loading, error, refetch } = useApiResource(getAdminAnalyticsOverview);
  const planner = useApiResource(listSocialBusinesses);
  const [now] = useState(() => Date.now());
  const today = todayInReno();
  const lastPost = new Map(planner.data?.map(({ id, last_featured }) => [id, last_featured]));

  const listings = data?.listings ?? [];
  const boost = needBoost(listings, now).slice(0, MOST);
  const noClicks = looksNoClicks(listings);
  const loved = [...listings].sort((a, b) => b.views + b.clicks - (a.views + a.clicks)).filter(({ clicks }) => clicks > 0).slice(0, MOST);

  /** When it was last posted about, or will be. Nothing if the planner didn't load. */
  function posted(id: number): string | null {
    if (!lastPost.has(id)) return null;
    const day = lastPost.get(id);
    if (!day) return "Never posted about";
    return `${day >= today ? "Post planned" : "Last post"} ${formatDay(day)}`;
  }
  const planned = (id: number) => (lastPost.get(id) ?? "") >= today;

  return (
    <div className="flex flex-col gap-8">
      <div className="flex flex-col gap-2">
        <h2 className="font-display font-bold text-[24px] text-[#423926]">Analytics</h2>
        <p className={quiet}>What shoppers did on listings in the last 30 days, and what you can do about it.</p>
      </div>
      {error && <LoadError message={error} retry={refetch} />}
      {loading && !data && <p className={quiet}>Loading…</p>}
      {data && (
        <>
          <Group
            title="Could use a boost"
            about="These live listings get the fewest views. A post on Instagram can send people their way."
            empty="No live listings have been up for a week yet."
            listings={boost}
            detail={(listing) => [`${count(listing.views, "view")} in ${count(daysSeen(listing, now), "day")}`, posted(listing.id)]}
            action={(listing) =>
              planned(listing.id) ? null : (
                <Link href={`${PLANNER_PATH}?new=idea&business=${listing.id}`} aria-label={`Plan a post about ${listing.name}`} className={primaryButton}>
                  Plan a post
                </Link>
              )
            }
          />
          <Group
            title="Looked at, but no clicks"
            about="People open these listings and leave. A better main photo, a clearer description or a discount can help."
            empty="Every listing with plenty of views is getting clicks too."
            listings={noClicks}
            detail={(listing) => [`${count(listing.views, "view")}, no clicks`]}
            action={(listing) => (
              <Link href={`/admin/businesses/${listing.id}`} aria-label={`Improve ${listing.name}'s listing`} className={secondaryButton}>
                Improve listing
              </Link>
            )}
          />
          <Group
            title="Shoppers love these"
            about="Good news to share with the owner, and good examples to show a business you're signing up."
            empty="No clicks yet."
            listings={loved}
            detail={(listing) => [`${count(listing.views, "view")}, ${count(listing.clicks, "click")}`]}
            action={(listing) => (
              <Link href={`/admin/businesses/${listing.id}/analytics`} aria-label={`See ${listing.name}'s numbers`} className={secondaryButton}>
                See their numbers
              </Link>
            )}
          />
          <section aria-labelledby="totals-title" className="flex flex-col gap-3">
            <h3 id="totals-title" className={sectionTitle}>
              All listings together
            </h3>
            <div className="grid grid-cols-2 gap-4 md:grid-cols-3 2xl:grid-cols-5">
              {Object.keys(EVENT_LABEL)
                .filter((type) => type in data.totalsByType)
                .map((type) => (
                  <StatCard key={type} label={EVENT_LABEL[type]} value={(data.totalsByType[type as keyof typeof data.totalsByType] ?? 0).toLocaleString()} />
                ))}
            </div>
          </section>
        </>
      )}
    </div>
  );
}

const count = (n: number, one: string) => `${n.toLocaleString()} ${n === 1 ? one : `${one}s`}`;

/** Listings in one situation, each with the one thing to do about it. Starts with five. */
function Group({ title, about, empty, listings, detail, action }: {
  title: string;
  about: string;
  empty: string;
  listings: ListingActivity[];
  detail: (listing: ListingActivity) => (string | null)[];
  action: (listing: ListingActivity) => ReactNode;
}) {
  const [all, setAll] = useState(false);
  const shown = all ? listings : listings.slice(0, SHOWN);
  return (
    <section aria-label={title} className="flex flex-col gap-3">
      <div>
        <h3 className={sectionTitle}>{title}</h3>
        <p className={quiet}>{about}</p>
      </div>
      {listings.length === 0 ? (
        <p className={`${quiet} rounded-[16px] border border-[#dbe0d9] bg-white px-6 py-5`}>{empty}</p>
      ) : (
        <ul className="overflow-hidden rounded-[16px] border border-[#dbe0d9] bg-white">
          {shown.map((listing) => (
            <li
              key={listing.id}
              className="flex flex-col gap-3 border-b border-[#ecece6] px-4 py-4 last:border-b-0 md:grid md:grid-cols-[minmax(0,1.2fr)_minmax(0,1.4fr)_auto] md:items-center md:gap-6 md:px-6"
            >
              <span className="font-display font-bold text-[16px] text-[#253022]">
                {listing.name}
                <PremiumMark id={listing.id} />
              </span>
              <span className="flex flex-wrap gap-x-6 font-body text-[14px] text-[#423926]">
                {detail(listing).map((part) => part && <span key={part}>{part}</span>)}
              </span>
              <span className="flex md:justify-end">{action(listing)}</span>
            </li>
          ))}
        </ul>
      )}
      {listings.length > SHOWN && !all && (
        <button type="button" onClick={() => setAll(true)} className="w-fit cursor-pointer font-body text-[14px] text-[#2c4a34] underline hover:text-[#253022]">
          Show {listings.length - SHOWN} more
        </button>
      )}
    </section>
  );
}
