"use client";

import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { useEffect } from "react";
import { useApiResource } from "@/lib/useApiResource";
import {
  FORMAT_LABELS,
  getPost,
  getPostingMode,
  isDay,
  isGoingUp,
  isMonth,
  KIND_LABELS,
  listSocialBusinesses,
  renoClock,
  todayInReno,
  type PostFormat,
  type PostKind,
} from "@/lib/team/socialPlanner";
import { listTeamPhotos } from "@/lib/team/teamPhotos";
import { listCampaigns } from "@/lib/team/campaigns";
import NewsletterView from "@/components/team/newsletter/NewsletterView";
import CampaignPage from "./CampaignPage";
import CampaignsHome from "./CampaignsHome";
import PlannerBrandKit from "./PlannerBrandKit";
import PlannerCalendar from "./PlannerCalendar";
import PlannerGrid from "./PlannerGrid";
import PlannerGuide from "./PlannerGuide";
import PlannerPhotos from "./PlannerPhotos";
import PlannerStories from "./PlannerStories";
import PostEditor, { type NewPost } from "./PostEditor";
import { CAMPAIGNS, LoadError, PLANNER_PATH, type OpenedFrom } from "./shared";

/**
 * The Marketing page: campaigns, and the newsletter and social media posts that come from them. The address says what's open, so the Back button works and Tessa
 * can be sent a link to one post: nothing (or `?month=2026-12`) is
 * Campaigns, `?view=campaign&campaign=3` one campaign (`campaign=new` and `&edit=1` its form),
 * `?view=newsletter` the newsletter, `?view=calendar` the calendar, `?view=grid` the grid
 * preview, `?view=photos&album=12` a business's photos, `?view=stories`, `brand` and `guide` the
 * other tabs, `?post=12` a post, and `?new=2026-12-29` (or `?new=idea`, for no date yet) a blank one.
 * A post keeps the `view` it was opened from, to go back there. `&campaign=3` and `&evergreen=1` start a blank one that way.
 */
export default function SocialPlannerView() {
  const params = useSearchParams();
  const requestedMonth = params.get("month");
  const month = isMonth(requestedMonth) ? requestedMonth : todayInReno().slice(0, 7);
  const view = params.get("view");
  const campaignId = Number(params.get("campaign"));
  const from = openedFrom(view, campaignId);

  const postId = Number(params.get("post"));
  const start = params.get("new");
  const editing = Number.isInteger(postId) && postId > 0;
  // Fetched again after each post, because planning one changes whose turn is next.
  const businesses = useApiResource(listSocialBusinesses, [postId, start]);
  const open = editing || !!start;
  // Until it's known, and when it can't be read, posts go up by hand.
  const posting = useApiResource(getPostingMode, []).data ?? "off";
  const teamPhotos = useApiResource(async (token) => (open ? listTeamPhotos(token) : []), [open]);
  const generalPhotos = teamPhotos.data?.filter(({ business_id }) => business_id === null);

  const campaigns = useApiResource(async (token) => (open ? listCampaigns(token) : []), [open]);

  if (!open) {
    const shared = { month, businesses: businesses.data, businessesError: businesses.error, reloadBusinesses: businesses.refetch };
    switch (view) {
      case "campaign":
        return <CampaignPage key={params.toString()} id={params.get("campaign") === "new" ? null : campaignId} editing={params.get("edit") === "1"} month={month} />;
      case "newsletter":
        return <NewsletterView month={month} />;
      case "calendar":
        return <PlannerCalendar {...shared} posting={posting} />;
      case "grid":
        return <PlannerGrid month={month} />;
      case "stories":
        return <PlannerStories {...shared} />;
      case "photos":
        return <PlannerPhotos {...shared} album={params.get("album")} />;
      case "brand":
        return <PlannerBrandKit month={month} />;
      case "guide":
        return <PlannerGuide month={month} />;
      default:
        return <CampaignsHome key={month} {...shared} />;
    }
  }

  return (
    <div className="flex flex-col gap-6 max-w-[1000px]">
      <Link href={`${PLANNER_PATH}?${from.query}month=${month}`} className="font-body text-[13px] text-[#7a6a4d] hover:text-[#423926] transition-colors w-fit">
        ← Back to {from.name}
      </Link>
      {businesses.error && !businesses.data ? (
        <LoadError message={businesses.error} retry={businesses.refetch} />
      ) : !businesses.data ? (
        <p className="font-body text-[14px] text-[#596155]">Loading…</p>
      ) : editing ? (
        <SavedPost key={postId} id={postId} businesses={businesses.data} generalPhotos={generalPhotos} posting={posting} month={month} from={from} campaigns={campaigns.data ?? []} />
      ) : (
        <PostEditor key={params.toString()} post={null} start={newPostFrom(params)} businesses={businesses.data} generalPhotos={generalPhotos} posting={posting} month={month} from={from} campaigns={campaigns.data ?? []} />
      )}
    </div>
  );
}

const CHECK_EVERY_MS = 5_000;

function SavedPost({ id, ...shared }: { id: number } & Pick<Parameters<typeof PostEditor>[0], "businesses" | "generalPhotos" | "posting" | "month" | "from" | "campaigns">) {
  const { data: post, error, refetch, setData } = useApiResource((token) => getPost(token, id), [id]);
  const goingUp = !!post && isGoingUp(post, renoClock());

  // It takes a minute or so, and the page shows how it went.
  useEffect(() => {
    if (!goingUp) return;
    const timer = setInterval(refetch, CHECK_EVERY_MS);
    return () => clearInterval(timer);
  }, [goingUp, refetch]);

  if (error && !post) return <LoadError message={error} retry={refetch} />;
  if (!post) return <p className="font-body text-[14px] text-[#596155]">Loading…</p>;
  // A new version (a save, or a step like Approve) starts the form again from what was saved.
  return <PostEditor key={`${post.version} ${post.status} ${post.publishing}`} post={post} {...shared} onSaved={setData} />;
}

function openedFrom(view: string | null, campaignId: number): OpenedFrom {
  if (view === "grid") return { query: "view=grid&", name: "the grid" };
  if (view === "calendar") return { query: "view=calendar&", name: "the calendar" };
  if (view === "campaign" && campaignId > 0) return { query: `view=campaign&campaign=${campaignId}&`, name: "the campaign" };
  return CAMPAIGNS;
}

function newPostFrom(params: URLSearchParams): NewPost {
  const day = params.get("new");
  const kind = params.get("kind");
  const format = params.get("format");
  const time = params.get("time");
  const business = Number(params.get("business"));
  return {
    post_date: isDay(day) ? day : null,
    post_time: isDay(day) && time && /^\d\d:\d\d$/.test(time) ? time : null,
    kind: kind && Object.hasOwn(KIND_LABELS, kind) ? (kind as PostKind) : "spotlight",
    format: format && Object.hasOwn(FORMAT_LABELS, format) ? (format as PostFormat) : "undecided",
    business_id: Number.isInteger(business) && business > 0 ? business : null,
    campaign_id: Number(params.get("campaign")) || null,
    evergreen: params.get("evergreen") === "1",
  };
}
