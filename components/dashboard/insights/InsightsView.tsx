"use client";

import { useState, type ReactNode } from "react";
import { total, viewsByWeekday, type InsightAction, type Insights } from "@/lib/insights";
import { nextStepTips, tipsFor } from "@/lib/insightTips";
import type { OwnerListing } from "@/lib/listing/types";
import { formatShort } from "@/lib/team/socialPlanner";
import { useApiResource } from "@/lib/useApiResource";
import type { ViewSource } from "@/lib/visitSource";
import ActivityChart, { count, STEPS_COLOR, VIEWS_COLOR } from "./ActivityChart";
import InsightTips from "./InsightTips";

const RANGES = [
  { label: "7 days", days: 7, before: "7 days before" },
  { label: "30 days", days: 30, before: "30 days before" },
  { label: "3 months", days: 91, before: "3 months before" },
  { label: "12 months", days: 365, before: "12 months before" },
];

/** What shoppers did, in the owner's words. */
const ACTION_LABEL: Record<InsightAction, string> = {
  website_click: "Went to your website",
  call_click: "Tapped to call you",
  email_click: "Tapped to email you",
  address_click: "Got directions",
  hours_click: "Checked your hours",
  save: "Saved you to their favorites",
  discount_click: "Opened your discount",
  instagram_click: "Went to your Instagram",
  facebook_click: "Went to your Facebook",
  yelp_click: "Went to your Yelp page",
};

const SOURCE_LABEL: Record<ViewSource, string> = {
  search: "Searching on Check Local First",
  category: "Browsing a category",
  home: "Our home page",
  listing: "Another business's listing",
  site: "Another page on our site",
  web_search: "Google or another web search",
  social: "Social media",
  other_site: "Another website",
  direct: "Your link, opened directly",
};

const card = "min-w-0 rounded-[16px] border border-[#dbe0d9] bg-white p-5 sm:p-7 flex flex-col gap-5";
const quiet = "font-body text-[14px] text-[#596155]";

/**
 * One business's numbers, for its owner and for admins: how many people looked, what they did
 * next, how they found it and what they were searching for.
 */
export default function InsightsView({ load, slug, listing }: {
  load: (token: string, days: number) => Promise<Insights>;
  /** Whose numbers. */
  slug: string;
  /** The owner's own listing, for tips that lead to their pages. Left out for our team. */
  listing?: OwnerListing;
}) {
  const [range, setRange] = useState(RANGES[1]);
  const { data, loading, error, refetch } = useApiResource<{ range: typeof range; insights: Insights }>(
    async (token) => ({ range, insights: await load(token, range.days) }),
    [slug, range]
  );

  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <h2 className="font-display font-bold text-[24px] text-[#253022]">Analytics</h2>
        <div role="group" aria-label="How far back" className="flex flex-wrap gap-2">
          {RANGES.map((option) => (
            <button
              key={option.days}
              type="button"
              aria-pressed={range === option}
              onClick={() => setRange(option)}
              className={`cursor-pointer rounded-full border px-4 py-2 font-body text-[14px] font-medium transition-colors ${
                range === option ? "border-[#2c4a34] bg-[#2c4a34] text-white" : "border-[#dbe0d9] bg-white text-[#423926] hover:border-[#b7a78c]"
              }`}
            >
              {option.label}
            </button>
          ))}
        </div>
      </div>

      {error && (
        <div role="alert" className={`${card} items-start`}>
          <p className={quiet}>{error}</p>
          <button type="button" onClick={refetch} className="cursor-pointer font-body text-[14px] text-[#2c4a34] underline">
            Try again
          </button>
        </div>
      )}
      {loading && !data && <p className={quiet}>Loading your numbers…</p>}
      {data && (
        <div className={`flex flex-col gap-6 ${loading ? "opacity-60" : ""}`}>
          <Numbers insights={data.insights} before={data.range.before} slug={slug} listing={listing} />
        </div>
      )}
    </div>
  );
}

