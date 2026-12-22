"use client";

import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { useApiResource } from "@/lib/useApiResource";
import {
  FORMAT_LABELS,
  getPost,
  isDay,
  isMonth,
  KIND_LABELS,
  listSocialBusinesses,
  todayInReno,
  type PostFormat,
  type PostKind,
} from "@/lib/team/socialPlanner";
import { listTeamPhotos } from "@/lib/team/teamPhotos";
import PlannerBrandKit from "./PlannerBrandKit";
import PlannerCalendar from "./PlannerCalendar";
import PlannerGrid from "./PlannerGrid";
import PlannerGuide from "./PlannerGuide";
import PlannerPhotos from "./PlannerPhotos";
import PlannerStories from "./PlannerStories";
import PostEditor, { type NewPost } from "./PostEditor";
import { LoadError, plannerHref } from "./shared";

/**
 * The social media planner. The address says what's open, so the Back button works and Tessa
 * can be sent a link to one post: `?month=2026-12` is the calendar, `?view=grid` the grid
 * preview, `?view=photos&album=12` a business's photos, `?view=stories`, `brand` and `guide` the
 * other tabs, `?post=12` a post, and `?new=2026-12-29` (or `?new=idea`, for no date yet) a blank one. A post opened from the grid keeps `view=grid`, to go back there.
 */
export default function SocialPlannerView() {
  const params = useSearchParams();
  const requestedMonth = params.get("month");
  const month = isMonth(requestedMonth) ? requestedMonth : todayInReno().slice(0, 7);
  const onGrid = params.get("view") === "grid";

  const postId = Number(params.get("post"));
  const start = params.get("new");
  const editing = Number.isInteger(postId) && postId > 0;
  // Fetched again after each post, because planning one changes whose turn is next.
  const businesses = useApiResource(listSocialBusinesses, [postId, start]);
  const open = editing || !!start;
  const teamPhotos = useApiResource(async (token) => (open ? listTeamPhotos(token) : []), [open]);
  const generalPhotos = teamPhotos.data?.filter(({ business_id }) => business_id === null);

  if (!open) {
    const shared = { month, businesses: businesses.data, businessesError: businesses.error, reloadBusinesses: businesses.refetch };
    switch (params.get("view")) {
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
        return <PlannerCalendar {...shared} />;
    }
  }

  return (
    <div className="flex flex-col gap-6 max-w-[1000px]">
      <Link href={plannerHref(month, onGrid ? "grid" : "calendar")} className="font-body text-[13px] text-[#7a6a4d] hover:text-[#423926] transition-colors w-fit">
        ← Back to the {onGrid ? "grid" : "calendar"}
      </Link>
      {businesses.error && !businesses.data ? (
        <LoadError message={businesses.error} retry={businesses.refetch} />
      ) : !businesses.data ? (
        <p className="font-body text-[14px] text-[#596155]">Loading…</p>
      ) : editing ? (
        <SavedPost key={postId} id={postId} businesses={businesses.data} generalPhotos={generalPhotos} month={month} onGrid={onGrid} />
      ) : (
        <PostEditor key={params.toString()} post={null} start={newPostFrom(params)} businesses={businesses.data} generalPhotos={generalPhotos} month={month} onGrid={onGrid} />
      )}
    </div>
  );
}

function SavedPost({ id, ...shared }: { id: number } & Pick<Parameters<typeof PostEditor>[0], "businesses" | "generalPhotos" | "month" | "onGrid">) {
  const { data: post, error, refetch, setData } = useApiResource((token) => getPost(token, id), [id]);
  if (error && !post) return <LoadError message={error} retry={refetch} />;
  if (!post) return <p className="font-body text-[14px] text-[#596155]">Loading…</p>;
  // A new version (a save, or a step like Approve) starts the form again from what was saved.
  return <PostEditor key={post.version} post={post} {...shared} onSaved={setData} />;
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
    format: format && Object.hasOwn(FORMAT_LABELS, format) ? (format as PostFormat) : "carousel",
    business_id: Number.isInteger(business) && business > 0 ? business : null,
  };
}
