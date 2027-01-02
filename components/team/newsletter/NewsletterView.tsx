"use client";

import Link from "next/link";
import Banner from "@/components/admin/look/Banner";
import { bannerText, lookText, lookTitle, whiteCard } from "@/components/admin/look/styles";
import { campaignDays, campaignHref, Loading } from "@/components/team/social/campaignParts";
import { LoadError, PlannerHeader } from "@/components/team/social/shared";
import { currentCampaign, listCampaigns } from "@/lib/team/campaigns";
import { todayInReno } from "@/lib/team/socialPlanner";
import { useApiResource } from "@/lib/useApiResource";

/** The newsletter's tab. For now it shows the themes an issue can come from: the same campaigns the posts use. */
export default function NewsletterView({ month }: { month: string }) {
  const { data, error, refetch } = useApiResource(listCampaigns, []);
  const today = todayInReno();
  const campaigns = data?.filter(({ ends_on }) => !ends_on || ends_on >= today) ?? [];
  const current = data && currentCampaign(data, today);
  return (
    <div className="flex flex-col gap-11">
      <div className="flex flex-col gap-6">
        <PlannerHeader month={month} view="newsletter" />
        <Banner eyebrow={current ? `The theme right now: ${current.name}` : undefined} title="Our Newsletter for Locals" script="Same idea, second home." photos={["/about-neighbors-in-the-park.jpg"]} compact>
          <p className={bannerText}>Each newsletter starts from a campaign, so one good idea covers the posts and the email. Writing and sending it happens here soon.</p>
        </Banner>
      </div>
      <section aria-labelledby="themes-title" className="flex flex-col gap-4">
        <h3 id="themes-title" className={lookTitle}>
          Themes to Write About
        </h3>
        {error && !data && <LoadError message={error} retry={refetch} />}
        {!data && !error && <Loading />}
        {data && campaigns.length === 0 && <p className={lookText}>Start a campaign and its theme shows up here.</p>}
        <ul className="grid grid-cols-1 gap-4 md:grid-cols-2 2xl:grid-cols-3">
          {campaigns.map((campaign) => (
            <li key={campaign.id}>
              <Link href={campaignHref(campaign.id, month)} className={`${whiteCard} flex h-full flex-col gap-1 p-5 font-body hover:border-[#2c4a34]`}>
                <span className="font-bold text-[18px] text-[#253022]">{campaign.name}</span>
                <span className={lookText}>{campaignDays(campaign)}</span>
                {campaign.week_themes.some(Boolean) && <span className="pt-2 text-[15px] text-[#423926]">{campaign.week_themes.filter(Boolean).join(", ")}</span>}
              </Link>
            </li>
          ))}
        </ul>
      </section>
    </div>
  );
}