function Numbers({ insights, before, slug, listing }: { insights: Insights; before: string; slug: string; listing?: OwnerListing }) {
  const { views, actions, searches, sources, our_instagram: ours } = insights;
  const steps = total(actions);
  const was = insights.before;
  const weekdays = viewsByWeekday(insights.days);
  const shared = [
    ours.stories > 0 && `${count(ours.stories, "time")} in our stories`,
    ours.posts > 0 && `${count(ours.posts, "time")} in our posts`,
  ].filter(Boolean);

  return (
    <>
      <dl className="grid grid-cols-2 gap-4 xl:grid-cols-4">
        <Tile label="Views" value={views} hint="Times your listing was opened" was={was && was.views} before={before} />
        <Tile label="Next steps" value={steps} hint="Clicks, calls, saves and more" was={was && total(was.actions)} before={before} />
        <Tile label="Searches" value={searches.shown} hint="Searches you came up in" since={searches.since} first={insights.days[0].day} />
        <Tile label="Saved by" value={insights.saved_now} hint="People with you in their favorites" />
      </dl>

      {listing?.business_tier === "premium" && (
        <section aria-label="Tag us and we'll share you" className={`${card} font-body text-[16px] text-[#253022]`}>
          <Title>Tag us and we&apos;ll share you</Title>
          <p>
            Want us to share a post to our stories? Tag <OurInstagram>@checklocalfirstreno</OurInstagram> in it. It puts you in front of our followers.
          </p>
          <p>We&apos;d love it if you shared our posts too. A rising tide lifts all ships!</p>
        </section>
      )}

      <InsightTips
        title="Tips to boost your numbers"
        about="Picked from what people are doing on your listing."
        tips={tipsFor(insights, listing)}
        slug={slug}
        forOwner={!!listing}
      />

      <section aria-label="Over time" className={card}>
        <Title>Over time</Title>
        {views + steps > 0 ? <ActivityChart days={insights.days} /> : <p className={quiet}>Your views will show here as people find you.</p>}
      </section>

      <div className="grid gap-6 xl:grid-cols-2">
        <section aria-label="What shoppers did next" className={card}>
          <Title about={views >= 20 && steps > 0 && views / steps >= 1.5 ? `About 1 in every ${Math.round(views / steps)} views led to a next step.` : "The ways people reach out after they look."}>
            What shoppers did next
          </Title>
          <Bars rows={rowsOf(actions, ACTION_LABEL)} color={STEPS_COLOR} empty="Calls, website visits, directions and saves will show here." />
        </section>

        <section aria-label="How people found you" className={card}>
          <Title about={total(sources) > 0 ? "Do more of what's at the top. It's already working." : undefined}>How people found you</Title>
          <Bars rows={rowsOf(sources, SOURCE_LABEL)} color={VIEWS_COLOR} empty="We've just started counting this. It fills in with your next views." />
        </section>
      </div>

      <InsightTips
        title="Tips to turn looks into customers"
        about="Small things that help people go from seeing your listing to calling or stopping by."
        tips={nextStepTips(insights, listing)}
        slug={slug}
        forOwner={!!listing}
      />

      <section aria-label="What people were searching for" className={card}>
        <Title about="Searches your listing came up in. These are your customers' own words, so try them in your social media posts.">What people were searching for</Title>
        {searches.top.length > 0 ? (
          <table className="w-full border-collapse text-left">
            <thead>
              <tr className={quiet}>
                <th className="pb-2 pr-4 font-semibold">They typed</th>
                <th className="pb-2 pr-4 text-right font-semibold">You came up</th>
                <th className="pb-2 text-right font-semibold">Opened yours</th>
              </tr>
            </thead>
            <tbody>
              {searches.top.map(({ query, shown, opened }) => (
                <tr key={query} className="border-t border-[#ecece6] font-body text-[14px] text-[#253022]">
                  <td className="py-3 pr-4 font-medium [overflow-wrap:anywhere]">{query}</td>
                  <td className="py-3 pr-4 text-right tabular-nums">{shown.toLocaleString()}</td>
                  <td className="py-3 text-right tabular-nums">{opened.toLocaleString()}</td>
                </tr>
              ))}
            </tbody>
          </table>
        ) : (
          <p className={quiet}>The words people type will show here once you come up in a search.</p>
        )}
      </section>

      {weekdays && (
        <section aria-label="Your busiest days" className={card}>
          <Title about="When people look at your listing. A good time to post on social media or run a special.">Your busiest days</Title>
          <Bars rows={weekdays.map(({ day, views: n }) => ({ label: day, n }))} color={VIEWS_COLOR} empty="" />
        </section>
      )}

      {shared.length > 0 && (
        <section aria-label="Shared by Check Local First" className={card}>
          <Title>Shared by Check Local First</Title>
          <p className={quiet}>
            We put you in front of our followers on{" "}
            <OurInstagram>Instagram</OurInstagram>{" "}
            {shared.join(" and ")}.
          </p>
        </section>
      )}

      <p className={quiet}>
        We count visits, never who made them. Your own visits on this device are left out.
      </p>
    </>
  );
}

