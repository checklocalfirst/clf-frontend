import Image from "next/image";
import { formatTime12h } from "@/lib/hours";
import { skipsImageOptimiser } from "@/lib/photos/storageUrls";
import { STATUS_LABELS, type PostStatus, type SocialPost } from "@/lib/team/socialPlanner";

export const PLANNER_PATH = "/admin/team/social";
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
