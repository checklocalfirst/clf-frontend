import Image from "next/image";
import Link from "next/link";
import type { ReactNode } from "react";
import { pillPrimary } from "@/components/admin/look/styles";
import { formatTime12h } from "@/lib/hours";
import { skipsImageOptimiser } from "@/lib/photos/storageUrls";
import { formatDay, STATUS_LABELS, todayInReno, type PostStatus, type SocialBusiness, type SocialPost } from "@/lib/team/socialPlanner";

export const PLANNER_PATH = "/admin/team/social";
export type PlannerTab = "campaigns" | "calendar" | "grid" | "stories" | "photos" | "brand" | "guide";
/** One of the planner's tabs. The month is kept, for going back. Campaigns is the front page. */
export const plannerHref = (month: string, tab: PlannerTab = "campaigns") => `${PLANNER_PATH}?${tab === "campaigns" ? "" : `view=${tab}&`}month=${month}`;
/** Where a post was opened from, to go back there: the start of its address, and its name. */
export interface OpenedFrom {
  query: string;
  name: string;
}
export const CAMPAIGNS: OpenedFrom = { query: "", name: "Campaigns" };

export const sectionTitle = "font-display font-bold text-[18px] text-[#423926]";
export const linkClass = "text-[#2c4a34] underline hover:text-[#253022]";
export const primaryButton =
  "bg-[#2c4a34] rounded-[8px] px-5 py-[10px] font-display font-bold text-[13px] text-white uppercase hover:bg-[#253022] transition-colors cursor-pointer disabled:opacity-60 disabled:cursor-not-allowed";
export const secondaryButton =
  "bg-white border border-[#9ca889] rounded-[8px] px-5 py-[10px] font-display font-bold text-[13px] text-[#2c4a34] uppercase hover:border-[#2c4a34] transition-colors cursor-pointer disabled:opacity-60 disabled:cursor-not-allowed";

export const STATUS_COLORS: Record<PostStatus, string> = {
  draft: "bg-[#f1ede4] text-[#596155]",
  ready: "bg-[#f9dca4] text-[#423926]",
  approved: "bg-[#dfe8d8] text-[#253022]",
  scheduled: "bg-[#9ca889] text-[#151814]",
  posted: "bg-[#2c4a34] text-white",
};

export function StatusPill({ status }: { status: PostStatus }) {
  return (
    <span className={`w-fit rounded-full px-2 py-[1px] font-body text-[11px] font-semibold whitespace-nowrap ${STATUS_COLORS[status]}`}>
      {STATUS_LABELS[status]}
    </span>
  );
}

/** A small square photo. Decorative: the business or post name is always beside it. */
export function Thumb({ url, size }: { url: string | undefined; size: number }) {
  return (
    <span className="relative block flex-shrink-0 overflow-hidden rounded-[8px] bg-[#d9d4cc]" style={{ width: size, height: size }}>
      {url && <Image src={url} alt="" fill sizes={`${size}px`} unoptimized={skipsImageOptimiser(url)} className="object-cover" />}
    </span>
  );
}

export const timeLabel = (post: Pick<SocialPost, "post_time">) => (post.post_time ? formatTime12h(post.post_time) : "Any time");

export function LoadError({ message, retry }: { message: string; retry: () => void }) {
  return (
    <p role="alert" className="flex flex-wrap gap-3 font-body text-[14px] text-red-700">
      {message}
      <button type="button" onClick={retry} className={`${linkClass} cursor-pointer`}>
        Try again
      </button>
    </p>
  );
}

/** The planner's title, its tabs, and the one main thing to do there ("Plan a post", unless `action` is something else). */
export function PlannerHeader({ month, view, newPostHref, action, children }: { month: string; view: PlannerTab; newPostHref?: string; action?: ReactNode; children?: ReactNode }) {
  const tabs: { label: string; tab: PlannerTab }[] = [
    { label: "Campaigns", tab: "campaigns" },
    { label: "Calendar", tab: "calendar" },
    { label: "Grid Preview", tab: "grid" },
    { label: "Stories", tab: "stories" },
    { label: "Photos", tab: "photos" },
    { label: "Brand Kit", tab: "brand" },
    { label: "Guide", tab: "guide" },
  ];
  return (
    <div className="flex flex-col gap-2">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h2 className="font-body font-bold text-[24px] text-[#253022]">Social Media</h2>
        {action ?? (newPostHref && <Link href={newPostHref} className={pillPrimary}>Plan a Post</Link>)}
      </div>
      <nav aria-label="Planner views" className="flex flex-wrap gap-x-7 border-b border-[#e2dbc6]">
        {tabs.map(({ label, tab }) => (
          <Link
            key={label}
            href={plannerHref(month, tab)}
            aria-current={tab === view ? "page" : undefined}
            className={`-mb-px border-b-3 py-3 font-body font-semibold text-[16px] transition-colors ${
              tab === view ? "border-[#2c4a34] text-[#2c4a34]" : "border-transparent text-[#596155] hover:text-[#2c4a34]"
            }`}
          >
            {label}
          </Link>
        ))}
      </nav>
      {children && <p className="pt-2 font-body text-[15px] text-[#596155]">{children}</p>}
    </div>
  );
}

/** "2 features in the past year. Last one Thu, Dec 10." */
export function turnsSoFar({ features, last_featured }: SocialBusiness): string {
  if (!last_featured) return "Not featured yet.";
  const when = last_featured >= todayInReno() ? "Next one" : "Last one";
  return `${features} ${features === 1 ? "feature" : "features"} in the past year. ${when} ${formatDay(last_featured)}.`;
}