function OurInstagram({ children }: { children: ReactNode }) {
  return (
    <a href="https://www.instagram.com/checklocalfirstreno/" target="_blank" rel="noopener noreferrer" className="text-[#2c4a34] underline">
      {children}
    </a>
  );
}

function rowsOf<K extends string>(counts: Partial<Record<K, number>>, labels: Record<K, string>) {
  return (Object.keys(labels) as K[])
    .map((key) => ({ label: labels[key], n: counts[key] ?? 0 }))
    .filter(({ n }) => n > 0)
    .sort((a, b) => b.n - a.n);
}

function Title({ children, about }: { children: ReactNode; about?: string }) {
  return (
    <div className="flex flex-col gap-1">
      <h3 className="font-display font-bold text-[20px] text-[#253022]">{children}</h3>
      {about && <p className={quiet}>{about}</p>}
    </div>
  );
}

function Tile({ label, value, hint, was, before, since, first }: {
  label: string;
  value: number;
  hint: string;
  /** The stretch before, when there is one to compare with. */
  was?: number | null;
  before?: string;
  /** When we started counting, if that's after `first`, the first day shown. */
  since?: string | null;
  first?: string;
}) {
  const up = typeof was === "number" && value > was;
  return (
    <div className="flex min-w-0 flex-col gap-2 rounded-[16px] border border-[#dbe0d9] bg-white p-4 sm:p-5">
      <dt className="font-body text-[14px] font-semibold text-[#253022]">{label}</dt>
      <dd className="font-display text-[40px] font-bold leading-none text-[#253022]">{value.toLocaleString()}</dd>
      <dd className={quiet}>{hint}</dd>
      {typeof was === "number" && (
        <dd className={`font-body text-[14px] ${up ? "font-semibold text-[#23744a]" : "text-[#596155]"}`}>
          {up && <span aria-hidden="true">▲ </span>}
          {up ? `Up from ${was.toLocaleString()}` : was.toLocaleString()} in the {before}
        </dd>
      )}
      {first !== undefined && (!since || since > first) && <dd className={quiet}>{since ? `Counted since ${formatShort(since)}` : "We've just started counting this"}</dd>}
    </div>
  );
}

/** Each row named beside its own bar, all one color: no key to match. */
function Bars({ rows, color, empty }: { rows: { label: string; n: number }[]; color: string; empty: string }) {
  if (rows.length === 0) return <p className={quiet}>{empty}</p>;
  const most = Math.max(...rows.map(({ n }) => n));
  return (
    <ul className="flex flex-col gap-4">
      {rows.map(({ label, n }) => (
        <li key={label} className="flex flex-col gap-2">
          <span className="flex items-baseline justify-between gap-4 font-body text-[14px] text-[#253022]">
            {label}
            <span className="font-semibold tabular-nums">{n.toLocaleString()}</span>
          </span>
          <span aria-hidden="true" className="h-3 rounded-r-[4px]" style={{ width: `${most === 0 ? 0 : (n / most) * 100}%`, minWidth: n > 0 ? 4 : 0, backgroundColor: color }} />
        </li>
      ))}
    </ul>
  );
}
