"use client";

import Link from "next/link";
import { useMemo, useState, type ReactNode } from "react";
import GoodNewsPanel from "@/components/admin/analytics/GoodNewsPanel";
import PremiumMark from "@/components/admin/PremiumMark";
import Banner from "@/components/admin/look/Banner";
import { BannerNumbers, BusinessCard } from "@/components/admin/look/cards";
import { photoMaps } from "@/components/admin/look/photos";
import { lookText, lookTitle, pillPrimary, pillSecondary, type Tone } from "@/components/admin/look/styles";
import StatCard from "@/components/dashboard/StatCard";
import { linkClass, LoadError, PLANNER_PATH } from "@/components/team/social/shared";
import { daysSeen, getAdminAnalyticsOverview, looksNoClicks, needBoost, type ListingActivity } from "@/lib/admin/analytics";
import { topThree } from "@/lib/admin/goodNews";
import { getListingsBoard } from "@/lib/team/listingsBoard";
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
const SHOWN = 4;
/** The most a group holds, so the fewest and the most viewed don't run into each other. */
const MOST = 15;

/**
 * What shoppers did in the last 30 days, sorted by what to do about it (Tessa, 2026-12-30:
 * every page in the menu should lead to something tangible).
 */
export default function AdminAnalyticsPage() {
  const { data, loading, error, refetch } = useApiResource(getAdminAnalyticsOverview);
  const planner = useApiResource(listSocialBusinesses);
  // How to reach each owner, for the good news.
  const board = useApiResource(getListingsBoard);
  const [telling, setTelling] = useState<number | null>(null);
  const [now] = useState(() => Date.now());
  const today = todayInReno();
  const lastPost = new Map(planner.data?.map(({ id, last_featured }) => [id, last_featured]));

  const photos = useMemo(() => photoMaps(planner.data ?? []).byId, [planner.data]);

  const listings = data?.listings ?? [];
  const boost = needBoost(listings, now).slice(0, MOST);
  const noClicks = looksNoClicks(listings);
  const loved = [...listings].sort((a, b) => b.views + b.clicks - (a.views + a.clicks)).filter(({ clicks }) => clicks > 0).slice(0, MOST);

  const top = topThree(listings);

  /** When it was last posted about, or will be. Nothing if the planner didn't load. */
  function posted(id: number): string | null {
    if (!lastPost.has(id)) return null;
    const day = lastPost.get(id);
    if (!day) return "Never posted about";
    return `${day >= today ? "Post planned" : "Last post"} ${formatDay(day)}`;
  }
  const planned = (id: number) => (lastPost.get(id) ?? "") >= today;

  return (
    <div className="flex flex-col gap-11">
      <Banner
        compact
        eyebrow="Analytics, the last 30 days"
        title={data ? `Shoppers Opened a Listing ${(data.totalsByType.page_view ?? 0).toLocaleString()} Times` : "What Shoppers Did"}
        script="That's Reno, looking close to home."
        photos={["/membership/sierra-water-gardens-shop.jpg"]}
      >
        {data && (
          <BannerNumbers
            numbers={[
              { value: data.totalsByType.website_click ?? 0, label: "went to a website" },
              { value: data.totalsByType.instagram_click ?? 0, label: "went to an Instagram" },
              { value: data.totalsByType.call_click ?? 0, label: "made a call" },
            ]}
          />
        )}
      </Banner>
      {error && <LoadError message={error} retry={refetch} />}
      {loading && !data && <p className={lookText}>Loading…</p>}
      {data && (
        <>
          <Group
            title="Shoppers Love These"
            label={(listing) => (top.has(listing.id) ? "Top 3" : "Loved")}
            tone="gold"
            about="Tell the owner! Good news is a great reason to say hello."
            empty="No clicks yet."
            photos={photos}
            listings={loved}
            detail={(listing) => [`${count(listing.views, "view")}, ${count(listing.clicks, "click")}`]}
            action={(listing) => (
              <>
                <button
                  type="button"
                  aria-expanded={telling === listing.id}
                  aria-label={telling === listing.id ? `Close the message for ${listing.name}` : `Send ${listing.name} the good news`}
                  onClick={() => setTelling(telling === listing.id ? null : listing.id)}
                  disabled={board.loading && !board.data}
                  className={pillSecondary}
                >
                  {telling === listing.id ? "Close" : "Send the Good News"}
                </button>
                <Link href={`/admin/businesses/${listing.id}/analytics`} aria-label={`See ${listing.name}'s numbers`} className={`${linkClass} font-body text-[15px]`}>
                  See their numbers
                </Link>
              </>
            )}
            open={telling}
            panel={(listing) => (
              <GoodNewsPanel
                listing={listing}
                top={top.has(listing.id)}
                owner={board.data?.find(({ business_id }) => business_id === listing.id)}
                onLogged={() => {
                  setTelling(null);
                  board.refetch();
                }}
              />
            )}
          />
          <Group
            title="Give These a Boost"
            label="Boost"
            tone="rust"
            about="One good post can send people their way."
            empty="No live listings have been up for a week yet."
            photos={photos}
            listings={boost}
            detail={(listing) => [`${count(listing.views, "view")} in ${count(daysSeen(listing, now), "day")}`, posted(listing.id)]}
            action={(listing) =>
              planned(listing.id) ? null : (
                <Link href={`${PLANNER_PATH}?new=idea&business=${listing.id}`} aria-label={`Plan a post about ${listing.name}`} className={pillPrimary}>
                  Plan a Post
                </Link>
              )
            }
          />
          <Group
            title="One Small Fix Away"
            label="Fix"
            tone="green"
            about="People stop to look at these. A better main photo, a clearer description or a discount can get the click."
            empty="Every listing with plenty of views is getting clicks too."
            photos={photos}
            listings={noClicks}
            detail={(listing) => [`${count(listing.views, "view")}, no clicks`]}
            action={(listing) => (
              <Link href={`/admin/businesses/${listing.id}`} aria-label={`Improve ${listing.name}'s listing`} className={pillSecondary}>
                Improve the Listing
              </Link>
            )}
          />
          <section aria-labelledby="totals-title" className="flex flex-col gap-3">
            <h3 id="totals-title" className={lookTitle}>
              All Listings Together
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
function Group({ title, label, tone, about, empty, photos, listings, detail, action, open = null, panel }: {
  title: string;
  label: string | ((listing: ListingActivity) => string);
  tone: Tone;
  photos: ReadonlyMap<number, string | null>;
  about: string;
  empty: string;
  listings: ListingActivity[];
  detail: (listing: ListingActivity) => (string | null)[];
  action: (listing: ListingActivity) => ReactNode;
  /** The listing whose `panel` is showing, across the whole row. */
  open?: number | null;
  panel?: (listing: ListingActivity) => ReactNode;
}) {
  const [all, setAll] = useState(false);
  const shown = all ? listings : listings.slice(0, SHOWN);
  return (
    <section aria-label={title} className="flex flex-col gap-3">
      <div>
        <h3 className={lookTitle}>{title}</h3>
        <p className={lookText}>{about}</p>
      </div>
      {listings.length === 0 ? (
        <p className={`${lookText} rounded-[22px] border border-[#dbe0d9] bg-white px-6 py-5`}>{empty}</p>
      ) : (
        <ul className="grid grid-flow-row-dense grid-cols-1 gap-5 sm:grid-cols-2 xl:grid-cols-4">
          {shown.map((listing) => (
            <li key={listing.id} className={open === listing.id ? "col-span-full" : ""}>
              <BusinessCard id={listing.id} url={photos.get(listing.id)} label={typeof label === "string" ? label : label(listing)} tone={tone} wide={open === listing.id}>
                <h4 className="font-body font-bold text-[18px] leading-[1.25] text-[#253022]">
                  {listing.name}
                  <PremiumMark id={listing.id} />
                </h4>
                <p className="flex flex-col font-body text-[15px] text-[#596155]">{detail(listing).map((part) => part && <span key={part}>{part}</span>)}</p>
                <div className="mt-auto flex flex-wrap items-center gap-x-5 gap-y-3 pt-2">{action(listing)}</div>
                {open === listing.id && panel?.(listing)}
              </BusinessCard>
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
